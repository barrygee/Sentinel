"""The front door's reverse proxy (`backend/core/registry_proxy.py`): the registry's routes to out-of-process services, done in ASGI.

Requests go through the proxy as raw ASGI calls, with a scripted `receive` and
a recording `send`, and the upstream is an `httpx.MockTransport`, so every
case (streaming, a browser leaving, an upstream failing half way) is exact and
needs no network. The pure helpers are checked against the rules they copy
from `registry_routes.py`.
"""

from __future__ import annotations

import asyncio
import gzip
import json
import logging
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass, field
from typing import Any

import httpx
import pytest
from starlette.types import Message, Receive, Scope, Send

from backend.config import settings
from backend.core import registry_proxy
from backend.core.front_door import FrontDoor, ListenerRole
from backend.core.registry_proxy import (
    UPSTREAM_TIMEOUT,
    RegistryProxy,
    matching_route,
    prefix_matches,
    upstream_request_headers,
    upstream_url,
)
from backend.core.registry_routes import RegistryRoute
from backend.core.service_registry import RegisteredService, ServiceRegistry
from backend.platform.service_manifest import ServiceManifest

UPSTREAM_ORIGIN = "https://127.0.0.1:8000"
SERVICE_ID = "sdr-manager-local"
SERVICE_PREFIX = "/api/sdr-manager/local/"
IN_PROCESS_SERVICE_ID = "air"
CORE_PATH = "/api/air/messages"


def service_manifest(
    service_id: str, routes: list[str], internal_url: str = UPSTREAM_ORIGIN
) -> ServiceManifest:
    return ServiceManifest(
        id=service_id,
        kind="section",
        version="1.0.0",
        displayName=service_id.upper(),
        internalUrl=internal_url,
        routes=routes,
    )


def build_registry(
    *, available: bool = True, internal_url: str = UPSTREAM_ORIGIN
) -> ServiceRegistry:
    """A registry like the native app's: Air in this process (owning `/api/air/`, around core's
    `/api/air/messages`) and sdr-manager-local in its own."""
    service_registry = ServiceRegistry()
    service_registry.register_in_process(
        [service_manifest(IN_PROCESS_SERVICE_ID, ["/api/air/"])], "app"
    )
    service_registry._services[SERVICE_ID] = RegisteredService(
        manifest=service_manifest(SERVICE_ID, [SERVICE_PREFIX], internal_url),
        instance_id="sdr-manager-local-1",
        in_process=False,
        registered_at_ms=0,
        available=available,
    )
    return service_registry


class RecordingApp:
    """The app underneath: answers `app` with 200 and records every scope it is given."""

    def __init__(self) -> None:
        self.scopes: list[Scope] = []

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        self.scopes.append(scope)
        if scope["type"] == "http":
            await send({"type": "http.response.start", "status": 200, "headers": []})
            await send({"type": "http.response.body", "body": b"app"})


@dataclass
class Upstream:
    """The service behind the proxy: records each request it gets and answers with `respond`."""

    respond: Callable[[httpx.Request], Any]
    requests: list[httpx.Request] = field(default_factory=list)
    bodies: list[bytes] = field(default_factory=list)

    async def handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        self.bodies.append(await request.aread())
        outcome = self.respond(request)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome


async def streamed(*chunks: bytes) -> AsyncIterator[bytes]:
    """A response body as a real transport hands it over: a stream. (An `httpx.Response` built
    from bytes is read, and decoded, as it is made, so the proxy's raw read would find it used up.)"""
    for chunk in chunks:
        yield chunk


def json_upstream(
    status_code: int = 200, headers: dict[str, str] | None = None
) -> Upstream:
    return Upstream(
        lambda request: httpx.Response(
            status_code,
            content=streamed(json.dumps({"ok": True}).encode()),
            headers={"content-type": "application/json", **(headers or {})},
        )
    )


def build_proxy(
    upstream: Upstream, service_registry: ServiceRegistry | None = None
) -> tuple[RegistryProxy, RecordingApp]:
    app = RecordingApp()
    proxy = RegistryProxy(
        app,
        service_registry=service_registry
        if service_registry is not None
        else build_registry(),
        transport=httpx.MockTransport(upstream.handle),
    )
    return proxy, app


def http_scope(
    path: str,
    *,
    method: str = "GET",
    headers: list[tuple[bytes, bytes]] | None = None,
    **extra: Any,
) -> Scope:
    scope: Scope = {
        "type": "http",
        "method": method,
        "scheme": "http",
        "path": path,
        "raw_path": path.encode(),
        "query_string": b"",
        "headers": headers
        if headers is not None
        else [(b"host", b"sentinel.local:8080")],
        "client": ("192.168.1.20", 50000),
    }
    scope.update(extra)
    return scope


def scripted_receive(
    messages: list[Message], *, then_wait: asyncio.Event | None = None
) -> Receive:
    """Hands out `messages` in order, then waits on `then_wait` (or forever) and reports a disconnect,
    as a server does once the request body is in and the browser is still there."""
    queue = list(messages)

    async def receive() -> Message:
        if queue:
            return queue.pop(0)
        if then_wait is None:
            await asyncio.Event().wait()
        else:
            await then_wait.wait()
        return {"type": "http.disconnect"}

    return receive


def no_body() -> list[Message]:
    return [{"type": "http.request", "body": b"", "more_body": False}]


class RecordingSend:
    def __init__(self) -> None:
        self.messages: list[Message] = []

    async def __call__(self, message: Message) -> None:
        self.messages.append(message)

    @property
    def status(self) -> int:
        return self.messages[0]["status"]

    @property
    def headers(self) -> dict[bytes, bytes]:
        return dict(self.messages[0]["headers"])

    @property
    def body(self) -> bytes:
        return b"".join(message.get("body", b"") for message in self.messages[1:])

    @property
    def body_messages(self) -> list[Message]:
        return self.messages[1:]


async def call(
    proxy: Any, scope: Scope, messages: list[Message] | None = None
) -> RecordingSend:
    send = RecordingSend()
    # The browser leaves once the response is complete, as a real one closes its stream.
    await proxy(
        scope, scripted_receive(no_body() if messages is None else messages), send
    )
    return send


class TestPrefixMatches:
    @pytest.mark.parametrize(
        ("prefix", "request_path", "matches"),
        [
            ("/api/air/", "/api/air/", True),
            ("/api/air/", "/api/air/flights", True),
            ("/api/air/", "/api/air", False),
            ("/api/air/", "/api/airport", False),
            ("/api/sdr/radios", "/api/sdr/radios", True),
            ("/api/sdr/radios", "/api/sdr/radios/3", True),
            ("/api/sdr/radios", "/api/sdr/radiosx", False),
            ("/api/sdr/radios", "/api/sdr", False),
        ],
    )
    def test_follows_the_manifest_prefix_rule(
        self, prefix: str, request_path: str, matches: bool
    ) -> None:
        assert prefix_matches(prefix, request_path) is matches


class TestMatchingRoute:
    TABLE = [
        RegistryRoute("/api/air/messages", "core", "http://core", True),
        RegistryRoute("/api/air/", "air", "http://air", True),
    ]

    def test_the_first_match_wins(self) -> None:
        assert matching_route(self.TABLE, "/api/air/messages/stream") == self.TABLE[0]
        assert matching_route(self.TABLE, "/api/air/flights") == self.TABLE[1]

    def test_none_when_no_prefix_matches(self) -> None:
        assert matching_route(self.TABLE, "/api/sea/vessels") is None


class TestUpstreamUrl:
    def test_keeps_the_raw_path_and_the_query(self) -> None:
        scope = http_scope(
            "/api/sdr-manager/local/v1/a/b",
            raw_path=b"/api/sdr-manager/local/v1/a%2Fb",
            query_string=b"x=1&y=%20",
        )

        assert (
            upstream_url(UPSTREAM_ORIGIN, scope)
            == "https://127.0.0.1:8000/api/sdr-manager/local/v1/a%2Fb?x=1&y=%20"
        )

    def test_puts_the_services_mount_path_in_front(self) -> None:
        scope = http_scope("/remotes/sdr-manager-local/remoteEntry.js")

        assert upstream_url("http://127.0.0.1:9000/mounted/", scope) == (
            "http://127.0.0.1:9000/mounted/remotes/sdr-manager-local/remoteEntry.js"
        )

    def test_falls_back_to_the_decoded_path_without_a_raw_one(self) -> None:
        scope = http_scope("/api/x")
        del scope["raw_path"]
        del scope["query_string"]

        assert upstream_url(UPSTREAM_ORIGIN, scope) == "https://127.0.0.1:8000/api/x"


class TestUpstreamRequestHeaders:
    def test_overwrites_the_forwarding_headers_from_the_connection(self) -> None:
        scope = http_scope(
            "/x",
            headers=[
                (b"host", b"sentinel.local:8080"),
                (b"X-Forwarded-For", b"6.6.6.6"),
                (b"x-forwarded-proto", b"https"),
                (b"x-forwarded-host", b"evil.example"),
                (b"accept", b"application/json"),
            ],
            scheme="https",
        )

        assert upstream_request_headers(scope) == [
            (b"host", b"sentinel.local:8080"),
            (b"accept", b"application/json"),
            (b"x-forwarded-for", b"192.168.1.20"),
            (b"x-forwarded-proto", b"https"),
            (b"x-forwarded-host", b"sentinel.local:8080"),
        ]

    def test_drops_hop_by_hop_headers_and_those_connection_names(self) -> None:
        scope = http_scope(
            "/x",
            headers=[
                (b"host", b"h"),
                (b"Connection", b"keep-alive, X-Private-Hop , "),
                (b"keep-alive", b"timeout=5"),
                (b"transfer-encoding", b"chunked"),
                (b"te", b"trailers"),
                (b"upgrade", b"h2c"),
                (b"proxy-authorization", b"Basic x"),
                (b"x-private-hop", b"secret"),
                (b"content-length", b"3"),
            ],
        )

        names = [name for name, _value in upstream_request_headers(scope)]

        assert names == [
            b"host",
            b"content-length",
            b"x-forwarded-for",
            b"x-forwarded-proto",
            b"x-forwarded-host",
        ]

    def test_without_a_client_address_or_host_those_headers_are_left_out(self) -> None:
        scope = http_scope("/x", headers=[(b"accept", b"*/*")], client=None)
        del scope["scheme"]

        assert upstream_request_headers(scope) == [
            (b"accept", b"*/*"),
            (b"x-forwarded-proto", b"http"),
        ]


class TestRouting:
    async def test_lifespan_passes_straight_through(self) -> None:
        proxy, app = build_proxy(json_upstream())

        await proxy({"type": "lifespan"}, scripted_receive([]), RecordingSend())

        assert app.scopes == [{"type": "lifespan"}]

    @pytest.mark.parametrize(
        "request_path", [CORE_PATH, "/api/air/flights", "/api/sea/vessels", "/"]
    )
    async def test_core_in_process_and_unclaimed_paths_go_to_the_app(
        self, request_path: str
    ) -> None:
        upstream = json_upstream()
        proxy, app = build_proxy(upstream)

        send = await call(proxy, http_scope(request_path))

        assert (send.status, send.body) == (200, b"app")
        assert [scope["path"] for scope in app.scopes] == [request_path]
        assert upstream.requests == []

    async def test_a_route_whose_service_has_left_the_registry_goes_to_the_app(
        self,
    ) -> None:
        # The table and the lookup read the registry separately; if they ever
        # disagree, the app (which 404s an unknown path) is the safe answer.
        service_registry = build_registry()
        proxy, app = build_proxy(json_upstream(), service_registry)
        service_registry.get = lambda service_id: None  # type: ignore[method-assign]

        send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/sdrs"))

        assert send.body == b"app"

    async def test_an_out_of_process_service_is_proxied(self) -> None:
        upstream = json_upstream()
        proxy, app = build_proxy(upstream)

        send = await call(
            proxy, http_scope(f"{SERVICE_PREFIX}v1/sdrs", query_string=b"all=1")
        )

        assert send.status == 200
        assert json.loads(send.body) == {"ok": True}
        assert app.scopes == []
        [request] = upstream.requests
        assert (request.method, str(request.url)) == (
            "GET",
            "https://127.0.0.1:8000/api/sdr-manager/local/v1/sdrs?all=1",
        )
        assert request.headers["x-forwarded-for"] == "192.168.1.20"
        assert request.headers["host"] == "sentinel.local:8080"

    async def test_its_ui_remote_is_proxied_too(self) -> None:
        upstream = json_upstream()
        service_registry = build_registry()
        service_registry._services[SERVICE_ID].manifest = service_manifest(
            SERVICE_ID, [SERVICE_PREFIX]
        ).model_copy(
            update={
                "ui": {
                    "remoteEntry": "/remotes/sdr-manager-local/remoteEntry.js",
                    "exposes": "./Section",
                }
            }
        )
        proxy, _app = build_proxy(upstream, service_registry)

        await call(proxy, http_scope("/remotes/sdr-manager-local/remoteEntry.js"))

        assert [request.url.path for request in upstream.requests] == [
            "/remotes/sdr-manager-local/remoteEntry.js"
        ]

    async def test_an_unavailable_service_gets_a_json_503_without_dialling(
        self,
    ) -> None:
        upstream = json_upstream()
        proxy, _app = build_proxy(upstream, build_registry(available=False))

        send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/sdrs"))

        assert send.status == 503
        assert json.loads(send.body) == {"detail": "sdr-manager-local is unavailable"}
        assert send.headers[b"cache-control"] == b"no-store"
        assert send.headers[b"content-type"] == b"application/json"
        assert upstream.requests == []

    async def test_a_websocket_to_a_proxied_prefix_is_refused(self) -> None:
        proxy, app = build_proxy(json_upstream())
        send = RecordingSend()

        await proxy(
            {"type": "websocket", "path": f"{SERVICE_PREFIX}events"},
            scripted_receive([]),
            send,
        )

        assert send.messages == [{"type": "websocket.close", "code": 1008}]
        assert app.scopes == []

    async def test_a_websocket_the_app_serves_passes_through(self) -> None:
        proxy, app = build_proxy(json_upstream())

        await proxy(
            {"type": "websocket", "path": "/ws/sdr/1"},
            scripted_receive([]),
            RecordingSend(),
        )

        assert [scope["path"] for scope in app.scopes] == ["/ws/sdr/1"]


class TestRequestBody:
    async def test_a_body_in_one_message_is_sent_whole(self) -> None:
        upstream = json_upstream()
        proxy, _app = build_proxy(upstream)

        await call(
            proxy,
            http_scope(
                f"{SERVICE_PREFIX}v1/config",
                method="POST",
                headers=[(b"content-length", b"5")],
            ),
            [{"type": "http.request", "body": b"hello", "more_body": False}],
        )

        assert upstream.bodies == [b"hello"]
        assert upstream.requests[0].headers["content-length"] == "5"

    async def test_a_body_in_several_messages_is_streamed_in_order(self) -> None:
        upstream = json_upstream()
        proxy, _app = build_proxy(upstream)

        await call(
            proxy,
            http_scope(f"{SERVICE_PREFIX}v1/config", method="POST"),
            [
                {"type": "http.request", "body": b"one ", "more_body": True},
                {"type": "http.request", "body": b"two ", "more_body": True},
                {"type": "http.request", "body": b"three"},
            ],
        )

        assert upstream.bodies == [b"one two three"]

    async def test_a_browser_that_leaves_before_its_body_gets_nothing_and_nothing_is_dialled(
        self,
    ) -> None:
        upstream = json_upstream()
        proxy, _app = build_proxy(upstream)

        send = await call(
            proxy,
            http_scope(f"{SERVICE_PREFIX}v1/config", method="POST"),
            [{"type": "http.disconnect"}],
        )

        assert send.messages == []
        assert upstream.requests == []

    async def test_a_browser_that_leaves_half_way_through_its_body_gets_nothing(
        self,
    ) -> None:
        upstream = json_upstream()
        proxy, _app = build_proxy(upstream)

        send = await call(
            proxy,
            http_scope(f"{SERVICE_PREFIX}v1/config", method="POST"),
            [
                {"type": "http.request", "body": b"part", "more_body": True},
                {"type": "http.disconnect"},
            ],
        )

        assert send.messages == []

    async def test_the_front_door_body_cap_still_applies_to_a_streamed_body(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr("backend.core.front_door.GENERAL_BODY_LIMIT_BYTES", 10)
        upstream = json_upstream()
        proxy, _app = build_proxy(upstream)

        send = await call(
            FrontDoor(proxy, ListenerRole.WEB),
            http_scope(f"{SERVICE_PREFIX}v1/config", method="POST"),
            [
                {"type": "http.request", "body": b"x" * 8, "more_body": True},
                {"type": "http.request", "body": b"x" * 8, "more_body": True},
                {"type": "http.request", "body": b"x" * 8},
            ],
        )

        assert send.status == 413
        assert json.loads(send.body) == {"detail": "Request body too large"}


class TestUpstreamFailure:
    async def test_an_upstream_that_cannot_be_reached_gets_a_json_503_and_a_warning(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        upstream = Upstream(
            lambda request: httpx.ConnectError("refused", request=request)
        )
        proxy, _app = build_proxy(upstream)

        with caplog.at_level(logging.WARNING, logger=registry_proxy.__name__):
            send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/sdrs"))

        assert send.status == 503
        assert json.loads(send.body) == {"detail": "Service unavailable"}
        assert send.headers[b"cache-control"] == b"no-store"
        assert "sdr-manager-local did not answer GET" in caplog.text


class TestResponse:
    async def test_status_and_headers_are_relayed_without_hop_by_hop_ones(self) -> None:
        upstream = json_upstream(
            201,
            {
                "x-sdr-manager-api-version": "1",
                "connection": "x-hop",
                "x-hop": "1",
                "keep-alive": "timeout=5",
            },
        )
        proxy, _app = build_proxy(upstream)

        send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/sdrs"))

        assert send.status == 201
        assert send.headers[b"x-sdr-manager-api-version"] == b"1"
        assert not {b"connection", b"x-hop", b"keep-alive"} & set(send.headers)

    async def test_a_compressed_body_is_relayed_as_it_came(self) -> None:
        compressed = gzip.compress(b"x" * 2000)
        upstream = Upstream(
            lambda request: httpx.Response(
                200, content=streamed(compressed), headers={"content-encoding": "gzip"}
            )
        )
        proxy, _app = build_proxy(upstream)

        send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/sdrs"))

        assert send.body == compressed
        assert send.headers[b"content-encoding"] == b"gzip"

    async def test_each_upstream_chunk_is_sent_as_it_arrives_then_the_end(self) -> None:
        async def chunks() -> AsyncIterator[bytes]:
            yield b"data: one\n\n"
            yield b"data: two\n\n"

        upstream = Upstream(lambda request: httpx.Response(200, content=chunks()))
        proxy, _app = build_proxy(upstream)

        send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/events"))

        assert send.body_messages == [
            {"type": "http.response.body", "body": b"data: one\n\n", "more_body": True},
            {"type": "http.response.body", "body": b"data: two\n\n", "more_body": True},
            {"type": "http.response.body", "body": b"", "more_body": False},
        ]

    async def test_an_event_reaches_the_browser_before_the_stream_ends(self) -> None:
        first_event_sent = asyncio.Event()

        async def event_stream() -> AsyncIterator[bytes]:
            yield b"data: first\n\n"
            # The stream only goes on once the browser has the first event, so
            # this deadlocks if the proxy buffers.
            await asyncio.wait_for(first_event_sent.wait(), timeout=5)
            yield b"data: second\n\n"

        class FlagOnFirstEvent(RecordingSend):
            async def __call__(self, message: Message) -> None:
                await super().__call__(message)
                if message.get("body") == b"data: first\n\n":
                    first_event_sent.set()

        upstream = Upstream(lambda request: httpx.Response(200, content=event_stream()))
        proxy, _app = build_proxy(upstream)
        send = FlagOnFirstEvent()

        await proxy(
            http_scope(f"{SERVICE_PREFIX}v1/events"), scripted_receive(no_body()), send
        )

        assert send.body == b"data: first\n\ndata: second\n\n"

    async def test_a_browser_that_leaves_closes_the_upstream_stream(self) -> None:
        browser_left = asyncio.Event()
        upstream_closed = asyncio.Event()

        async def endless_stream() -> AsyncIterator[bytes]:
            try:
                yield b"data: first\n\n"
                browser_left.set()
                await asyncio.Event().wait()
            finally:
                upstream_closed.set()

        upstream = Upstream(
            lambda request: httpx.Response(200, content=endless_stream())
        )
        proxy, _app = build_proxy(upstream)
        send = RecordingSend()

        await asyncio.wait_for(
            proxy(
                http_scope(f"{SERVICE_PREFIX}v1/events"),
                scripted_receive(no_body(), then_wait=browser_left),
                send,
            ),
            timeout=5,
        )

        assert upstream_closed.is_set()
        assert send.body_messages == [
            {
                "type": "http.response.body",
                "body": b"data: first\n\n",
                "more_body": True,
            }
        ]

    async def test_other_messages_while_streaming_do_not_end_it(self) -> None:
        async def chunks() -> AsyncIterator[bytes]:
            await asyncio.sleep(0.01)
            yield b"done"

        upstream = Upstream(lambda request: httpx.Response(200, content=chunks()))
        proxy, _app = build_proxy(upstream)
        send = RecordingSend()
        # A stray body message after the request: the watcher keeps waiting.
        messages = [
            *no_body(),
            {"type": "http.request", "body": b"", "more_body": False},
        ]

        await proxy(
            http_scope(f"{SERVICE_PREFIX}v1/events"), scripted_receive(messages), send
        )

        assert send.body_messages[-1] == {
            "type": "http.response.body",
            "body": b"",
            "more_body": False,
        }

    async def test_an_upstream_failing_mid_stream_ends_a_stream_cleanly(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        async def failing_stream() -> AsyncIterator[bytes]:
            yield b"data: first\n\n"
            raise httpx.ReadError("upstream went away")

        upstream = Upstream(
            lambda request: httpx.Response(200, content=failing_stream())
        )
        proxy, _app = build_proxy(upstream)

        with caplog.at_level(logging.WARNING, logger=registry_proxy.__name__):
            send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/events"))

        assert send.body_messages[-1] == {
            "type": "http.response.body",
            "body": b"",
            "more_body": False,
        }
        assert "sdr-manager-local stopped answering mid-response" in caplog.text

    async def test_an_upstream_failing_mid_body_of_known_length_leaves_the_response_unfinished(
        self,
    ) -> None:
        async def failing_stream() -> AsyncIterator[bytes]:
            yield b"12345"
            raise httpx.ReadError("upstream went away")

        upstream = Upstream(
            lambda request: httpx.Response(
                200, content=failing_stream(), headers={"content-length": "10"}
            )
        )
        proxy, _app = build_proxy(upstream)

        send = await call(proxy, http_scope(f"{SERVICE_PREFIX}v1/export"))

        # No final message: the server drops the connection rather than pass off five bytes as ten.
        assert send.body_messages == [
            {"type": "http.response.body", "body": b"12345", "more_body": True}
        ]


class TestHttpClient:
    def test_is_built_once_on_first_use_and_verifies_with_the_internal_ca(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        verify_calls: list[None] = []

        def recording_verify() -> bool:
            verify_calls.append(None)
            return True

        monkeypatch.setattr(registry_proxy, "internal_verify", recording_verify)
        proxy = RegistryProxy(RecordingApp(), service_registry=build_registry())

        assert verify_calls == []
        first = proxy._http_client()
        second = proxy._http_client()

        assert first is second
        assert verify_calls == [None]
        assert first.timeout == UPSTREAM_TIMEOUT
        assert first.timeout.read is None
        assert first.follow_redirects is False

    async def test_aclose_closes_the_pool_and_a_second_call_is_harmless(self) -> None:
        proxy = RegistryProxy(RecordingApp(), service_registry=build_registry())
        client = proxy._http_client()

        await proxy.aclose()
        await proxy.aclose()

        assert client.is_closed
        # A request after closing builds a fresh pool rather than failing.
        assert proxy._http_client() is not client
        await proxy.aclose()

    async def test_aclose_before_any_request_does_nothing(self) -> None:
        proxy = RegistryProxy(RecordingApp(), service_registry=build_registry())

        await proxy.aclose()

        assert proxy._client is None


def test_uses_cores_internal_url_for_cores_own_prefixes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Core's prefixes resolve to core whatever its URL is: never proxied, even
    # though core's URL is an http address like a service's.
    monkeypatch.setattr(settings, "core_internal_url", "http://127.0.0.1:8081")
    proxy = RegistryProxy(RecordingApp(), service_registry=build_registry())

    assert proxy.proxied_route(CORE_PATH) is None
    route = proxy.proxied_route(f"{SERVICE_PREFIX}v1")
    assert route is not None
    assert route.service_id == SERVICE_ID
