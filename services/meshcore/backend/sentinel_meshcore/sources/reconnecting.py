"""Keeping one source connected: what every kind of source does around its own protocol."""

from __future__ import annotations

import abc
import asyncio
import contextlib
import logging
import socket
import ssl
import time
from collections.abc import Awaitable, Callable

from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.status import SourceKind, SourceState, SourceStatus
from sentinel_meshcore.store.mesh_store import RecordedPacket

logger = logging.getLogger(__name__)

Ingest = Callable[[PacketObservation], Awaitable[RecordedPacket | None]]

# Waits between failed attempts, then the last one repeated.
BACKOFF_S = (5.0, 15.0, 30.0, 60.0)
# A connection that lasted this long was a good one, so the next drop starts the waits again.
STABLE_CONNECTION_S = 60.0


def now_ms() -> int:
    """The time now, in Unix milliseconds."""
    return int(time.time() * 1000)


class ReconnectingSource(abc.ABC):
    """Runs :meth:`_listen` for as long as the source is wanted, waiting between attempts.

    A subclass connects and hands on packets in :meth:`_listen`, calling
    :meth:`_note_live` once it hears the mesh and :meth:`_hand_on` for each packet.
    """

    kind: SourceKind

    def __init__(self, source_id: str, label: str, ingest: Ingest) -> None:
        self.source_id = source_id
        self._label = label
        self._ingest = ingest
        self._task: asyncio.Task[None] | None = None
        self._state: SourceState = "connecting"
        self._error: str | None = None
        self._packets = 0
        self._last_packet_at_ms: int | None = None
        self._next_attempt_at_ms: int | None = None
        self._failed_attempts = 0
        self._connected_at: float | None = None  # time.monotonic()

    def start(self) -> None:
        """Start connecting, in the background."""
        self._task = asyncio.create_task(self._run(), name=f"meshcore-{self.source_id}")

    async def stop(self) -> None:
        """Disconnect."""
        task, self._task = self._task, None
        if task is None:
            return
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task

    def cancel(self) -> None:
        """Ask it to stop without waiting, for a shutdown already under way."""
        if self._task is not None:
            self._task.cancel()

    def status(self) -> SourceStatus:
        """How the connection is doing."""
        return SourceStatus(
            source_id=self.source_id,
            kind=self.kind,
            label=self._label,
            state=self._state,
            error=self._error,
            packets=self._packets,
            last_packet_at_ms=self._last_packet_at_ms,
            next_attempt_at_ms=self._next_attempt_at_ms,
        )

    @abc.abstractmethod
    async def _listen(self) -> None:
        """Connect and hand on packets until the connection ends (raises why)."""

    @abc.abstractmethod
    def _describe_failure(self, failure: Exception | None) -> str:
        """A short reason the operator can act on. Never includes a password or PIN."""

    def _note_live(self) -> None:
        self._state = "live"
        self._error = None
        self._connected_at = time.monotonic()
        logger.info("MeshCore: listening to %s", self.source_id)

    async def _hand_on(self, observation: PacketObservation) -> None:
        """Pass a packet on. One that can't be stored is lost, but the connection isn't."""
        try:
            recorded = await self._ingest(observation)
        except Exception:
            logger.exception("MeshCore: could not store a packet from %s", self.source_id)
            return
        if recorded is not None:
            self._packets += 1
            self._last_packet_at_ms = observation.received_at_ms

    async def _run(self) -> None:
        while True:
            self._state = "connecting"
            self._next_attempt_at_ms = None
            self._connected_at = None
            try:
                await self._listen()
                failure: Exception | None = None
            except Exception as exc:
                failure = exc
            await self._back_off(failure)

    async def _back_off(self, failure: Exception | None) -> None:
        """Wait before the next attempt, longer each time it fails in a row."""
        if self._connected_at is not None and time.monotonic() - self._connected_at >= STABLE_CONNECTION_S:
            self._failed_attempts = 0
        delay = BACKOFF_S[min(self._failed_attempts, len(BACKOFF_S) - 1)]
        self._failed_attempts += 1
        self._state = "reconnecting"
        self._error = self._describe_failure(failure)
        self._next_attempt_at_ms = now_ms() + int(delay * 1000)
        logger.info("MeshCore: %s: %s; retrying in %.0f s", self.source_id, self._error, delay)
        await asyncio.sleep(delay)


def describe_connection_failure(failure: BaseException, peer: str) -> str:
    """Why ``peer`` ("the broker") couldn't be reached, from the error or whatever it wraps."""
    cause: BaseException | None = failure
    while cause is not None:
        if isinstance(cause, ssl.SSLCertVerificationError):
            return f"{peer}'s certificate is not trusted ({cause.verify_message})"
        if isinstance(cause, socket.gaierror):
            return "the host name was not found"
        if isinstance(cause, TimeoutError):
            return f"{peer} did not answer"
        if isinstance(cause, OSError) and cause.strerror:
            return cause.strerror
        cause = cause.__cause__ or cause.__context__
    return str(failure) or type(failure).__name__
