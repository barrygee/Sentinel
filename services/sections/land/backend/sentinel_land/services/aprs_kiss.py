"""Land's second off-grid APRS source: a KISS TNC reached over TCP.

Off grid, Land can read APRS from a TNC on the network — Direwolf on another
machine (its KISS port is 8001 by default), a hardware TNC behind a serial-to-TCP
bridge, or a radio with a built-in TNC — as well as, or instead of, decoding the
SDR designated as its APRS receiver. The address is ``land.aprsKissServer``
(Settings › LAND › Off Grid KISS TNC).

KISS (https://en.wikipedia.org/wiki/KISS_(amateur_radio_protocol)) carries raw
AX.25 frames between ``FEND`` bytes. Each data frame is turned back into the
TNC2 text line APRS-IS and Direwolf print (``SRC>DEST,PATH:info``), so the same
parser (:mod:`sentinel_land.aprs_packet.parser`) and store
(:func:`sentinel_land.services.aprs_store.store_event`) handle it, and everything
downstream is identical whichever source heard a station.

Receive-only: nothing is ever written to the TNC, so Sentinel cannot transmit
through it.

A supervisor re-reads the settings every :data:`CHECK_INTERVAL_S` (and at once
when one changes, via :func:`AprsKissFeed.poke`), connects while Land is enabled,
off grid and has an address, and backs off politely when the TNC can't be reached.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import socket
from dataclasses import dataclass
from typing import Any, Literal

from backend.cache import now_ms
from backend.database import AsyncSessionLocal
from backend.platform.aprs_is_settings import InvalidAprsIsSetting, validated_aprs_kiss_server
from backend.platform.bus import bus
from backend.utils import domain_settings_map, effective_mode_of

from sentinel_land.aprs_packet.parser import parse_aprs_packet
from sentinel_land.services import aprs_store

logger = logging.getLogger(__name__)

KissStatus = Literal[
    "disabled",  # Land is off, online, or no TNC address is set
    "invalid-config",  # the stored address is not usable
    "connecting",
    "live",  # connected and listening
    "reconnecting",  # the last attempt failed; waiting to try again
]

# How often the supervisor re-reads the settings when nothing pokes it.
CHECK_INTERVAL_S = 15.0
# Longest wait for the TCP connection.
CONNECT_TIMEOUT_S = 10.0
# Waits between failed attempts, then the last one repeated.
BACKOFF_S = (5.0, 15.0, 30.0, 60.0)
# Bytes read from the socket at a time.
READ_CHUNK_BYTES = 4096
# Longest KISS frame kept. An AX.25 UI frame is well under this (256-byte info
# field plus ten addresses); anything longer is junk and is dropped.
MAX_FRAME_BYTES = 1024

# KISS framing (the special bytes and their escaped forms).
FEND = 0xC0
FESC = 0xDB
TFEND = 0xDC
TFESC = 0xDD
# The low nibble of a frame's first byte: 0 is a data frame (the high nibble is the TNC port).
KISS_DATA_FRAME = 0x00

# AX.25 framing.
AX25_ADDRESS_BYTES = 7
AX25_MAX_ADDRESSES = 10  # destination, source and at most eight digipeaters
AX25_UI_CONTROL = 0x03
AX25_NO_LAYER_3_PID = 0xF0

# The settings whose change moves the feed, per namespace.
_TRIGGER_KEYS = {"land": {"enabled", "sourceOverride", "aprsKissServer"}, "app": {"connectivityMode"}}


def kiss_unescape(frame: bytes) -> bytes:
    """Undo KISS byte stuffing: ``FESC TFEND`` → ``FEND``, ``FESC TFESC`` → ``FESC``."""
    out = bytearray()
    escaped = False
    for byte in frame:
        if escaped:
            out.append(FEND if byte == TFEND else FESC if byte == TFESC else byte)
            escaped = False
        elif byte == FESC:
            escaped = True
        else:
            out.append(byte)
    return bytes(out)


def _address(field: bytes) -> tuple[str, bool, bool]:
    """One AX.25 address field as ``(CALL-SSID, has_been_repeated, is_last)``."""
    callsign = bytes(byte >> 1 for byte in field[:6]).decode("ascii", errors="replace").strip()
    ssid_byte = field[6]
    ssid = (ssid_byte >> 1) & 0x0F
    name = f"{callsign}-{ssid}" if ssid else callsign
    return name, bool(ssid_byte & 0x80), bool(ssid_byte & 0x01)


def ax25_to_tnc2(frame: bytes) -> str | None:
    """An AX.25 UI frame as a TNC2 line (``SRC>DEST,PATH:info``), or None if it isn't APRS.

    The last digipeater that has repeated the frame is marked ``*``, as TNCs print it.
    """
    addresses: list[tuple[str, bool]] = []
    offset = 0
    while True:
        field = frame[offset : offset + AX25_ADDRESS_BYTES]
        if len(field) < AX25_ADDRESS_BYTES or len(addresses) >= AX25_MAX_ADDRESSES:
            return None
        name, repeated, is_last = _address(field)
        if not name:
            return None
        addresses.append((name, repeated))
        offset += AX25_ADDRESS_BYTES
        if is_last:
            break
    if len(addresses) < 2 or frame[offset : offset + 2] != bytes((AX25_UI_CONTROL, AX25_NO_LAYER_3_PID)):
        return None
    info = frame[offset + 2 :].decode("utf-8", errors="replace").replace("\r", " ").replace("\n", " ").strip()
    if not info:
        return None
    (destination, _), (source, _) = addresses[0], addresses[1]
    digipeaters = addresses[2:]
    last_repeated = max((index for index, (_, repeated) in enumerate(digipeaters) if repeated), default=-1)
    path = [f"{name}*" if index == last_repeated else name for index, (name, _) in enumerate(digipeaters)]
    return f"{source}>{','.join([destination, *path])}:{info}"


class KissFrameReader:
    """Splits a KISS byte stream into data-frame payloads (AX.25 frames)."""

    def __init__(self) -> None:
        self._buffer = bytearray()
        self._overflowed = False

    def feed(self, data: bytes) -> list[bytes]:
        """Add received bytes; return every complete data frame they finish."""
        frames: list[bytes] = []
        for byte in data:
            if byte != FEND:
                if len(self._buffer) < MAX_FRAME_BYTES:
                    self._buffer.append(byte)
                else:
                    self._overflowed = True
                continue
            raw, overflowed = bytes(self._buffer), self._overflowed
            self._buffer.clear()
            self._overflowed = False
            if not raw or overflowed:
                continue
            frame = kiss_unescape(raw)
            if frame and frame[0] & 0x0F == KISS_DATA_FRAME:
                frames.append(frame[1:])
        return frames


@dataclass(frozen=True)
class KissConfig:
    """What the feed should be doing, read from the settings."""

    status: KissStatus
    host: str = ""
    port: int = 0
    error: str | None = None

    @property
    def wanted(self) -> bool:
        """True when the feed should hold a connection open."""
        return self.status == "connecting"


def config_from_settings(settings_map: dict[str, object]) -> KissConfig:
    """Decide what the feed should do from Land's settings (:func:`backend.utils.domain_settings_map`)."""
    if not settings_map.get("land.enabled") or effective_mode_of("land", settings_map) != "offgrid":
        return KissConfig(status="disabled")
    try:
        server = validated_aprs_kiss_server(settings_map.get("land.aprsKissServer"))
    except InvalidAprsIsSetting as exc:
        return KissConfig(status="invalid-config", error=str(exc))
    if not server:
        return KissConfig(status="disabled")
    host, _, port = server.rpartition(":")
    return KissConfig(status="connecting", host=host, port=int(port))


class AprsKissFeed:
    """The one KISS TNC connection a Land process keeps, and its status."""

    def __init__(self, *, connect=asyncio.open_connection, store_event=aprs_store.store_event) -> None:
        self._connect = connect
        self._store_event = store_event
        self._poke = asyncio.Event()
        self._task: asyncio.Task[None] | None = None
        self._config = KissConfig(status="disabled")
        self.status: KissStatus = "disabled"
        self.error: str | None = None
        self.connected_at: int | None = None
        self.last_packet_at: int | None = None
        self.packets: int = 0
        self.reconnect_attempt: int = 0
        self.next_attempt_at: int | None = None

    # ── lifecycle ─────────────────────────────────────────────────────────────

    async def start(self) -> None:
        """Start the supervisor (idempotent)."""
        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._supervise(), name="land-aprs-kiss")

    async def stop(self) -> None:
        """Stop the supervisor and close the connection."""
        task, self._task = self._task, None
        if task is None:
            return
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task

    def wake(self) -> None:
        """Shutdown hook: cancel the supervisor so uvicorn's shutdown isn't held up."""
        if self._task is not None:
            self._task.cancel()

    def poke(self) -> None:
        """Re-read the settings now rather than at the next check."""
        self._poke.set()

    # ── supervisor ────────────────────────────────────────────────────────────

    async def read_config(self) -> KissConfig:
        """Read the settings the feed depends on (through core)."""
        async with AsyncSessionLocal() as db:
            return config_from_settings(await domain_settings_map("land", db))

    async def _supervise(self) -> None:
        while True:
            try:
                config = await self.read_config()
            except Exception:  # core unreachable: keep whatever we had and try again
                logger.warning("Land: could not read the KISS TNC settings; retrying", exc_info=True)
                await self._wait(CHECK_INTERVAL_S)
                continue
            self._config = config
            if not config.wanted:
                self._set_idle(config)
                await self._wait(CHECK_INTERVAL_S)
                continue
            await self._run_until_changed(config)

    def _set_idle(self, config: KissConfig) -> None:
        self.status = config.status
        self.error = config.error
        self.connected_at = None
        self.reconnect_attempt = 0
        self.next_attempt_at = None

    async def _wait(self, seconds: float) -> None:
        """Sleep up to ``seconds``, waking early when poked."""
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(self._poke.wait(), timeout=seconds)
        self._poke.clear()

    async def _run_until_changed(self, config: KissConfig) -> None:
        """Hold one connection for ``config`` until it fails or the settings move."""
        session = asyncio.create_task(self._session(config), name="land-aprs-kiss-session")
        try:
            while not session.done():
                waiter = asyncio.create_task(self._wait(CHECK_INTERVAL_S))
                await asyncio.wait({session, waiter}, return_when=asyncio.FIRST_COMPLETED)
                waiter.cancel()
                if session.done():
                    break
                try:
                    latest = await self.read_config()
                except Exception:
                    continue
                if latest != config:
                    logger.info("Land: KISS TNC settings changed; reconnecting")
                    return
        finally:
            if not session.done():
                session.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await session
        failure = session.exception() if not session.cancelled() else None
        await self._back_off(failure)

    async def _back_off(self, failure: BaseException | None) -> None:
        """Wait before the next attempt, longer each time it fails in a row."""
        self.reconnect_attempt += 1
        delay = BACKOFF_S[min(self.reconnect_attempt - 1, len(BACKOFF_S) - 1)]
        self.status = "reconnecting"
        self.error = _describe(failure)
        self.connected_at = None
        self.next_attempt_at = now_ms() + int(delay * 1000)
        logger.info("Land: KISS TNC connection ended (%s); retrying in %.0f s", self.error, delay)
        await self._wait(delay)
        self.next_attempt_at = None

    async def _session(self, config: KissConfig) -> None:
        """Connect and store packets until the connection ends (raises why). Never writes."""
        self.status = "connecting"
        self.error = None
        reader, writer = await asyncio.wait_for(self._connect(config.host, config.port), CONNECT_TIMEOUT_S)
        try:
            # A TNC is silent while nothing is heard, so there is no read
            # timeout; TCP keepalive notices a TNC host that has gone away.
            sock = writer.get_extra_info("socket")
            if sock is not None:
                with contextlib.suppress(OSError):
                    sock.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
            self.connected_at = now_ms()
            self.status = "live"
            frames = KissFrameReader()
            while True:
                data = await reader.read(READ_CHUNK_BYTES)
                if not data:
                    raise ConnectionError("the TNC closed the connection")
                self.reconnect_attempt = 0
                for frame in frames.feed(data):
                    await self._handle_frame(frame)
        finally:
            writer.close()
            with contextlib.suppress(Exception):
                await writer.wait_closed()

    async def _handle_frame(self, frame: bytes) -> None:
        """Store one AX.25 frame, if it is an APRS packet the parser understands."""
        line = ax25_to_tnc2(frame)
        if line is None:
            return
        event = parse_aprs_packet(line)
        if event is None:
            return
        self.packets += 1
        self.last_packet_at = now_ms()
        try:
            await self._store_event(event, self.last_packet_at)
        except Exception:
            logger.exception("Land: could not store a KISS TNC packet")

    # ── status ────────────────────────────────────────────────────────────────

    def snapshot(self) -> dict[str, Any]:
        """The feed's state for the Land snapshot."""
        config = self._config
        return {
            "status": self.status,
            "error": self.error,
            "server": f"{config.host}:{config.port}" if config.wanted else None,
            "connectedAt": self.connected_at,
            "lastPacketAt": self.last_packet_at,
            "packets": self.packets,
            "reconnectAttempt": self.reconnect_attempt,
            "nextAttemptAt": self.next_attempt_at,
        }


def _describe(failure: BaseException | None) -> str:
    """A short, operator-readable reason a connection ended."""
    if failure is None:
        return "connection closed"
    if isinstance(failure, TimeoutError):
        return "the TNC did not answer"
    if isinstance(failure, OSError) and failure.strerror:
        return failure.strerror
    return str(failure) or type(failure).__name__


feed = AprsKissFeed()


def _on_settings_changed(namespace: str):
    async def handler(payload: dict) -> None:
        if _TRIGGER_KEYS[namespace] & set(payload.get("keys", ())):
            feed.poke()

    return handler


# Registered at import time, like every other subscriber (tests skip lifespan).
bus.subscribe("settings.changed.land", _on_settings_changed("land"))
bus.subscribe("settings.changed.app", _on_settings_changed("app"))
