"""Server-Sent Events: one queue per open map, fed as packets are heard."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterator

logger = logging.getLogger(__name__)

# Each open map holds one stream; this only stops connections being opened without end.
MAX_STREAMS = 64
# Events waiting for one map before it counts as stalled: a minute or more of a busy mesh.
QUEUE_LIMIT = 512
KEEPALIVE_S = 15.0
RETRY_MS = 3_000


class TooManyStreamsError(RuntimeError):
    """Every stream slot is taken."""


class LiveBroadcaster:
    """The open streams. There is no replay: a map that reconnects reads the packets again."""

    def __init__(self) -> None:
        # One queue of frames per open stream; None in it ends the stream.
        self._queues: set[asyncio.Queue[str | None]] = set()
        self._closing = False

    @property
    def has_listeners(self) -> bool:
        """Whether any map is open, so there is a point in preparing an event."""
        return bool(self._queues)

    def open(self) -> AsyncIterator[str]:
        """A new stream's SSE frames, until it is ended or its reader goes away.

        Raises:
            TooManyStreamsError: when :data:`MAX_STREAMS` are open.
        """
        if len(self._queues) >= MAX_STREAMS:
            raise TooManyStreamsError
        return self._frames()

    async def _frames(self) -> AsyncIterator[str]:
        # Registered here rather than in open(): a reader that leaves before the first frame
        # never starts this generator, so nothing would give its place back.
        queue: asyncio.Queue[str | None] = asyncio.Queue(maxsize=QUEUE_LIMIT)
        self._queues.add(queue)
        try:
            yield f"retry: {RETRY_MS}\n\n"
            while not self._closing:
                try:
                    frame = await asyncio.wait_for(queue.get(), timeout=KEEPALIVE_S)
                except TimeoutError:
                    yield ": keep-alive\n\n"
                    continue
                if frame is None:
                    return
                yield frame
        finally:
            self._queues.discard(queue)

    def send(self, event_name: str, json_text: str) -> None:
        """Send one named event to every open map. ``json_text`` must be a single line."""
        frame = f"event: {event_name}\ndata: {json_text}\n\n"
        for queue in list(self._queues):
            try:
                queue.put_nowait(frame)
            except asyncio.QueueFull:
                # It stopped reading. Ending it is honest where skipping packets wouldn't be:
                # the browser reconnects and reads the packets it missed.
                logger.warning("MeshCore: ending a live stream that stopped reading")
                self._end(queue)

    def end_all(self) -> None:
        """End every stream, and any opened later, so a shutdown isn't held up by them."""
        self._closing = True
        for queue in list(self._queues):
            self._end(queue)

    def reopen(self) -> None:
        """Accept streams again after :meth:`end_all`."""
        self._closing = False

    def _end(self, queue: asyncio.Queue[str | None]) -> None:
        """End one stream now, dropping what it hasn't sent."""
        self._queues.discard(queue)
        while not queue.empty():
            queue.get_nowait()
        queue.put_nowait(None)
