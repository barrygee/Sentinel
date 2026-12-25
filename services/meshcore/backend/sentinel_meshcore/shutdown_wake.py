"""Lets the standalone app stop promptly while a map is open.

A web server asked to stop first waits for every open response, and a live
stream never finishes by itself. The app's own shutdown runs only after that
wait, so the streams have to be ended when the signal arrives.
"""

from __future__ import annotations

import signal
import threading
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from types import FrameType

_STOP_SIGNALS = (signal.SIGINT, signal.SIGTERM)


@contextmanager
def waking_on_shutdown(wake: Callable[[], None]) -> Iterator[None]:
    """Call ``wake`` when the process is told to stop, then whatever handled the signal before."""
    if threading.current_thread() is not threading.main_thread():
        # Signals belong to the main thread; a server run elsewhere is stopped some other way.
        yield
        return
    previous_handlers = {stop_signal: signal.getsignal(stop_signal) for stop_signal in _STOP_SIGNALS}

    def wake_then_stop(signal_number: int, frame: FrameType | None) -> None:
        wake()
        previous = previous_handlers[signal.Signals(signal_number)]
        if callable(previous):
            previous(signal_number, frame)

    for stop_signal in _STOP_SIGNALS:
        signal.signal(stop_signal, wake_then_stop)
    try:
        yield
    finally:
        for stop_signal, previous in previous_handlers.items():
            signal.signal(stop_signal, previous)
