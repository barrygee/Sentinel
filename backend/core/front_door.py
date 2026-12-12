"""The front door: the ASGI layer that does Caddy's per-listener jobs when Sentinel runs natively (ADR 0009).

Under Docker, Caddy (`gateway/caddy.json`) stands in front of core and:
- answers `/internal/*` with a 404 on the browser ports (:8080, :8444), and
  serves only `/internal/*`, `/api/settings*` and `/health` on the service
  entrypoint (:8443);
- caps request bodies at 16 MiB, or 4 GiB for the recording upload, counting
  the bytes that actually arrive, because the request guard reads only
  `Content-Length` and a chunked upload would slip past it;
- compresses static build output and nothing else.

Natively there is no Caddy: the main app runs one uvicorn server per listener,
and each wraps the same ASGI app in a `FrontDoor` for its role. The rules here
mirror `gateway/caddy.json` so both runtimes behave the same until Docker goes.

Caddy's last job, routing registered prefixes to services in other processes,
is `registry_proxy.py`: the main app puts a `RegistryProxy` under every
listener's `FrontDoor`, so a proxied request still passes the path rules, the
body cap and (for `/remotes/*`) compression first.
"""

from __future__ import annotations

import enum
import json
from collections.abc import Iterable
from fnmatch import fnmatchcase

from starlette.middleware.gzip import GZipMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class ListenerRole(enum.Enum):
    """What a listener is for, which decides the paths it serves."""

    # :8080 and :8444, the browser ports: everything except `/internal/*`.
    WEB = "web"
    # 127.0.0.1:8081, for decoders and SDR Manager on this machine: only the
    # paths they call. Replaces Caddy's :8443 service entrypoint.
    SERVICE = "service"
    # `sentinel dev` on 127.0.0.1: one listener for the browser and local
    # services alike, so every path is served.
    DEV = "dev"


# Caddy's `request_body` limits (`gateway/caddy.json`).
GENERAL_BODY_LIMIT_BYTES = 16 * 1024 * 1024
# A finished recording is uploaded whole in one request: 4 GiB plus headroom
# for the multipart framing, the same figure as Caddy's.
RECORDING_UPLOAD_PATH = "/api/sdr/recordings/stop"
RECORDING_BODY_LIMIT_BYTES = 4_295_032_832

# Only the service listener serves these. Patterns use Caddy's path-matcher
# syntax, where `*` also matches `/`.
SERVICE_PATH_PATTERNS = ("/internal/*", "/api/settings", "/api/settings/*", "/health")
INTERNAL_PATH_PATTERNS = ("/internal", "/internal/*")

# Static build output worth compressing. Map tiles and PMTiles archives are
# already compressed and are read by byte range, which compression would
# break. The API is never compressed, so SSE streams flush as they are written.
COMPRESSED_PATH_PATTERNS = ("/spa-assets/*", "/remotes/*", "/assets/*", "/fonts/*")
UNCOMPRESSED_PATH_PATTERNS = ("/assets/tiles/*", "*.pmtiles")
# Below this a gzip frame saves too little to be worth the CPU on a Pi.
COMPRESSION_MINIMUM_BYTES = 1024

NOT_FOUND_BODY = json.dumps({"detail": "Not Found"}).encode()
TOO_LARGE_BODY = json.dumps({"detail": "Request body too large"}).encode()


def _matches_any(request_path: str, patterns: Iterable[str]) -> bool:
    # Caddy's path matcher ignores case, so `/INTERNAL/...` is blocked as
    # `/internal/...` is. Without this, a GET to it falls through to the SPA
    # on the browser ports. The patterns are all lower case.
    lowered_path = request_path.lower()
    return any(fnmatchcase(lowered_path, pattern) for pattern in patterns)


def is_path_served(role: ListenerRole, request_path: str) -> bool:
    """Whether a listener with this role serves the path at all."""
    if role is ListenerRole.WEB:
        return not _matches_any(request_path, INTERNAL_PATH_PATTERNS)
    if role is ListenerRole.SERVICE:
        return _matches_any(request_path, SERVICE_PATH_PATTERNS)
    return True


def body_limit_bytes(role: ListenerRole, request_path: str) -> int:
    """The most request-body bytes a listener with this role accepts on the path."""
    # The service listener never serves the recording upload, so it keeps the
    # general limit even there, as Caddy's service entrypoint does.
    if role is not ListenerRole.SERVICE and request_path == RECORDING_UPLOAD_PATH:
        return RECORDING_BODY_LIMIT_BYTES
    return GENERAL_BODY_LIMIT_BYTES


def is_compressible_path(request_path: str) -> bool:
    """Whether a response on the path may be gzipped: static build output only."""
    return _matches_any(request_path, COMPRESSED_PATH_PATTERNS) and not _matches_any(
        request_path, UNCOMPRESSED_PATH_PATTERNS
    )


class RequestBodyTooLarge(Exception):
    """Raised out of `receive` when more body arrives than the listener allows."""


async def _send_json(send: Send, status_code: int, body: bytes, *, no_store: bool = False) -> None:
    headers = [
        (b"content-type", b"application/json"),
        (b"content-length", str(len(body)).encode()),
    ]
    if no_store:
        headers.append((b"cache-control", b"no-store"))
    await send({"type": "http.response.start", "status": status_code, "headers": headers})
    await send({"type": "http.response.body", "body": body})


def _declared_length(scope: Scope) -> int | None:
    for name, value in scope.get("headers", ()):
        if name == b"content-length":
            try:
                return int(value)
            except ValueError:
                # uvicorn's parser rejects a malformed length before the app
                # runs; if one gets here, the byte count below still holds.
                return None
    return None


class FrontDoor:
    """Wraps the app for one listener: path rules, then the body cap, then static compression.

    Lifespan events pass straight through; the server that owns the lifespan
    runs it once for the app underneath.
    """

    def __init__(self, app: ASGIApp, role: ListenerRole) -> None:
        self.app = app
        self.role = role
        self._compressing_app = GZipMiddleware(app, minimum_size=COMPRESSION_MINIMUM_BYTES)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return

        request_path: str = scope["path"]
        if not is_path_served(self.role, request_path):
            await self._refuse_path(scope, send)
            return

        if scope["type"] == "websocket":
            # A WebSocket has no request body to cap, and its frames are
            # never compressed.
            await self.app(scope, receive, send)
            return

        inner_app = self._compressing_app if is_compressible_path(request_path) else self.app
        await self._call_with_body_cap(inner_app, scope, receive, send, body_limit_bytes(self.role, request_path))

    async def _refuse_path(self, scope: Scope, send: Send) -> None:
        if scope["type"] == "http":
            await _send_json(send, 404, NOT_FOUND_BODY)
            return
        # Closing before accepting makes uvicorn refuse the handshake with a 403.
        await send({"type": "websocket.close", "code": 1008})

    async def _call_with_body_cap(
        self, inner_app: ASGIApp, scope: Scope, receive: Receive, send: Send, limit_bytes: int
    ) -> None:
        declared_length = _declared_length(scope)
        if declared_length is not None and declared_length > limit_bytes:
            await _send_json(send, 413, TOO_LARGE_BODY, no_store=True)
            return

        received_bytes = 0
        body_too_large = False
        response_started = False

        async def counting_receive() -> Message:
            nonlocal received_bytes, body_too_large
            message = await receive()
            if message["type"] == "http.request":
                received_bytes += len(message.get("body", b""))
                if received_bytes > limit_bytes:
                    body_too_large = True
                    raise RequestBodyTooLarge
            return message

        async def guarded_send(message: Message) -> None:
            nonlocal response_started
            # Once the cap is hit, whatever the app sends instead (Starlette's
            # 500 for the exception above) is dropped in favour of the 413.
            if body_too_large and not response_started:
                return
            if message["type"] == "http.response.start":
                response_started = True
            await send(message)

        try:
            await inner_app(scope, counting_receive, guarded_send)
        except RequestBodyTooLarge:
            pass
        except Exception:
            # The app may wrap or re-raise our exception as something else;
            # if the cap was hit, that is the real cause and is answered below.
            if not body_too_large:
                raise

        if body_too_large and not response_started:
            await _send_json(send, 413, TOO_LARGE_BODY, no_store=True)
