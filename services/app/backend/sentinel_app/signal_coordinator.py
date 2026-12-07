"""One SIGTERM/SIGINT handler for every listener of the native main app (ADR 0009).

uvicorn's `Server` installs its own signal handler while it serves and
restores the previous one when it stops. With three servers in one process
each would overwrite the last, so only one would hear SIGTERM, and their
restores would run out of order. Worse, `backend/platform/lifecycle.py`
chains every module's `wake` hook in front of whatever handler was installed
when the lifespan started: that handler has to be one that stops *every*
server, or SDR WebSocket tasks and a running `pmtiles extract` keep the other
listeners waiting forever.

So the servers leave signals alone (`ListenerServer` in `multi_server.py`) and
this coordinator owns them. It is installed before the lifespan starts, which
makes it the handler the wake chain calls after waking the modules:

    SIGTERM -> every module's wake (lifecycle.py) -> SignalCoordinator.handle_signal
            -> every server's should_exit

It behaves as uvicorn's own handler does: a second SIGINT forces the exit
without waiting for open connections, and once everything has stopped the
captured signals are raised again with the original handlers back, so the
process ends the way the service manager expects (killed by SIGTERM).
"""

from __future__ import annotations

import signal
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from types import FrameType
from typing import Protocol

HANDLED_SIGNALS = (signal.SIGINT, signal.SIGTERM)


class StoppableServer(Protocol):
    """What the coordinator needs of a server: uvicorn's two exit flags."""

    should_exit: bool
    force_exit: bool


class SignalCoordinator:
    """Turns SIGTERM/SIGINT into a stop request for every server it watches."""

    def __init__(self) -> None:
        self.servers: list[StoppableServer] = []
        self.captured_signals: list[int] = []
        self.shutdown_requested = False
        self.force_exit = False

    def watch(self, server: StoppableServer) -> None:
        """Stop `server` with the rest; one added after a signal arrived is told to stop at once."""
        self.servers.append(server)
        self._tell(server)

    def request_shutdown(self, *, force: bool = False) -> None:
        """Ask every server to stop (`force`: without waiting for open connections and tasks)."""
        self.shutdown_requested = True
        self.force_exit = self.force_exit or force
        for server in self.servers:
            self._tell(server)

    def handle_signal(self, signal_number: int, frame: FrameType | None) -> None:
        """The handler installed for SIGTERM and SIGINT (and called last by the wake chain)."""
        self.captured_signals.append(signal_number)
        # As uvicorn: Ctrl+C twice means "stop now".
        self.request_shutdown(force=self.shutdown_requested and signal_number == signal.SIGINT)

    def _tell(self, server: StoppableServer) -> None:
        if self.shutdown_requested:
            server.should_exit = True
        if self.force_exit:
            server.force_exit = True

    @contextmanager
    def installed(self) -> Iterator[None]:
        """Handle the signals inside the block; afterwards restore the old handlers and re-raise
        what was caught.

        Outside the main thread (a test runner's worker, say) Python cannot
        install signal handlers, so the block runs without them.
        """
        if threading.current_thread() is not threading.main_thread():
            yield
            return
        original_handlers = {
            signal_number: signal.signal(signal_number, self.handle_signal) for signal_number in HANDLED_SIGNALS
        }
        try:
            yield
        finally:
            for signal_number, original_handler in original_handlers.items():
                signal.signal(signal_number, original_handler)
        # Last in, first out, as uvicorn does.
        for captured_signal in reversed(self.captured_signals):
            signal.raise_signal(captured_signal)
