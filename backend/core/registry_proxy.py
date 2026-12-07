"""The front door's reverse proxy to services in other processes (ADR 0009, task 2.1b).

Under Docker, Caddy routes every registered prefix to the service that claimed
it, from the routing table core pushes into it (`gateway_routes.py`,
`gateway_sync.py`). Natively every section and the radio hub run inside the
main process, so most of that table points back at the app itself. What is left
is a service in its own process: sdr-manager-local, under
`/api/sdr-manager/local/` and `/remotes/sdr-manager-local/`.

`RegistryProxy` wraps the app and, for each request, looks the path up in the
same routing table (`routing_table()`, longest prefix first):

- core's own prefixes, a service hosted in this process, and any path no
  service claims go to the app underneath;
- a service the registry has marked unavailable gets a JSON 503 at once,
  without dialling, as Caddy's `static_response` does;
- anything else is streamed to the service's `internalUrl` with httpx.

What the proxy does on the way, matching Caddy's `reverse_proxy`:

- the request body is streamed upstream as it arrives (the front door's body
  cap counts it on the way), and the response is streamed back chunk by chunk,
  so SSE events reach the browser as the service writes them;
- **X-Forwarded-For is overwritten** with the socket's address, never appended
  to, so sdr-manager-local, which trusts 127.0.0.1 as its one proxy, sees the
  browser's real address and a client cannot forge one;
- an upstream that can't be reached answers a JSON 503, Caddy's
  `handle_errors` body;
- HTTPS upstreams are verified with `internal_verify()`: the public
  authorities plus the deployment's own CA.

WebSockets are not proxied: no out-of-process service serves one. A WebSocket
to a proxied prefix is refused rather than handed to the app, which does not
serve that path either.
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from urllib.parse import urlsplit

import anyio
import httpx
from backend.config import settings
from backend.core.gateway_routes import CORE_SERVICE_ID, GatewayRoute, routing_table
from backend.core.service_registry import ServiceRegistry, registry
from backend.platform.internal_tls import internal_verify
from starlette.types import ASGIApp, Receive, Scope, Send

logger = logging.getLogger(__name__)

# Dialling sdr-manager-local on loopback takes milliseconds; this only bounds
# one that is down or wedged. Reads and writes have no limit, because an SSE
# stream stays open for as long as the page does, as under Caddy.
UPSTREAM_TIMEOUT = httpx.Timeout(connect=5.0, read=None, write=None, pool=5.0)

# Headers that describe one connection, not the request (RFC 9110 §7.6.1):
# never forwarded in either direction. A header named in `Connection` is too.
HOP_BY_HOP_HEADERS = frozenset(
    {
        b"connection",
        b"keep-alive",
        b"proxy-authenticate",
        b"proxy-authorization",
        b"proxy-connection",
        b"te",
        b"trailer",
        b"transfer-encoding",
        b"upgrade",
    }
)
# Set by the proxy from the connection itself; whatever the client sent is dropped.
FORWARDED_HEADERS = frozenset({b"x-forwarded-for", b"x-forwarded-proto", b"x-forwarded-host"})

UPSTREAM_FAILED_BODY = json.dumps({"detail": "Service unavailable"}).encode()


def _unavailable_body(service_id: str) -> bytes:
    # The same text as the gateway's static 503 (`gateway_routes._unavailable_handler`).
    return json.dumps({"detail": f"{service_id} is unavailable"}).encode()


def prefix_matches(prefix: str, request_path: str) -> bool:
    """The manifest's prefix rule: a trailing slash is a directory prefix, and a bare
    prefix also matches the exact path (`gateway_routes._path_matchers`)."""
    if prefix.endswith("/"):
        return request_path.startswith(prefix)
    return request_path == prefix or request_path.startswith(f"{prefix}/")


def matching_route(table: list[GatewayRoute], request_path: str) -> GatewayRoute | None:
    """The first (so longest) route whose prefix matches, or None when no prefix does."""
    return next((route for route in table if prefix_matches(route.prefix, request_path)), None)


def upstream_url(internal_url: str, scope: Scope) -> str:
    """Where to send the request: the service's origin, its mount path, then the
    browser's path and query exactly as they arrived (not re-encoded)."""
    parts = urlsplit(internal_url)
    raw_path: bytes = scope.get("raw_path") or scope["path"].encode()
    query_string: bytes = scope.get("query_string", b"")
    url = f"{parts.scheme}://{parts.netloc}{parts.path.rstrip('/')}{raw_path.decode('latin-1')}"
    if query_string:
        url += f"?{query_string.decode('latin-1')}"
    return url


def _connection_named_headers(headers: list[tuple[bytes, bytes]]) -> set[bytes]:
    named: set[bytes] = set()
    for name, value in headers:
        if name.lower() == b"connection":
            named.update(token.strip().lower() for token in value.split(b",") if token.strip())
    return named


def _without_hop_by_hop(headers: list[tuple[bytes, bytes]]) -> list[tuple[bytes, bytes]]:
    dropped = HOP_BY_HOP_HEADERS | _connection_named_headers(headers)
    return [(name, value) for name, value in headers if name.lower() not in dropped]


def upstream_request_headers(scope: Scope) -> list[tuple[bytes, bytes]]:
    """The client's headers minus hop-by-hop ones, with the forwarding headers set from
    the connection. `Host` is passed through, as Caddy does by default."""
    client_headers: list[tuple[bytes, bytes]] = list(scope.get("headers", ()))
    headers = [
        (name, value) for name, value in _without_hop_by_hop(client_headers) if name.lower() not in FORWARDED_HEADERS
    ]
    client = scope.get("client")
    if client:
        headers.append((b"x-forwarded-for", client[0].encode()))
    headers.append((b"x-forwarded-proto", scope.get("scheme", "http").encode()))
    host = next((value for name, value in client_headers if name.lower() == b"host"), None)
    if host is not None:
        headers.append((b"x-forwarded-host", host))
    return headers


class ClientDisconnected(Exception):
    """The browser went away while its request body was still arriving."""


async def _send_json(send: Send, status_code: int, body: bytes) -> None:
    await send(
        {
            "type": "http.response.start",
            "status": status_code,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode()),
                (b"cache-control", b"no-store"),
            ],
        }
    )
    await send({"type": "http.response.body", "body": body})


class RegistryProxy:
    """Routes requests for out-of-process services to them; everything else to `app`.

    One instance is shared by every listener of the process, so they share one
    connection pool. Call `aclose()` once the listeners have stopped.
    """

    def __init__(
        self,
        app: ASGIApp,
        service_registry: ServiceRegistry = registry,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.app = app
        self._registry = service_registry
        # Tests hand in a transport that answers without a network.
        self._transport = transport
        self._client: httpx.AsyncClient | None = None

    def _http_client(self) -> httpx.AsyncClient:
        # Built on first use, not at import: the launcher has applied the
        # process's settings (the CA file among them) by then.
        if self._client is None:
            self._client = httpx.AsyncClient(
                verify=internal_verify(),
                timeout=UPSTREAM_TIMEOUT,
                transport=self._transport,
                follow_redirects=False,
            )
        return self._client

    async def aclose(self) -> None:
        """Close the upstream connection pool."""
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    def proxied_route(self, request_path: str) -> GatewayRoute | None:
        """The route to proxy the path to, or None when the app underneath serves it."""
        route = matching_route(routing_table(self._registry.services(), settings.core_internal_url), request_path)
        if route is None or route.service_id == CORE_SERVICE_ID:
            return None
        registration = self._registry.get(route.service_id)
        if registration is None or registration.in_process:
            return None
        return route

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return
        route = self.proxied_route(scope["path"])
        if route is None:
            await self.app(scope, receive, send)
            return
        if scope["type"] == "websocket":
            # Closing before accepting makes uvicorn refuse the handshake with a 403.
            await send({"type": "websocket.close", "code": 1008})
            return
        if not route.available:
            await _send_json(send, 503, _unavailable_body(route.service_id))
            return
        await self._proxy(route, scope, receive, send)

    async def _request_content(self, receive: Receive) -> bytes | AsyncIterator[bytes]:
        """The request body: bytes when it came in one message (every GET does), else a
        stream that yields each chunk as the client sends it."""
        first = await receive()
        if first["type"] == "http.disconnect":
            raise ClientDisconnected
        first_chunk: bytes = first.get("body", b"")
        if not first.get("more_body", False):
            return first_chunk

        async def remaining_chunks() -> AsyncIterator[bytes]:
            yield first_chunk
            while True:
                message = await receive()
                if message["type"] == "http.disconnect":
                    raise ClientDisconnected
                yield message.get("body", b"")
                if not message.get("more_body", False):
                    return

        return remaining_chunks()

    async def _proxy(self, route: GatewayRoute, scope: Scope, receive: Receive, send: Send) -> None:
        url = upstream_url(route.internal_url, scope)
        try:
            content = await self._request_content(receive)
            request = self._http_client().build_request(
                scope["method"], url, headers=upstream_request_headers(scope), content=content
            )
            response = await self._http_client().send(request, stream=True)
        except ClientDisconnected:
            return
        except httpx.HTTPError as error:
            logger.warning("front door: %s did not answer %s %s: %s", route.service_id, scope["method"], url, error)
            await _send_json(send, 503, UPSTREAM_FAILED_BODY)
            return
        try:
            await self._relay_response(route, response, receive, send)
        finally:
            await response.aclose()

    async def _relay_response(
        self, route: GatewayRoute, response: httpx.Response, receive: Receive, send: Send
    ) -> None:
        await send(
            {
                "type": "http.response.start",
                "status": response.status_code,
                "headers": _without_hop_by_hop(response.headers.raw),
            }
        )
        # The request body is all sent by now (httpx sends it before reading the
        # response), so `receive` is free to watch for the browser leaving. An
        # SSE stream never ends by itself, so without that it would be read from
        # the service forever after the page closed.
        has_declared_length = "content-length" in response.headers
        async with anyio.create_task_group() as task_group:

            async def stream_body() -> None:
                try:
                    # Raw bytes: a gzipped answer stays gzipped, matching its headers.
                    async for chunk in response.aiter_raw():
                        await send({"type": "http.response.body", "body": chunk, "more_body": True})
                except httpx.HTTPError as error:
                    logger.warning("front door: %s stopped answering mid-response: %s", route.service_id, error)
                    if has_declared_length:
                        # Ending cleanly would hand the browser a short body as if
                        # it were whole; leaving the response unfinished makes the
                        # server drop the connection instead.
                        task_group.cancel_scope.cancel()
                        return
                await send({"type": "http.response.body", "body": b"", "more_body": False})
                task_group.cancel_scope.cancel()

            async def watch_for_disconnect() -> None:
                while (await receive())["type"] != "http.disconnect":
                    pass
                task_group.cancel_scope.cancel()

            task_group.start_soon(stream_body)
            task_group.start_soon(watch_for_disconnect)
