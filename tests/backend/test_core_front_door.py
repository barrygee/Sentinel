"""The front door (`backend/core/front_door.py`): Caddy's per-listener rules, done in ASGI for the native runtime.

Each rule is checked through a real ASGI round trip, and the rule tables are
checked against `gateway/caddy.json`, so the native and Docker runtimes can't
drift apart while both exist.
"""

from __future__ import annotations

import gzip
import json
from pathlib import Path

import httpx
import pytest
from fastapi import FastAPI, Request, WebSocket
from fastapi.responses import PlainTextResponse, StreamingResponse
from starlette.testclient import TestClient
from starlette.types import Message, Receive, Scope, Send
from starlette.websockets import WebSocketDisconnect

from backend.core import front_door
from backend.core.front_door import (
    COMPRESSED_PATH_PATTERNS,
    GENERAL_BODY_LIMIT_BYTES,
    INTERNAL_PATH_PATTERNS,
    RECORDING_BODY_LIMIT_BYTES,
    RECORDING_UPLOAD_PATH,
    SERVICE_PATH_PATTERNS,
    UNCOMPRESSED_PATH_PATTERNS,
    FrontDoor,
    ListenerRole,
    body_limit_bytes,
    is_compressible_path,
    is_path_served,
)

CADDY_CONFIG = Path(__file__).resolve().parents[2] / "gateway" / "caddy.json"
LARGE_TEXT = "x" * 5000
# A small cap so the tests needn't send megabytes.
TEST_BODY_LIMIT_BYTES = 100


def build_app() -> FastAPI:
    app = FastAPI()

    @app.get("/internal/ping")
    async def internal_ping() -> dict[str, bool]:
        return {"ok": True}

    @app.get("/internal")
    async def internal_root() -> dict[str, bool]:
        return {"ok": True}

    @app.get("/health")
    async def health() -> dict[str, bool]:
        return {"ok": True}

    @app.get("/api/settings")
    async def settings_root() -> dict[str, bool]:
        return {"ok": True}

    @app.get("/api/settings/app")
    async def settings_namespace() -> dict[str, bool]:
        return {"ok": True}

    @app.get("/api/other")
    async def other() -> dict[str, bool]:
        return {"ok": True}

    @app.post("/api/upload")
    async def upload(request: Request) -> dict[str, int]:
        body = await request.body()
        return {"length": len(body)}

    @app.post(RECORDING_UPLOAD_PATH)
    async def recording_upload(request: Request) -> dict[str, int]:
        body = await request.body()
        return {"length": len(body)}

    @app.get("/spa-assets/app.js")
    async def bundle() -> PlainTextResponse:
        return PlainTextResponse(LARGE_TEXT)

    @app.get("/assets/tiles/basemap.pbf")
    async def tile() -> PlainTextResponse:
        return PlainTextResponse(LARGE_TEXT)

    @app.get("/assets/uk.pmtiles")
    async def archive() -> PlainTextResponse:
        return PlainTextResponse(LARGE_TEXT)

    @app.get("/api/large")
    async def large_api() -> PlainTextResponse:
        return PlainTextResponse(LARGE_TEXT)

    @app.get("/spa-assets/events")
    async def events() -> StreamingResponse:
        async def stream():
            yield ("data: 1\n\n" + " " * 2000).encode()

        return StreamingResponse(stream(), media_type="text/event-stream")

    @app.websocket("/ws/echo")
    async def echo(websocket: WebSocket) -> None:
        await websocket.accept()
        await websocket.send_text("hello")
        await websocket.close()

    @app.websocket("/internal/socket")
    async def internal_socket(websocket: WebSocket) -> None:
        await websocket.accept()
        await websocket.send_text("hello")
        await websocket.close()

    return app


@pytest.fixture
def small_body_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(front_door, "GENERAL_BODY_LIMIT_BYTES", TEST_BODY_LIMIT_BYTES)
    monkeypatch.setattr(
        front_door, "RECORDING_BODY_LIMIT_BYTES", TEST_BODY_LIMIT_BYTES * 3
    )


def client_for(role: ListenerRole, app=None) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=FrontDoor(app or build_app(), role)),
        base_url="http://sentinel",
    )


async def body_in_chunks(chunk_count: int, chunk_size: int):
    for _ in range(chunk_count):
        yield b"a" * chunk_size


# --- path rules -------------------------------------------------------------


@pytest.mark.parametrize(
    ("role", "request_path", "served"),
    [
        (ListenerRole.WEB, "/internal", False),
        (ListenerRole.WEB, "/internal/registry/register", False),
        (ListenerRole.WEB, "/internals", True),
        (ListenerRole.WEB, "/api/air/", True),
        (ListenerRole.WEB, "/health", True),
        # Caddy's path matcher ignores case, so the front door does too.
        (ListenerRole.WEB, "/INTERNAL/registry/register", False),
        (ListenerRole.WEB, "/Internal/registry/register", False),
        (ListenerRole.WEB, "/INTERNAL", False),
        (ListenerRole.WEB, "/INTERNALS", True),
        (ListenerRole.SERVICE, "/internal/registry/register", True),
        (ListenerRole.SERVICE, "/INTERNAL/registry/register", True),
        (ListenerRole.SERVICE, "/HEALTH", True),
        (ListenerRole.SERVICE, "/API/AIR/", False),
        (ListenerRole.SERVICE, "/internal", False),
        (ListenerRole.SERVICE, "/api/settings", True),
        (ListenerRole.SERVICE, "/api/settings/app", True),
        (ListenerRole.SERVICE, "/api/settingsx", False),
        (ListenerRole.SERVICE, "/health", True),
        (ListenerRole.SERVICE, "/healthz", False),
        (ListenerRole.SERVICE, "/api/air/", False),
        (ListenerRole.SERVICE, "/", False),
        (ListenerRole.DEV, "/internal/registry/register", True),
        (ListenerRole.DEV, "/api/air/", True),
    ],
)
def test_is_path_served(role, request_path, served):
    assert is_path_served(role, request_path) is served


@pytest.mark.parametrize(
    "request_path", ["/internal/ping", "/internal", "/INTERNAL/ping", "/Internal"]
)
async def test_web_listener_answers_internal_paths_with_json_404(request_path):
    async with client_for(ListenerRole.WEB) as client:
        response = await client.get(request_path)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
    assert response.headers["content-type"] == "application/json"


async def test_web_listener_serves_other_paths():
    async with client_for(ListenerRole.WEB) as client:
        response = await client.get("/api/other")
    assert response.status_code == 200


@pytest.mark.parametrize(
    "request_path", ["/internal/ping", "/health", "/api/settings", "/api/settings/app"]
)
async def test_service_listener_serves_its_paths(request_path):
    async with client_for(ListenerRole.SERVICE) as client:
        response = await client.get(request_path)
    assert response.status_code == 200


@pytest.mark.parametrize(
    "request_path", ["/api/other", "/spa-assets/app.js", "/internal"]
)
async def test_service_listener_refuses_every_other_path(request_path):
    async with client_for(ListenerRole.SERVICE) as client:
        response = await client.get(request_path)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


async def test_dev_listener_serves_internal_and_web_paths():
    async with client_for(ListenerRole.DEV) as client:
        assert (await client.get("/internal/ping")).status_code == 200
        assert (await client.get("/api/other")).status_code == 200


def test_web_listener_refuses_internal_websocket():
    with TestClient(FrontDoor(build_app(), ListenerRole.WEB)) as client:
        with pytest.raises(WebSocketDisconnect) as refused:
            with client.websocket_connect("/internal/socket"):
                pass
    assert refused.value.code == 1008


def test_service_listener_refuses_browser_websocket():
    with TestClient(FrontDoor(build_app(), ListenerRole.SERVICE)) as client:
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/ws/echo"):
                pass


def test_web_listener_passes_websockets_through():
    with TestClient(FrontDoor(build_app(), ListenerRole.WEB)) as client:
        with client.websocket_connect("/ws/echo") as websocket:
            assert websocket.receive_text() == "hello"


async def test_lifespan_passes_straight_through():
    seen_scope_types: list[str] = []

    async def inner_app(scope: Scope, receive: Receive, send: Send) -> None:
        seen_scope_types.append(scope["type"])

    async def receive() -> Message:
        return {"type": "lifespan.startup"}

    async def send(message: Message) -> None:
        raise AssertionError("the front door must not answer lifespan itself")

    await FrontDoor(inner_app, ListenerRole.SERVICE)(
        {"type": "lifespan"}, receive, send
    )
    assert seen_scope_types == ["lifespan"]


# --- body limits ------------------------------------------------------------


@pytest.mark.parametrize(
    ("role", "request_path", "limit"),
    [
        (ListenerRole.WEB, RECORDING_UPLOAD_PATH, RECORDING_BODY_LIMIT_BYTES),
        (ListenerRole.DEV, RECORDING_UPLOAD_PATH, RECORDING_BODY_LIMIT_BYTES),
        (ListenerRole.SERVICE, RECORDING_UPLOAD_PATH, GENERAL_BODY_LIMIT_BYTES),
        (ListenerRole.WEB, RECORDING_UPLOAD_PATH + "/", GENERAL_BODY_LIMIT_BYTES),
        (ListenerRole.WEB, "/api/settings", GENERAL_BODY_LIMIT_BYTES),
        (ListenerRole.SERVICE, "/internal/registry/register", GENERAL_BODY_LIMIT_BYTES),
    ],
)
def test_body_limit_bytes(role, request_path, limit):
    assert body_limit_bytes(role, request_path) == limit


@pytest.mark.usefixtures("small_body_limit")
async def test_body_at_the_limit_is_accepted():
    async with client_for(ListenerRole.WEB) as client:
        response = await client.post(
            "/api/upload", content=b"a" * TEST_BODY_LIMIT_BYTES
        )
    assert response.status_code == 200
    assert response.json() == {"length": TEST_BODY_LIMIT_BYTES}


@pytest.mark.usefixtures("small_body_limit")
async def test_declared_length_over_the_limit_is_refused_before_the_app_runs():
    calls: list[str] = []

    async def inner_app(scope: Scope, receive: Receive, send: Send) -> None:
        calls.append(scope["path"])

    async with client_for(ListenerRole.WEB, inner_app) as client:
        response = await client.post(
            "/api/upload", content=b"a" * (TEST_BODY_LIMIT_BYTES + 1)
        )
    assert response.status_code == 413
    assert response.json() == {"detail": "Request body too large"}
    assert response.headers["cache-control"] == "no-store"
    assert calls == []


@pytest.mark.usefixtures("small_body_limit")
async def test_chunked_body_over_the_limit_is_refused():
    async with client_for(ListenerRole.WEB) as client:
        response = await client.post(
            "/api/upload", content=body_in_chunks(5, TEST_BODY_LIMIT_BYTES // 2)
        )
    assert response.status_code == 413
    assert response.json() == {"detail": "Request body too large"}


@pytest.mark.usefixtures("small_body_limit")
async def test_chunked_body_under_the_limit_is_accepted():
    async with client_for(ListenerRole.WEB) as client:
        response = await client.post(
            "/api/upload", content=body_in_chunks(2, TEST_BODY_LIMIT_BYTES // 2)
        )
    assert response.status_code == 200
    assert response.json() == {"length": TEST_BODY_LIMIT_BYTES}


@pytest.mark.usefixtures("small_body_limit")
async def test_recording_upload_gets_the_larger_limit_on_the_web_listener():
    body = b"a" * (TEST_BODY_LIMIT_BYTES * 2)
    async with client_for(ListenerRole.WEB) as client:
        response = await client.post(RECORDING_UPLOAD_PATH, content=body)
    assert response.status_code == 200
    assert response.json() == {"length": len(body)}


@pytest.mark.usefixtures("small_body_limit")
async def test_recording_upload_over_its_limit_is_refused():
    async with client_for(ListenerRole.WEB) as client:
        response = await client.post(
            RECORDING_UPLOAD_PATH, content=b"a" * (TEST_BODY_LIMIT_BYTES * 3 + 1)
        )
    assert response.status_code == 413


@pytest.mark.usefixtures("small_body_limit")
async def test_malformed_content_length_falls_back_to_counting_bytes():
    received: list[int] = []

    async def inner_app(scope: Scope, receive: Receive, send: Send) -> None:
        message = await receive()
        received.append(len(message["body"]))
        await send({"type": "http.response.start", "status": 204, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    sent: list[Message] = []

    async def receive() -> Message:
        return {"type": "http.request", "body": b"a" * 10, "more_body": False}

    async def send(message: Message) -> None:
        sent.append(message)

    scope = {
        "type": "http",
        "path": "/api/upload",
        "headers": [(b"content-length", b"not-a-number")],
    }
    await FrontDoor(inner_app, ListenerRole.WEB)(scope, receive, send)
    assert received == [10]
    assert sent[0]["status"] == 204


@pytest.mark.usefixtures("small_body_limit")
async def test_app_that_swallows_the_cap_and_raises_something_else_still_gets_413():
    async def inner_app(scope: Scope, receive: Receive, send: Send) -> None:
        try:
            await receive()
        except front_door.RequestBodyTooLarge as error:
            raise RuntimeError("wrapped by the app") from error

    sent: list[Message] = []

    async def receive() -> Message:
        return {
            "type": "http.request",
            "body": b"a" * (TEST_BODY_LIMIT_BYTES + 1),
            "more_body": False,
        }

    async def send(message: Message) -> None:
        sent.append(message)

    await FrontDoor(inner_app, ListenerRole.WEB)(
        {"type": "http", "path": "/api/upload", "headers": []}, receive, send
    )
    assert sent[0]["status"] == 413


async def test_unrelated_app_errors_still_propagate():
    async def inner_app(scope: Scope, receive: Receive, send: Send) -> None:
        raise RuntimeError("a real bug")

    async def receive() -> Message:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: Message) -> None:
        pass

    with pytest.raises(RuntimeError, match="a real bug"):
        await FrontDoor(inner_app, ListenerRole.WEB)(
            {"type": "http", "path": "/api/x", "headers": []}, receive, send
        )


@pytest.mark.usefixtures("small_body_limit")
async def test_cap_hit_after_the_response_started_sends_nothing_more():
    async def inner_app(scope: Scope, receive: Receive, send: Send) -> None:
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await receive()

    sent: list[Message] = []

    async def receive() -> Message:
        return {
            "type": "http.request",
            "body": b"a" * (TEST_BODY_LIMIT_BYTES + 1),
            "more_body": False,
        }

    async def send(message: Message) -> None:
        sent.append(message)

    await FrontDoor(inner_app, ListenerRole.WEB)(
        {"type": "http", "path": "/api/upload", "headers": []}, receive, send
    )
    assert [message["type"] for message in sent] == ["http.response.start"]
    assert sent[0]["status"] == 200


async def test_disconnect_messages_are_passed_on_uncounted():
    seen: list[str] = []

    async def inner_app(scope: Scope, receive: Receive, send: Send) -> None:
        seen.append((await receive())["type"])

    async def receive() -> Message:
        return {"type": "http.disconnect"}

    async def send(message: Message) -> None:
        pass

    await FrontDoor(inner_app, ListenerRole.WEB)(
        {"type": "http", "path": "/api/x", "headers": []}, receive, send
    )
    assert seen == ["http.disconnect"]


# --- compression ------------------------------------------------------------


@pytest.mark.parametrize(
    ("request_path", "compressible"),
    [
        ("/spa-assets/index-Ab12.js", True),
        ("/SPA-ASSETS/index-Ab12.js", True),
        ("/remotes/air/remoteEntry.js", True),
        ("/assets/fiord.json", True),
        ("/assets/fonts/Noto Sans Regular/0-255.pbf", True),
        ("/fonts/Barlow-400.woff2", True),
        ("/assets/tiles/basemap.pbf", False),
        ("/assets/uk.pmtiles", False),
        ("/assets/UK.PMTILES", False),
        ("/remotes/air/data.pmtiles", False),
        ("/api/air/aircraft", False),
        ("/api/air/messages/stream", False),
        ("/", False),
    ],
)
def test_is_compressible_path(request_path, compressible):
    assert is_compressible_path(request_path) is compressible


async def test_static_build_output_is_gzipped():
    async with client_for(ListenerRole.WEB) as client:
        response = await client.get(
            "/spa-assets/app.js", headers={"accept-encoding": "gzip"}
        )
    assert response.headers["content-encoding"] == "gzip"
    assert response.text == LARGE_TEXT


@pytest.mark.parametrize(
    "request_path", ["/api/large", "/assets/tiles/basemap.pbf", "/assets/uk.pmtiles"]
)
async def test_api_and_tiles_are_never_gzipped(request_path):
    async with client_for(ListenerRole.WEB) as client:
        response = await client.get(request_path, headers={"accept-encoding": "gzip"})
    assert response.status_code == 200
    assert "content-encoding" not in response.headers


async def test_event_streams_are_never_gzipped_even_on_a_static_path():
    async with client_for(ListenerRole.WEB) as client:
        response = await client.get(
            "/spa-assets/events", headers={"accept-encoding": "gzip"}
        )
    assert "content-encoding" not in response.headers
    assert response.text.startswith("data: 1")


async def test_gzip_body_is_valid():
    transport = httpx.ASGITransport(app=FrontDoor(build_app(), ListenerRole.WEB))
    async with httpx.AsyncClient(
        transport=transport, base_url="http://sentinel"
    ) as client:
        async with client.stream(
            "GET", "/spa-assets/app.js", headers={"accept-encoding": "gzip"}
        ) as response:
            raw = b"".join([chunk async for chunk in response.aiter_raw()])
    assert gzip.decompress(raw).decode() == LARGE_TEXT


# --- parity with gateway/caddy.json ----------------------------------------


def caddy_servers() -> dict:
    return json.loads(CADDY_CONFIG.read_text())["apps"]["http"]["servers"]


def body_limits_of(routes: list[dict]) -> list[int]:
    return [
        handler["max_size"]
        for route in routes
        for handler in route.get("handle", [])
        if handler["handler"] == "request_body"
    ]


def test_body_limits_match_caddy():
    browser_limits = body_limits_of(caddy_servers()["sentinel"]["routes"])
    service_limits = body_limits_of(caddy_servers()["service_entrypoint"]["routes"])
    assert sorted(browser_limits) == sorted(
        [GENERAL_BODY_LIMIT_BYTES, RECORDING_BODY_LIMIT_BYTES]
    )
    assert service_limits == [GENERAL_BODY_LIMIT_BYTES]


def test_recording_path_matches_caddy():
    (recording_route,) = [
        route
        for route in caddy_servers()["sentinel"]["routes"]
        if route.get("match")
        and route["match"][0].get("path") == [RECORDING_UPLOAD_PATH]
    ]
    assert body_limits_of([recording_route]) == [RECORDING_BODY_LIMIT_BYTES]


def test_internal_paths_match_caddy():
    (internal_route,) = [
        route
        for route in caddy_servers()["sentinel"]["routes"]
        if route.get("match")
        and route["match"][0].get("path") == list(INTERNAL_PATH_PATTERNS)
    ]
    assert internal_route["handle"][0]["status_code"] == 404


def test_service_paths_match_caddy():
    (service_route,) = [
        route
        for route in caddy_servers()["service_entrypoint"]["routes"]
        if route.get("@id") == "service_entrypoint_paths"
    ]
    assert service_route["match"][0]["path"] == list(SERVICE_PATH_PATTERNS)


def test_compression_paths_match_caddy():
    (compression_route,) = [
        route
        for route in caddy_servers()["sentinel"]["routes"]
        if route.get("@id") == "static_compression"
    ]
    (matcher,) = compression_route["match"]
    assert matcher["path"] == list(COMPRESSED_PATH_PATTERNS)
    assert matcher["not"][0]["path"] == list(UNCOMPRESSED_PATH_PATTERNS)
