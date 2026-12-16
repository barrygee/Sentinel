"""Network seam: pre-flight port availability.

An advisory, best-effort view of the OS network stack, kept behind a Protocol
so `port_allocator` can be tested without a real socket.
"""

from __future__ import annotations

from typing import Protocol, runtime_checkable


@runtime_checkable
class PortProber(Protocol):
    """Pre-flight check for whether a TCP port can currently be bound."""

    def is_bindable(self, host: str, port: int) -> bool:
        """Return whether `(host, port)` can currently be bound.

        A probe, not a lock (Sentry architecture §8): the port can still be taken
        between this call and the actual spawn, which callers must treat as
        a `port_in_use` spawn failure rather than assume this result holds.
        """
        ...
