"""Land's online APRS source: a read-only APRS-IS feed around a chosen centre.

Online, Land's APRS traffic comes from the APRS-IS network rather than an SDR.
This module keeps one TCP connection to an APRS-IS server (``land.aprsIsServer``,
the core rotation by default) for as long as Land is enabled, online and knows
where its centre is: this machine's location as set in Settings
(``app.location``), or — as ``land.aprsRangeOrigin`` says — Land's APRS receiver
SDR (``land.aprsSdrRadioId``: its SDR host's position, or the position given to
a plain rtl_tcp radio) or a pinned SDR host, whose positions come from
sdr-manager-remote (the filter follows a receiver or host that moves). It
logs in read-only — passcode ``-1``, so Sentinel can never send anything — with
a range filter (``r/<lat>/<lon>/<km>``, ``land.aprsRangeKm``), so the server
only sends packets from around the centre. Each packet is parsed by the same code the SDR
decoder uses (:mod:`sentinel_land.aprs_packet.parser`) and stored by
:func:`sentinel_land.services.aprs_store.store_event`, so everything after this
point is identical whichever source is live.

The login name is the operator's callsign (``land.aprsCallsign``) when one is
set, else a generated read-only name. No passcode is ever asked for or sent.

A supervisor task re-reads the settings every :data:`CHECK_INTERVAL_S` (and at
once when one of them changes, via :func:`poke`), opens, keeps or closes the
connection to match, and backs off after a failure. The server sends a
``#`` comment line every 20 seconds or so, so a connection silent for
:data:`READ_TIMEOUT_S` is treated as dead and replaced.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import secrets
import string
from dataclasses import dataclass
from typing import Any, Literal

from backend.cache import now_ms
from backend.database import AsyncSessionLocal
from backend.platform.aprs_is_settings import (
    DEFAULT_APRS_IS_SERVER,
    DEFAULT_APRS_RANGE_KM,
    InvalidAprsIsSetting,
    validated_aprs_callsign,
    validated_aprs_is_server,
    validated_aprs_range_km,
    validated_aprs_range_origin,
)
from backend.platform.bus import bus
from backend.utils import domain_settings_map, effective_mode_of

from sentinel_land.aprs_packet.parser import parse_aprs_packet
from sentinel_land.services import aprs_store

logger = logging.getLogger(__name__)

FeedStatus = Literal[
    "disabled",  # Land is switched off
    "offgrid",  # Land is off grid: its APRS comes from the designated SDR, not APRS-IS
    "no-receiver",  # off grid, but neither an APRS SDR nor a KISS TNC is set
    "no-location",  # online, but the range origin has no known position
    "invalid-config",  # a stored APRS-IS setting is not usable
    "connecting",
    "live",  # connected and logged in
    "reconnecting",  # the last attempt failed; waiting to try again
]

# Answered by sdr-manager-remote: an SDR host's last known position.
HOST_LOCATION_SUBJECT = "sdr-manager.remote.host.location"

# How often the supervisor re-reads the settings when nothing pokes it.
CHECK_INTERVAL_S = 15.0
# Longest wait for the TCP connection and for the server's banner.
CONNECT_TIMEOUT_S = 15.0
# The server sends a keepalive comment about every 20 s; three missed is dead.
READ_TIMEOUT_S = 60.0
# Waits between failed attempts, then the last one repeated. Starts gently and
# stays polite: the APRS-IS servers are volunteer-run.
BACKOFF_S = (10.0, 30.0, 60.0, 120.0, 300.0)

# Sent as the software name in the login line.
SOFTWARE_NAME = "Sentinel"
SOFTWARE_VERSION = "1.0"

# The settings whose change moves the feed, per namespace.
_TRIGGER_KEYS = {
    "land": {
        "enabled",
        "sourceOverride",
        "aprsSdrRadioId",
        "aprsKissServer",
        "aprsIsServer",
        "aprsCallsign",
        "aprsRangeKm",
        "aprsRangeOrigin",
    },
    "app": {"connectivityMode", "location"},
}

# Longest packet line kept. TNC2 packets are well under this; anything longer
# is junk and is skipped rather than parsed.
MAX_LINE_BYTES = 1024


def generated_login() -> str:
    """A read-only APRS-IS login for an operator who hasn't given a callsign.

    "Q0" plus four random letters, e.g. Q0KBXR. It follows the international
    callsign format aprs-is.net says future servers may require
    (https://www.aprs-is.net/Connecting.aspx), yet can't be anyone's: the ITU
    keeps the Q prefix for Q-codes and has never allocated it to a country.
    Random per process, so two Sentinels on one server don't take each other's
    connection over.
    """
    return "Q0" + "".join(secrets.choice(string.ascii_uppercase) for _ in range(4))


@dataclass(frozen=True)
class FeedConfig:
    """What the feed should be doing, read from the settings."""

    status: FeedStatus  # "connecting" when a connection is wanted; otherwise why not
    mode: Literal["online", "offgrid"] = "online"
    error: str | None = None
    host: str = ""
    port: int = 0
    login: str = ""
    latitude: float = 0.0
    longitude: float = 0.0
    range_km: int = DEFAULT_APRS_RANGE_KM

    @property
    def wanted(self) -> bool:
        """True when a connection should be open."""
        return self.status == "connecting"

    @property
    def filter(self) -> str:
        """The APRS-IS server-side filter: everything within ``range_km`` of the centre."""
        return f"r/{self.latitude:.4f}/{self.longitude:.4f}/{self.range_km}"

    def login_line(self) -> bytes:
        """The read-only login (passcode -1) with the range filter."""
        return f"user {self.login} pass -1 vers {SOFTWARE_NAME} {SOFTWARE_VERSION} filter {self.filter}\r\n".encode(
            "ascii"
        )


def _location_of(raw: object) -> tuple[float, float] | None:
    """``app.location`` as (latitude, longitude), or None when unset or invalid."""
    if not isinstance(raw, dict):
        return None
    try:
        latitude = float(raw.get("latitude"))  # type: ignore[arg-type]
        longitude = float(raw.get("longitude"))  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        return None
    return latitude, longitude


def centre_of(settings_map: dict[str, object]) -> dict[str, object] | None:
    """The stored ``land.aprsRangeOrigin``, validated; None when it is unusable."""
    try:
        return validated_aprs_range_origin(settings_map.get("land.aprsRangeOrigin"))
    except InvalidAprsIsSetting:
        return None


def config_from_settings(
    settings_map: dict[str, object], location: object, default_login: str, *, centre_name: str = "this machine"
) -> FeedConfig:
    """Decide what the feed should do from Land's settings and the centre's position.

    ``settings_map`` is :func:`backend.utils.domain_settings_map` for ``land``;
    ``location`` is the resolved centre (``{"latitude", "longitude"}``: this
    machine's ``app.location``, or the chosen SDR host's position), and
    ``centre_name`` says which, for the message when it has none;
    ``default_login`` is used when no callsign is set.
    """
    mode = "offgrid" if effective_mode_of("land", settings_map) == "offgrid" else "online"
    if not settings_map.get("land.enabled"):
        return FeedConfig(status="disabled", mode=mode)
    if mode == "offgrid":
        receiver = settings_map.get("land.aprsSdrRadioId")
        has_radio = isinstance(receiver, int) and not isinstance(receiver, bool)
        # A KISS TNC is an off-grid source too (`aprs_kiss`), so either will do.
        has_tnc = isinstance(settings_map.get("land.aprsKissServer"), str) and bool(
            str(settings_map.get("land.aprsKissServer")).strip()
        )
        if not has_radio and not has_tnc:
            return FeedConfig(
                status="no-receiver",
                mode="offgrid",
                error="Choose an Off Grid APRS SDR or KISS TNC under Settings › LAND",
            )
        return FeedConfig(status="offgrid", mode="offgrid")
    if centre_of(settings_map) is None:
        return FeedConfig(status="invalid-config", error="The range origin setting is not usable; choose it again")
    place = _location_of(location)
    if place is None:
        if centre_name == "this machine":
            message = "Set this machine's location in Settings to use APRS-IS"
        else:
            message = f"{centre_name} has no known position yet"
        return FeedConfig(status="no-location", error=message)
    try:
        server = validated_aprs_is_server(settings_map.get("land.aprsIsServer")) or DEFAULT_APRS_IS_SERVER
        callsign = validated_aprs_callsign(settings_map.get("land.aprsCallsign"))
        raw_range = settings_map.get("land.aprsRangeKm")
        range_km = DEFAULT_APRS_RANGE_KM if raw_range in (None, "") else validated_aprs_range_km(raw_range)
    except InvalidAprsIsSetting as exc:
        return FeedConfig(status="invalid-config", error=str(exc))
    host, _, port = server.rpartition(":")
    return FeedConfig(
        status="connecting",
        host=host,
        port=int(port),
        login=callsign or default_login,
        latitude=place[0],
        longitude=place[1],
        range_km=range_km,
    )


class AprsIsFeed:
    """The one APRS-IS connection a Land process keeps, and its status."""

    def __init__(self, *, connect=asyncio.open_connection, store_event=aprs_store.store_event) -> None:
        self._connect = connect
        self._store_event = store_event
        self._default_login = generated_login()
        self._poke = asyncio.Event()
        self._task: asyncio.Task[None] | None = None
        self._config: FeedConfig = FeedConfig(status="disabled")
        self._last_source: str | None = None
        self.status: FeedStatus = "disabled"
        self.error: str | None = None
        self.server_name: str | None = None
        self.connected_at: int | None = None
        self.last_packet_at: int | None = None
        self.packets: int = 0
        self.reconnect_attempt: int = 0
        self.next_attempt_at: int | None = None

    # ── lifecycle ─────────────────────────────────────────────────────────────

    async def start(self) -> None:
        """Start the supervisor (idempotent)."""
        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._supervise(), name="land-aprs-is")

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

    async def read_config(self) -> FeedConfig:
        """Read the settings the feed depends on (through core, in its own container)."""
        from backend.platform.settings_client import read_setting

        async with AsyncSessionLocal() as db:
            settings_map = await domain_settings_map("land", db)
            centre = centre_of(settings_map)
            centre_name = "this machine"
            if centre is not None and centre["kind"] == "aprs-receiver":
                centre_name = "The APRS receiver SDR"
                radios = await read_setting(db, "sdr", "radios", default=[])
                location = await self._receiver_location(db, settings_map.get("land.aprsSdrRadioId"), radios)
            elif centre is not None and centre["kind"] == "sdr-manager":
                centre_name = "The chosen SDR host"
                location = await self._host_location(db, centre["sdrManagerHostId"])
            else:
                location = await read_setting(db, "app", "location", default=None)
        return config_from_settings(settings_map, location, self._default_login, centre_name=centre_name)

    @classmethod
    async def _receiver_location(cls, db, radio_id: object, radios: object) -> dict[str, float] | None:
        """Where Land's APRS receiver SDR is, or None when none is set or it has no position.

        A radio streaming from an SDR host stands where that host does; a plain
        rtl_tcp radio stands where the operator placed it, if they did.
        """
        if not isinstance(radio_id, int) or isinstance(radio_id, bool) or not isinstance(radios, list):
            return None
        radio = next((item for item in radios if isinstance(item, dict) and item.get("id") == radio_id), None)
        if radio is None:
            return None
        host_id = radio.get("sdr_manager_host_id")
        if host_id is not None:
            return await cls._host_location(db, host_id)
        latitude, longitude = radio.get("latitude"), radio.get("longitude")
        if latitude is None or longitude is None:
            return None
        return {"latitude": latitude, "longitude": longitude}

    @staticmethod
    async def _host_location(db, host_id: object) -> dict[str, float] | None:
        """An SDR host's position from sdr-manager-remote, or None when it has none.

        The same request Air uses for its receiver's position. A failed request
        reads as "no position" rather than raising, so a stopped sdr-manager-remote
        shows as a missing centre instead of stopping the supervisor.
        """
        try:
            reply = await bus.request(HOST_LOCATION_SUBJECT, {"db": db, "host_id": host_id}, timeout=None)
        except Exception:
            logger.warning("Land: could not ask for SDR host %s's position", host_id, exc_info=True)
            return None
        if not reply.get("found"):
            return None
        return {"latitude": reply["latitude"], "longitude": reply["longitude"]}

    async def _supervise(self) -> None:
        while True:
            try:
                config = await self.read_config()
            except Exception:  # core unreachable: keep whatever we had and try again
                logger.warning("Land: could not read the APRS-IS settings; retrying", exc_info=True)
                await self._wait(CHECK_INTERVAL_S)
                continue
            await self._follow_source(config)
            self._config = config
            if not config.wanted:
                self._set_idle(config)
                await self._wait(CHECK_INTERVAL_S)
                continue
            await self._run_until_changed(config)

    async def _follow_source(self, config: FeedConfig) -> None:
        """Clear the stored traffic when Land moves between APRS-IS and the SDR.

        Off grid and online are the two sources; a disabled Land, or one online
        that can't connect yet, doesn't name one, so it doesn't count as a move.
        """
        source = "sdr" if config.mode == "offgrid" and config.status != "disabled" else None
        if config.wanted:
            source = "aprs-is"
        if source is None:
            return
        if self._last_source is not None and source != self._last_source:
            removed = await aprs_store.clear_all()
            logger.info("Land: APRS source changed; cleared %d stored rows", removed)
        self._last_source = source

    def _set_idle(self, config: FeedConfig) -> None:
        self.status = config.status
        self.error = config.error
        self.server_name = None
        self.connected_at = None
        self.reconnect_attempt = 0
        self.next_attempt_at = None

    async def _wait(self, seconds: float) -> None:
        """Sleep up to ``seconds``, waking early when poked."""
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(self._poke.wait(), timeout=seconds)
        self._poke.clear()

    async def _run_until_changed(self, config: FeedConfig) -> None:
        """Hold one connection for ``config`` until it fails or the settings move."""
        session = asyncio.create_task(self._session(config), name="land-aprs-is-session")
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
                    logger.info("Land: APRS-IS settings changed; reconnecting")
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
        logger.info("Land: APRS-IS connection ended (%s); retrying in %.0f s", self.error, delay)
        await self._wait(delay)
        self.next_attempt_at = None

    async def _session(self, config: FeedConfig) -> None:
        """Connect, log in and store packets until the connection ends (raises why)."""
        self.status = "connecting"
        self.error = None
        reader, writer = await asyncio.wait_for(
            self._connect(config.host, config.port, limit=MAX_LINE_BYTES * 4), CONNECT_TIMEOUT_S
        )
        try:
            banner = await asyncio.wait_for(reader.readline(), CONNECT_TIMEOUT_S)
            if not banner:
                raise ConnectionError("the server closed the connection")
            writer.write(config.login_line())
            await writer.drain()
            self.connected_at = now_ms()
            self.status = "live"
            while True:
                line = await asyncio.wait_for(reader.readline(), READ_TIMEOUT_S)
                if not line:
                    raise ConnectionError("the server closed the connection")
                await self._handle_line(line)
                # A packet or keepalive means the connection works, so the next
                # failure starts the back-off from the beginning again.
                self.reconnect_attempt = 0
        finally:
            writer.close()
            with contextlib.suppress(Exception):
                await writer.wait_closed()

    async def _handle_line(self, raw: bytes) -> None:
        """Store one packet line; note what a server comment line says."""
        if len(raw) > MAX_LINE_BYTES:
            return
        line = raw.decode("utf-8", errors="replace").strip()
        if not line:
            return
        if line.startswith("#"):
            self._handle_comment(line)
            return
        event = parse_aprs_packet(line)
        if event is None:
            return
        self.packets += 1
        self.last_packet_at = now_ms()
        try:
            await self._store_event(event, self.last_packet_at)
        except Exception:
            logger.exception("Land: could not store an APRS-IS packet")

    def _handle_comment(self, line: str) -> None:
        """Pick the server's name out of its login reply (``# logresp CALL unverified, server T2XYZ``)."""
        if line.startswith("# logresp") and "server" in line:
            self.server_name = line.rsplit("server", 1)[1].strip(" ,") or None

    # ── status ────────────────────────────────────────────────────────────────

    def snapshot(self) -> dict[str, Any]:
        """The feed's state for the Land snapshot (the callsign, not a passcode — there is none)."""
        config = self._config
        return {
            "mode": config.mode,
            "source": "sdr" if config.mode == "offgrid" else "aprs-is",
            "status": self.status,
            "error": self.error,
            "server": f"{config.host}:{config.port}" if config.wanted else None,
            "serverName": self.server_name,
            "login": config.login if config.wanted else None,
            "rangeKm": config.range_km if config.wanted else None,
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
        return "the server stopped answering"
    if isinstance(failure, OSError) and failure.strerror:
        return failure.strerror
    return str(failure) or type(failure).__name__


feed = AprsIsFeed()


def _on_settings_changed(namespace: str):
    async def handler(payload: dict) -> None:
        if _TRIGGER_KEYS[namespace] & set(payload.get("keys", ())):
            feed.poke()

    return handler


# Registered at import time, like every other subscriber (tests skip lifespan).
bus.subscribe("settings.changed.land", _on_settings_changed("land"))
bus.subscribe("settings.changed.app", _on_settings_changed("app"))
