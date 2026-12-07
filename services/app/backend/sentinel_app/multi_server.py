"""Serving one ASGI app on several listeners in one process, with one lifespan (ADR 0009).

uvicorn 0.41 takes one TLS configuration per `Server`, so the native main app
runs one `Server` per listener (`listeners.py`), all on one event loop and all
wrapping the same app in a `FrontDoor` for their role. What uvicorn would do
once per server is done once here instead:

- **The lifespan runs once.** Every module's prepare and start happen before
  any listener accepts a request, and every module's stop after the last
  listener has closed. Each server gets a stand-in lifespan that only shares
  the real one's state.
- **Signals are handled once**, by `SignalCoordinator`, installed before the
  lifespan starts so `lifecycle.py`'s wake chain calls it after waking the
  modules (see `signal_coordinator.py`).
- **One reverse proxy** (`backend/core/registry_proxy.py`) sits under every
  listener's front door, so they share one connection pool to the services in
  other processes (sdr-manager-local); it is closed after the last listener.
- **Sockets are bound up front**, before the lifespan, so a port that is
  taken stops the app before any migration runs, with a plain message rather
  than uvicorn's `sys.exit` from inside a task.

HTTPS is optional: a certificate uvicorn cannot load, or a port 8444 that is
taken, is logged and the app carries on without that listener.

Import this module only after `sentinel_app.launcher.prepare_process`: it
imports `backend`.
"""

from __future__ import annotations

import asyncio
import logging
import socket
from collections.abc import Sequence
from contextlib import AbstractContextManager, nullcontext
from dataclasses import dataclass
from typing import Any

import uvicorn
from backend.core.front_door import FrontDoor
from backend.core.registry_proxy import RegistryProxy
from starlette.types import ASGIApp
from uvicorn.lifespan.on import LifespanOn

from sentinel_app.listeners import Listener
from sentinel_app.signal_coordinator import SignalCoordinator

logger = logging.getLogger(__name__)

EXIT_OK = 0
EXIT_LISTENER_FAILED = 1
# uvicorn's own exit code when the application's startup fails.
EXIT_STARTUP_FAILED = 3


class ListenerServer(uvicorn.Server):
    """A uvicorn server that leaves SIGTERM and SIGINT to the process's `SignalCoordinator`."""

    def capture_signals(self) -> AbstractContextManager[None]:  # type: ignore[override]
        return nullcontext()


class SharedLifespanState:
    """Stands in for uvicorn's lifespan on each listener: starts and stops nothing (the coordinator
    runs the real lifespan once) and hands requests the real lifespan's state."""

    def __init__(self, state: dict[str, Any]) -> None:
        self.state = state
        self.should_exit = False

    async def startup(self) -> None:
        return None

    async def shutdown(self) -> None:
        return None


@dataclass
class ReadyListener:
    """A listener whose uvicorn configuration has loaded and whose socket is bound."""

    listener: Listener
    config: uvicorn.Config
    bound_socket: socket.socket


def listener_config(app: ASGIApp, listener: Listener) -> uvicorn.Config:
    """The uvicorn configuration for one listener, loaded (which reads its TLS files).

    `proxy_headers=False`: nothing sits in front of the app, so no client may
    say where a request came from (the guard decides from the socket's address).
    `log_config=None` keeps the logging the app already set up.
    """
    tls_options: dict[str, Any] = {}
    if listener.tls is not None:
        tls_options = {
            "ssl_certfile": str(listener.tls.certificate_file),
            "ssl_keyfile": str(listener.tls.private_key_file),
        }
    config = uvicorn.Config(
        FrontDoor(app, listener.role),
        host=listener.host,
        port=listener.port,
        interface="asgi3",
        lifespan="off",
        proxy_headers=False,
        log_config=None,
        **tls_options,
    )
    config.load()
    return config


def bind_listener_socket(host: str, port: int) -> socket.socket:
    """A listening TCP socket on `host:port` (SO_REUSEADDR, so a restart never waits on TIME_WAIT)."""
    family = socket.AF_INET6 if ":" in host else socket.AF_INET
    return socket.create_server((host, port), family=family)


def _skip_or_fail(listener: Listener, what_failed: str, error: Exception) -> bool:
    """Log a listener that cannot start; True when the app must stop because of it."""
    if listener.required:
        logger.error("cannot serve %s on %s: %s %s", listener.name, listener.url, what_failed, error)
        return True
    logger.warning("%s is off: %s %s; carrying on without it", listener.url, what_failed, error)
    return False


def prepare_listeners(app: ASGIApp, listeners: Sequence[Listener]) -> list[ReadyListener] | None:
    """Load each listener's configuration and bind its socket; None when a required one fails
    (any socket already bound is closed)."""
    ready: list[ReadyListener] = []
    for listener in listeners:
        try:
            config = listener_config(app, listener)
        except (OSError, ValueError) as error:
            # ssl.SSLError is an OSError: a missing, unreadable or mismatched certificate or key.
            if _skip_or_fail(listener, "its TLS certificate did not load:", error):
                break
            continue
        try:
            bound_socket = bind_listener_socket(listener.host, listener.port)
        except OSError as error:
            if _skip_or_fail(listener, "its address could not be bound:", error):
                break
            continue
        ready.append(ReadyListener(listener, config, bound_socket))
    else:
        return ready
    for ready_listener in ready:
        ready_listener.bound_socket.close()
    return None


async def _serve_until_stopped(
    ready: Sequence[ReadyListener], lifespan_state: dict[str, Any], coordinator: SignalCoordinator
) -> None:
    """Run every listener's server until a signal (or one server ending on its own) stops them all."""

    def shared_lifespan(_config: uvicorn.Config) -> SharedLifespanState:
        return SharedLifespanState(lifespan_state)

    servers: list[ListenerServer] = []
    for ready_listener in ready:
        # uvicorn builds each server's lifespan from this when it starts serving.
        ready_listener.config.lifespan_class = shared_lifespan
        server = ListenerServer(ready_listener.config)
        coordinator.watch(server)
        servers.append(server)
        logger.info("serving %s on %s", ready_listener.listener.role.value, ready_listener.listener.url)

    tasks = [
        asyncio.create_task(server.serve(sockets=[ready_listener.bound_socket]), name=ready_listener.listener.name)
        for server, ready_listener in zip(servers, ready, strict=True)
    ]
    await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    # One server ending on its own (an error in uvicorn) takes the others down
    # with it, so the service manager restarts the whole app.
    coordinator.request_shutdown()
    for task, outcome in zip(tasks, await asyncio.gather(*tasks, return_exceptions=True), strict=True):
        if isinstance(outcome, BaseException):
            logger.error("listener %s failed", task.get_name(), exc_info=outcome)


async def serve_listeners(app: ASGIApp, listeners: Sequence[Listener], coordinator: SignalCoordinator) -> int:
    """Bind the listeners, run the lifespan once around all of them, and return the exit code.

    The coordinator must already be installed (`SignalCoordinator.installed`),
    so the wake chain the lifespan installs runs in front of it.
    """
    # The lifespan below runs on the app itself; requests reach it through the
    # proxy, which forwards only the prefixes of out-of-process services.
    registry_proxy = RegistryProxy(app)
    try:
        return await _serve_through(app, registry_proxy, listeners, coordinator)
    finally:
        await registry_proxy.aclose()


async def _serve_through(
    app: ASGIApp, routed_app: ASGIApp, listeners: Sequence[Listener], coordinator: SignalCoordinator
) -> int:
    ready = prepare_listeners(routed_app, listeners)
    if ready is None:
        return EXIT_LISTENER_FAILED

    lifespan_config = uvicorn.Config(app, interface="asgi3", lifespan="on", log_config=None)
    lifespan_config.load()
    lifespan = LifespanOn(lifespan_config)
    await lifespan.startup()
    if lifespan.should_exit:
        for ready_listener in ready:
            ready_listener.bound_socket.close()
        return EXIT_STARTUP_FAILED

    if coordinator.shutdown_requested:
        # Signalled while starting: stop without accepting a request.
        for ready_listener in ready:
            ready_listener.bound_socket.close()
    else:
        await _serve_until_stopped(ready, lifespan.state, coordinator)

    # As uvicorn: a forced exit (Ctrl+C twice) does not wait for the modules to stop.
    if not coordinator.force_exit:
        await lifespan.shutdown()
    return EXIT_OK


def run_listeners(app: ASGIApp, listeners: Sequence[Listener]) -> int:
    """Serve `app` on `listeners` in the foreground until SIGTERM or SIGINT; return the exit code.

    The event loop is the one uvicorn would pick (uvloop when installed).
    After a clean stop the coordinator raises the caught signal again, so a
    SIGTERM ends the process killed by SIGTERM, as uvicorn.run's would.
    """
    coordinator = SignalCoordinator()
    loop_factory = uvicorn.Config(app).get_loop_factory()
    try:
        with coordinator.installed():
            return asyncio.run(serve_listeners(app, listeners, coordinator), loop_factory=loop_factory)
    except KeyboardInterrupt:
        # The re-raised SIGINT; the app has already stopped.
        return EXIT_OK
