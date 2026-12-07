"""One app on several listeners with one lifespan (`sentinel_app.multi_server`).

These run real uvicorn servers in the test's event loop, on free loopback
ports, around a small ASGI app that records its lifespan. The full app under
`sentinel run app`, with real signals, is `test_sentinel_app_boot.py`'s job.
"""

from __future__ import annotations

import asyncio
import logging
import signal
import socket
import ssl
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

import httpx
import pytest
import uvicorn
from backend.core.front_door import FrontDoor, ListenerRole
from backend.core.registry_proxy import RegistryProxy
from backend.scripts.native_credentials import NativeCredentialPaths, generate_native_credentials

from sentinel_app import multi_server
from sentinel_app.listeners import Listener, TlsFiles
from sentinel_app.multi_server import (
    EXIT_LISTENER_FAILED,
    EXIT_OK,
    EXIT_STARTUP_FAILED,
    ListenerServer,
    SharedLifespanState,
    bind_listener_socket,
    listener_config,
    prepare_listeners,
    run_listeners,
    serve_listeners,
)
from sentinel_app.signal_coordinator import SignalCoordinator

READY_TIMEOUT_SECONDS = 10


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def can_bind(port: int) -> bool:
    try:
        with socket.create_server(("127.0.0.1", port)):
            return True
    except OSError:
        return False


class RecordingApp:
    """An ASGI app that records its lifespan and every request, and hands requests the lifespan's state."""

    def __init__(self, *, fail_startup: bool = False) -> None:
        self.events: list[str] = []
        self.fail_startup = fail_startup

    async def __call__(self, scope: dict[str, Any], receive: Callable[[], Awaitable[dict]], send: Callable) -> None:
        if scope["type"] == "lifespan":
            while True:
                message = await receive()
                if message["type"] == "lifespan.startup":
                    self.events.append("startup")
                    if self.fail_startup:
                        await send({"type": "lifespan.startup.failed", "message": "refused"})
                        return
                    scope["state"]["greeting"] = "shared"
                    await send({"type": "lifespan.startup.complete"})
                elif message["type"] == "lifespan.shutdown":
                    self.events.append("shutdown")
                    await send({"type": "lifespan.shutdown.complete"})
                    return
        self.events.append(f"request {scope['path']}")
        body = scope.get("state", {}).get("greeting", "no state").encode()
        await send({"type": "http.response.start", "status": 200, "headers": [(b"content-type", b"text/plain")]})
        await send({"type": "http.response.body", "body": body})


@pytest.fixture(scope="module")
def credentials(tmp_path_factory: pytest.TempPathFactory) -> NativeCredentialPaths:
    """Real native credentials (a CA and the app's certificate), made once for the module."""
    return generate_native_credentials(tmp_path_factory.mktemp("credentials"))


def http_listener(name: str = "web", role: ListenerRole = ListenerRole.WEB, *, required: bool = True) -> Listener:
    return Listener(name, role, "127.0.0.1", free_port(), required=required)


@pytest.fixture
def bound_sockets(monkeypatch: pytest.MonkeyPatch) -> list[socket.socket]:
    """Every socket the server binds, kept here so the test can tell an explicit close from garbage collection."""
    sockets: list[socket.socket] = []

    def recording_bind(host: str, port: int) -> socket.socket:
        bound_socket = bind_listener_socket(host, port)
        sockets.append(bound_socket)
        return bound_socket

    monkeypatch.setattr(multi_server, "bind_listener_socket", recording_bind)
    return sockets


@pytest.fixture
def created_proxies(monkeypatch: pytest.MonkeyPatch) -> list[RecordingRegistryProxy]:
    """Every registry proxy `serve_listeners` creates, recording what it wraps and whether it was closed."""
    proxies: list[RecordingRegistryProxy] = []

    def create(app: Any) -> RecordingRegistryProxy:
        proxy = RecordingRegistryProxy(app)
        proxies.append(proxy)
        return proxy

    monkeypatch.setattr(multi_server, "RegistryProxy", create)
    return proxies


class RecordingRegistryProxy(RegistryProxy):
    def __init__(self, app: Any) -> None:
        super().__init__(app)
        self.close_count = 0

    async def aclose(self) -> None:
        self.close_count += 1
        await super().aclose()


async def wait_until_answering(client: httpx.AsyncClient, url: str) -> None:
    deadline = asyncio.get_running_loop().time() + READY_TIMEOUT_SECONDS
    while asyncio.get_running_loop().time() < deadline:
        try:
            await client.get(url)
            return
        except httpx.TransportError:
            await asyncio.sleep(0.05)
    pytest.fail(f"{url} did not answer in {READY_TIMEOUT_SECONDS} s")


class TestListenerConfig:
    def test_wraps_the_app_in_a_front_door_for_the_role_without_proxy_headers_or_lifespan(self) -> None:
        app = RecordingApp()

        config = listener_config(app, Listener("service", ListenerRole.SERVICE, "127.0.0.1", 9081))

        assert config.loaded is True
        assert isinstance(config.app, FrontDoor)
        assert (config.app.app, config.app.role) == (app, ListenerRole.SERVICE)
        assert (config.host, config.port, config.proxy_headers, config.lifespan, config.log_config) == (
            "127.0.0.1",
            9081,
            False,
            "off",
            None,
        )
        assert config.ssl is None

    def test_loads_the_tls_certificate_when_the_listener_has_one(self, credentials: NativeCredentialPaths) -> None:
        listener = Listener(
            "web-https",
            ListenerRole.WEB,
            "127.0.0.1",
            9444,
            tls=TlsFiles(credentials.app_certificate, credentials.app_private_key),
        )

        assert isinstance(listener_config(RecordingApp(), listener).ssl, ssl.SSLContext)

    def test_a_broken_key_raises_an_os_error(self, tmp_path: Path, credentials: NativeCredentialPaths) -> None:
        broken_key = tmp_path / "private-key.pem"
        broken_key.write_text("not a key")
        listener = Listener(
            "web-https", ListenerRole.WEB, "127.0.0.1", 9444, tls=TlsFiles(credentials.app_certificate, broken_key)
        )

        with pytest.raises(OSError):
            listener_config(RecordingApp(), listener)


class TestBindListenerSocket:
    def test_binds_a_listening_ipv4_socket(self) -> None:
        port = free_port()

        with bind_listener_socket("127.0.0.1", port) as bound_socket:
            assert bound_socket.family == socket.AF_INET
            assert bound_socket.getsockname() == ("127.0.0.1", port)
            assert not can_bind(port)

    @pytest.mark.skipif(not socket.has_ipv6, reason="no IPv6 on this machine")
    def test_an_address_with_colons_is_ipv6(self) -> None:
        try:
            bound_socket = bind_listener_socket("::1", 0)
        except OSError:
            pytest.skip("IPv6 loopback is not configured")
        with bound_socket:
            assert bound_socket.family == socket.AF_INET6

    def test_a_taken_port_raises(self) -> None:
        with bind_listener_socket("127.0.0.1", free_port()) as taken:
            with pytest.raises(OSError):
                bind_listener_socket("127.0.0.1", taken.getsockname()[1])


class TestPrepareListeners:
    def test_every_listener_loaded_and_bound(self) -> None:
        listeners = [http_listener("web"), http_listener("service", ListenerRole.SERVICE)]

        ready = prepare_listeners(RecordingApp(), listeners)

        assert ready is not None
        assert [ready_listener.listener for ready_listener in ready] == listeners
        for ready_listener in ready:
            assert ready_listener.bound_socket.getsockname()[1] == ready_listener.listener.port
            ready_listener.bound_socket.close()

    def test_an_optional_listener_with_a_broken_certificate_is_skipped_with_a_warning(
        self, tmp_path: Path, caplog: pytest.LogCaptureFixture
    ) -> None:
        missing = TlsFiles(tmp_path / "missing.pem", tmp_path / "missing-key.pem")
        https = Listener("web-https", ListenerRole.WEB, "127.0.0.1", free_port(), tls=missing, required=False)
        web = http_listener("web")

        with caplog.at_level(logging.WARNING, logger=multi_server.__name__):
            ready = prepare_listeners(RecordingApp(), [web, https])

        assert ready is not None
        assert [ready_listener.listener for ready_listener in ready] == [web]
        assert "is off: its TLS certificate did not load" in caplog.text
        # The skipped listener never held its port.
        assert can_bind(https.port)
        ready[0].bound_socket.close()

    def test_an_optional_listener_whose_port_is_taken_is_skipped(self, caplog: pytest.LogCaptureFixture) -> None:
        optional = http_listener("web-https", required=False)
        web = http_listener("web")

        with bind_listener_socket("127.0.0.1", optional.port):
            with caplog.at_level(logging.WARNING, logger=multi_server.__name__):
                ready = prepare_listeners(RecordingApp(), [web, optional])

        assert ready is not None
        assert [ready_listener.listener for ready_listener in ready] == [web]
        assert "is off: its address could not be bound" in caplog.text
        ready[0].bound_socket.close()

    def test_a_required_listener_whose_port_is_taken_fails_and_closes_the_others(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        web = http_listener("web")
        service = http_listener("service", ListenerRole.SERVICE)

        with bind_listener_socket("127.0.0.1", service.port):
            with caplog.at_level(logging.ERROR, logger=multi_server.__name__):
                assert prepare_listeners(RecordingApp(), [web, service]) is None

        assert "cannot serve service" in caplog.text
        # The listener bound before the failure let go of its port.
        assert can_bind(web.port)

    def test_a_required_listener_with_a_broken_certificate_fails(self, tmp_path: Path) -> None:
        missing = TlsFiles(tmp_path / "missing.pem", tmp_path / "missing-key.pem")
        required_https = Listener("web-https", ListenerRole.WEB, "127.0.0.1", free_port(), tls=missing)

        assert prepare_listeners(RecordingApp(), [required_https]) is None


class TestServerPieces:
    async def test_the_shared_lifespan_starts_nothing_and_shares_the_state(self) -> None:
        state = {"greeting": "shared"}
        lifespan = SharedLifespanState(state)

        await lifespan.startup()
        await lifespan.shutdown()

        assert lifespan.state is state
        assert lifespan.should_exit is False

    def test_a_listener_server_leaves_the_signal_handlers_alone(self) -> None:
        server = ListenerServer(uvicorn.Config(RecordingApp()))
        before = signal.getsignal(signal.SIGTERM)

        with server.capture_signals():
            assert signal.getsignal(signal.SIGTERM) is before


class TestServeListeners:
    async def test_runs_the_lifespan_once_around_every_listener(self) -> None:
        app = RecordingApp()
        web = http_listener("web")
        service = http_listener("service", ListenerRole.SERVICE)
        coordinator = SignalCoordinator()

        serving = asyncio.create_task(serve_listeners(app, [web, service], coordinator))
        async with httpx.AsyncClient() as client:
            await wait_until_answering(client, f"{service.url}/health")
            web_page = await client.get(f"{web.url}/page")
            web_internal = await client.get(f"{web.url}/internal/registry")
            service_health = await client.get(f"{service.url}/health")
            service_page = await client.get(f"{service.url}/page")
        coordinator.request_shutdown()
        exit_code = await serving

        assert exit_code == EXIT_OK
        # Each listener serves its role's paths, and requests see the lifespan's state.
        assert (web_page.status_code, web_page.text) == (200, "shared")
        assert web_internal.status_code == 404
        assert (service_health.status_code, service_health.text) == (200, "shared")
        assert service_page.status_code == 404
        # One startup before any request, one shutdown after the last.
        assert app.events[0] == "startup"
        assert app.events[-1] == "shutdown"
        assert app.events.count("startup") == app.events.count("shutdown") == 1
        assert can_bind(web.port) and can_bind(service.port)

    async def test_every_listener_reaches_the_app_through_one_registry_proxy_closed_at_the_end(
        self, created_proxies: list[RecordingRegistryProxy], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        app = RecordingApp()
        configured_apps: list[Any] = []
        real_listener_config = multi_server.listener_config

        def recording_listener_config(routed_app: Any, listener: Listener) -> uvicorn.Config:
            configured_apps.append(routed_app)
            return real_listener_config(routed_app, listener)

        monkeypatch.setattr(multi_server, "listener_config", recording_listener_config)
        web = http_listener("web")
        service = http_listener("service", ListenerRole.SERVICE)
        coordinator = SignalCoordinator()

        serving = asyncio.create_task(serve_listeners(app, [web, service], coordinator))
        async with httpx.AsyncClient() as client:
            await wait_until_answering(client, f"{service.url}/health")
            page = await client.get(f"{web.url}/page")
        coordinator.request_shutdown()
        assert await serving == EXIT_OK

        [proxy] = created_proxies
        assert proxy.app is app
        assert configured_apps == [proxy, proxy]
        assert (page.status_code, page.text) == (200, "shared")
        assert proxy.close_count == 1

    async def test_the_registry_proxy_is_closed_when_a_listener_cannot_start(
        self, created_proxies: list[RecordingRegistryProxy]
    ) -> None:
        service = http_listener("service", ListenerRole.SERVICE)

        with bind_listener_socket("127.0.0.1", service.port):
            exit_code = await serve_listeners(RecordingApp(), [service], SignalCoordinator())

        assert exit_code == EXIT_LISTENER_FAILED
        assert [proxy.close_count for proxy in created_proxies] == [1]

    async def test_a_listener_that_cannot_start_stops_the_app_before_the_lifespan(self) -> None:
        app = RecordingApp()
        service = http_listener("service", ListenerRole.SERVICE)

        with bind_listener_socket("127.0.0.1", service.port):
            exit_code = await serve_listeners(app, [http_listener("web"), service], SignalCoordinator())

        assert exit_code == EXIT_LISTENER_FAILED
        assert app.events == []

    async def test_a_failed_startup_exits_three_and_closes_the_sockets(
        self, bound_sockets: list[socket.socket]
    ) -> None:
        app = RecordingApp(fail_startup=True)

        exit_code = await serve_listeners(app, [http_listener("web")], SignalCoordinator())

        assert exit_code == EXIT_STARTUP_FAILED
        assert app.events == ["startup"]
        assert len(bound_sockets) == 1
        assert bound_sockets[0].fileno() == -1

    async def test_a_signal_during_startup_stops_without_serving(self, bound_sockets: list[socket.socket]) -> None:
        app = RecordingApp()
        coordinator = SignalCoordinator()
        coordinator.request_shutdown()

        exit_code = await serve_listeners(app, [http_listener("web")], coordinator)

        assert exit_code == EXIT_OK
        assert app.events == ["startup", "shutdown"]
        assert len(bound_sockets) == 1
        assert bound_sockets[0].fileno() == -1

    async def test_a_forced_exit_skips_the_lifespan_shutdown(self) -> None:
        app = RecordingApp()
        coordinator = SignalCoordinator()
        coordinator.request_shutdown(force=True)

        assert await serve_listeners(app, [http_listener("web")], coordinator) == EXIT_OK
        assert app.events == ["startup"]

    async def test_one_server_failing_takes_the_others_down_and_is_logged(
        self, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
    ) -> None:
        app = RecordingApp()
        web = http_listener("web")
        failing = http_listener("service", ListenerRole.SERVICE)
        real_serve = ListenerServer.serve

        async def serve_or_fail(self: ListenerServer, sockets: list[socket.socket] | None = None) -> None:
            if self.config.port == failing.port:
                raise RuntimeError("uvicorn broke")
            await real_serve(self, sockets=sockets)

        monkeypatch.setattr(ListenerServer, "serve", serve_or_fail)

        with caplog.at_level(logging.ERROR, logger=multi_server.__name__):
            exit_code = await asyncio.wait_for(serve_listeners(app, [web, failing], SignalCoordinator()), 10)

        assert exit_code == EXIT_OK
        assert "listener service failed" in caplog.text
        assert app.events == ["startup", "shutdown"]
        assert can_bind(web.port)


class TestRunListeners:
    def test_returns_the_exit_code_and_restores_the_signal_handlers(self, monkeypatch: pytest.MonkeyPatch) -> None:
        seen: list[object] = []

        async def fake_serve(app: object, listeners: list[Listener], coordinator: SignalCoordinator) -> int:
            seen.append(signal.getsignal(signal.SIGTERM) == coordinator.handle_signal)
            return 5

        monkeypatch.setattr(multi_server, "serve_listeners", fake_serve)
        before = signal.getsignal(signal.SIGTERM)

        assert run_listeners(RecordingApp(), []) == 5
        # The coordinator handled signals while serving, and is gone afterwards.
        assert seen == [True]
        assert signal.getsignal(signal.SIGTERM) is before

    def test_a_keyboard_interrupt_after_stopping_exits_zero(self, monkeypatch: pytest.MonkeyPatch) -> None:
        async def interrupted(app: object, listeners: list[Listener], coordinator: SignalCoordinator) -> int:
            raise KeyboardInterrupt

        monkeypatch.setattr(multi_server, "serve_listeners", interrupted)

        assert run_listeners(RecordingApp(), []) == EXIT_OK
