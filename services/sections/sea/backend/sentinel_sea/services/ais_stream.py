"""Open Waters reader — the Sea domain's online vessel feed.

Open Waters (https://openwaters.io/api/ais/) pushes AIS events over its native
``/v1/stream`` WebSocket. A token is optional: without one the stream is
anonymous, and a personal or paid token raises the limits. Each token (or
address, anonymously) may hold **two streams**; Sentinel uses one, kept as a
single long-lived socket per backend process, and fans the result out through
:mod:`sentinel_sea.services.ais_store` to the Sea router's snapshot endpoints.

The conversation on one socket:

* the server's first frame is a ``welcome`` naming the tier (``role``) and its
  ``limits`` (``area`` in square degrees, ``mmsis``, …; a missing limit means
  unlimited). The reader waits briefly for it so the default coverage box can be
  sized to the tier before subscribing;
* the reader sends one ``subscribe`` with its bounding boxes. With no coverage
  area set it is a square round ``app.location``, √(area cap) degrees a side;
* ``event`` frames carry one AIS message each. Only the five wanted message
  types are kept (``/v1`` has no server-side type filter); each is mapped onto
  the AISStream-shaped envelope :meth:`AisVesselStore.ingest_envelope` takes, so
  there stays one ingest path for both online and off-grid vessels;
* ``error`` frames leave the socket open. An area or MMSI cap refusal there is
  the ``over-limit`` state: the socket is held, not recycled, until the
  subscription changes.

The connection is driven by a watchdog rather than a naive reconnect loop:

* silence is *reported* quickly (``sea_ais_silence_report_ms``, 2 min) so a dead
  feed reads as dead on the map, but the socket is only *recycled* after
  ``sea_ais_recycle_ratio`` × that, because Open Waters allows only 10–20
  connects a minute per address (the welcome's ``connects_per_min``: 10
  anonymously) and a reconnect storm is how a feed gets locked out;
* transport failures walk a back-off ladder (``sea_ais_backoff_ms``) and then
  settle on a slow ``sea_ais_down_retry_ms`` cadence;
* a rejected token (close code 1008; Open Waters never falls back to anonymous)
  is a terminal state probed once an hour — retrying cannot fix a bad
  credential — and is cleared the moment the configured token changes.

The reader also consults the Sea settings (domain enabled, effective source,
bounding boxes, token) and ``app.location`` on every tick, so a change made in
Settings takes effect within one tick without a restart.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import math
from collections.abc import Awaitable, Callable
from importlib import metadata as package_metadata
from typing import Any
from urllib.parse import urlsplit

import websockets
from backend.cache import now_ms
from backend.config import settings
from backend.database import AsyncSessionLocal
from backend.platform.settings_client import read_secret, read_setting
from backend.utils import domain_settings_map, domain_urls_of, effective_mode_of
from websockets.exceptions import ConnectionClosed, InvalidStatus

from sentinel_sea.services.ais_store import AisVesselStore, store

logger = logging.getLogger(__name__)

# Message types worth keeping: the three position-report kinds plus the two
# static-data kinds that carry names, types and destinations. /v1 sends every
# type, so the rest are dropped on arrival.
DEFAULT_MESSAGE_TYPES: tuple[str, ...] = (
    "PositionReport",
    "StandardClassBPositionReport",
    "ExtendedClassBPositionReport",
    "ShipStaticData",
    "StaticDataReport",
)
_WANTED_MESSAGE_TYPES = frozenset(DEFAULT_MESSAGE_TYPES)

# The anonymous tier's area cap, used to size the default box until a welcome
# frame says otherwise (10°×10°).
ANONYMOUS_AREA_LIMIT_SQ_DEG = 100.0

# Who Sentinel is, as Open Waters requires of every client (library defaults are
# refused): app name, version and a URL to reach the project.
PROJECT_URL = "https://github.com/barrygee/Sentinel"

# Upstream error text is stored and served to the browser, so it is cut down to
# this many characters first.
MAX_UPSTREAM_ERROR_LENGTH = 200

# Substrings Open Waters uses in error frames and close reasons, by meaning.
# Checked in this order: a slow client and "rate limit" are not coverage caps,
# and an over-cap message may well mention the token's tier.
_SLOW_ERROR_MARKERS = ("too slow",)
_RATE_ERROR_MARKERS = ("too many", "rate", "concurrent", "connection limit")
_OVER_LIMIT_ERROR_MARKERS = ("area", "bbox", "bounding", "mmsi", "exceed", "too large", "limit", "world")
_AUTH_ERROR_MARKERS = ("token", "unauthorized", "unauthorised", "forbidden", "revoked", "expired", "invalid key")

# WebSocket close code Open Waters uses for policy refusals: a bad token, too
# many streams, or a client too slow to keep up.
_POLICY_VIOLATION_CLOSE_CODE = 1008

FeedStatus = str  # 'disabled' | 'no-source' | 'no-coverage-area' | 'connecting' | 'live' | 'stale'
#                 | 'reconnecting' | 'down' | 'auth-failed' | 'over-limit' | 'unsupported-source'


def is_key_destination(url: str) -> bool:
    """True when ``url`` may be dialled, and so receive the AIS token and coverage area.

    Only ``wss://`` on the host (and port) of ``AIS_WS_URL`` — an environment
    setting, not one the settings API can change — qualifies, so pointing
    ``sea.onlineUrl`` at another server can't harvest the token.
    """
    try:
        target = urlsplit(url)
        trusted = urlsplit(settings.ais_ws_url)
        return (
            target.scheme == "wss"
            and target.hostname is not None
            and target.hostname == trusted.hostname
            and (target.port or 443) == (trusted.port or 443)
            and not target.username
            and not target.password
        )
    except ValueError:
        return False


def validate_bounding_boxes(value: object) -> list[list[list[float]]] | None:
    """Return a cleaned ``[[[south, west], [north, east]], …]`` list, or None if invalid.

    The value comes from a user setting (Settings › SEA "Coverage area"), so it
    is validated here rather than trusted: each box must be two lat/lon pairs
    inside ±90/±180, and the list is capped at ``sea_ais_max_bounding_boxes``.
    ``west > east`` is allowed: it is a box across the antimeridian, split in two
    by :func:`openwaters_bboxes` on send.
    """
    if not isinstance(value, list) or not value or len(value) > settings.sea_ais_max_bounding_boxes:
        return None
    cleaned: list[list[list[float]]] = []
    for box in value:
        if not isinstance(box, list) or len(box) != 2:
            return None
        corners: list[list[float]] = []
        for corner in box:
            if not isinstance(corner, list) or len(corner) != 2:
                return None
            try:
                latitude, longitude = float(corner[0]), float(corner[1])
            except (TypeError, ValueError):
                return None
            if not (math.isfinite(latitude) and math.isfinite(longitude)):
                return None
            if abs(latitude) > 90 or abs(longitude) > 180:
                return None
            corners.append([latitude, longitude])
        if corners[0][0] > corners[1][0]:
            return None  # south must not exceed north
        cleaned.append(corners)
    return cleaned


def openwaters_bboxes(boxes: list[list[list[float]]]) -> list[list[float]]:
    """Convert stored ``[[[south, west], [north, east]], …]`` boxes to ``/v1``'s ``[minLat, minLon, maxLat, maxLon]``.

    A box with ``west > east`` crosses the antimeridian. Open Waters doesn't
    document such boxes, so it is sent as two: west → 180 and -180 → east.
    """
    converted: list[list[float]] = []
    for (south, west), (north, east) in boxes:
        if west > east:
            converted.append([south, west, north, 180.0])
            converted.append([south, -180.0, north, east])
        else:
            converted.append([south, west, north, east])
    return converted


def location_of(raw: object) -> tuple[float, float] | None:
    """``app.location`` as (latitude, longitude), or None when unset or invalid."""
    if not isinstance(raw, dict):
        return None
    try:
        latitude = float(raw.get("latitude"))  # type: ignore[arg-type]
        longitude = float(raw.get("longitude"))  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None
    if not (math.isfinite(latitude) and math.isfinite(longitude)):
        return None
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        return None
    return latitude, longitude


def default_box_side_deg(area_limit: float | None) -> float:
    """The side of the default square box for a tier's area cap (square degrees).

    √(cap): 10° for the anonymous tier's 100 sq°, 20° for a personal token's
    400. No cap (``None``) still gets a local box, ``sea_ais_default_box_max_deg``
    wide, as does any cap larger than that.
    """
    if area_limit is None or area_limit <= 0:
        return settings.sea_ais_default_box_max_deg
    return min(math.sqrt(area_limit), settings.sea_ais_default_box_max_deg)


def box_round(latitude: float, longitude: float, side_deg: float) -> list[list[float]]:
    """A ``/v1`` bbox list for a square of ``side_deg`` centred on a point.

    Latitude is clipped to ±90. Longitude past ±180 wraps, and the box is split
    in two at the antimeridian, so a location near it keeps its full coverage.
    """
    half = side_deg / 2
    south, north = max(-90.0, latitude - half), min(90.0, latitude + half)
    west, east = longitude - half, longitude + half
    if west < -180:
        return [[south, west + 360, north, 180.0], [south, -180.0, north, east]]
    if east > 180:
        return [[south, west, north, 180.0], [south, -180.0, north, east - 360]]
    return [[south, west, north, east]]


def openwaters_event_to_envelope(event: dict[str, Any]) -> dict[str, Any] | None:
    """Map one ``/v1`` ``event`` frame onto the AISStream-shaped envelope the store ingests.

    Returns None for an event without a usable message type, MMSI or message.
    ``source`` rides along in ``MetaData`` so the store can keep it with the
    vessel record, as the upstream licences require.
    """
    message_type = event.get("msg_type")
    message = event.get("message")
    if not isinstance(message_type, str) or not message_type or not isinstance(message, dict):
        return None
    mmsi = event.get("mmsi", message.get("UserID"))
    if isinstance(mmsi, bool) or not isinstance(mmsi, int | str) or not str(mmsi).isdigit():
        return None
    metadata: dict[str, Any] = {"MMSI": int(mmsi)}
    if event.get("lat") is not None and event.get("lon") is not None:
        metadata["latitude"] = event["lat"]
        metadata["longitude"] = event["lon"]
    if isinstance(event.get("time"), str):
        metadata["time_utc"] = event["time"]
    if isinstance(event.get("source"), str) and event["source"]:
        metadata["source"] = event["source"]
    return {"MessageType": message_type, "Message": {message_type: message}, "MetaData": metadata}


def sanitise_upstream_text(text: object) -> str:
    """Upstream error text made safe to store and serve: no control characters, at most 200 characters."""
    # Each control character becomes a space, so words either side stay apart.
    cleaned = "".join(character if character.isprintable() else " " for character in str(text))
    cleaned = " ".join(cleaned.split())
    if len(cleaned) > MAX_UPSTREAM_ERROR_LENGTH:
        cleaned = cleaned[: MAX_UPSTREAM_ERROR_LENGTH - 1] + "…"
    return cleaned


def classify_error_text(text: str) -> str:
    """Bucket an Open Waters error or close reason.

    Returns ``'slow'`` (the client fell behind), ``'rate'`` (too many streams or
    connects), ``'over-limit'`` (the subscription is over the tier's area or
    MMSI cap), ``'auth'`` (the token) or ``'unknown'``.
    """
    lowered = text.lower()
    for kind, markers in (
        ("slow", _SLOW_ERROR_MARKERS),
        ("rate", _RATE_ERROR_MARKERS),
        ("over-limit", _OVER_LIMIT_ERROR_MARKERS),
        ("auth", _AUTH_ERROR_MARKERS),
    ):
        if any(marker in lowered for marker in markers):
            return kind
    return "unknown"


def key_fingerprint(api_key: str) -> str | None:
    """A truncated digest of the key — enough to notice a change, never the key itself."""
    if not api_key:
        return None
    return hashlib.sha256(api_key.encode("utf-8")).hexdigest()[:12]


def user_agent() -> str:
    """The ``User-Agent`` Open Waters requires: ``Sentinel/<version> (+<project URL>)``."""
    try:
        version = package_metadata.version("sentinel-sea")
    except package_metadata.PackageNotFoundError:
        version = "0.0.0"
    return f"Sentinel/{version} (+{PROJECT_URL})"


class AisStreamReader:
    """One Open Waters connection plus its watchdog, feeding an :class:`AisVesselStore`.

    ``connect`` and ``clock`` are injectable so the watchdog ladder can be
    tested end-to-end with a fake socket and a fake clock. ``connect`` is called
    with the URL and the token (empty when anonymous).
    """

    def __init__(
        self,
        vessel_store: AisVesselStore | None = None,
        *,
        connect: Callable[[str, str], Awaitable[Any]] | None = None,
        clock: Callable[[], int] | None = None,
    ) -> None:
        self.store = vessel_store if vessel_store is not None else store
        self._connect = connect or self._default_connect
        self._now = clock or now_ms
        self._socket_task: asyncio.Task[None] | None = None
        self._tick_task: asyncio.Task[None] | None = None
        self._socket: Any = None
        self._generation = 0
        self.status: FeedStatus = "disabled"
        self.error: str | None = None
        self.last_message_at: int | None = None
        self.connected_at: int | None = None
        self.reconnect_attempt = 0
        self.next_attempt_at: int | None = None
        self.auth_failed_fingerprint: str | None = None
        # The subscription fingerprint Open Waters refused as over the tier's
        # caps; cleared by any change to the subscription (or the token).
        self.over_limit_fingerprint: str | None = None
        self._subscription_fingerprint: str | None = None
        self._last_persist_at: int = 0
        self.source_label = "Open Waters"
        # From the welcome frame. Kept across reconnects so the next default
        # box is sized to the tier at once; reset when the token changes.
        self.role: str | None = None
        self.limits: dict[str, Any] = {}
        self._limits_fingerprint: str | None = None
        self.welcomed = False
        self.anonymous = True

    # ── lifecycle ─────────────────────────────────────────────────────────────

    async def start(self) -> None:
        """Warm the store from SQLite and start the watchdog tick."""
        try:
            loaded = await self.store.load_snapshot(self._now())
            if loaded:
                logger.info("Sea: restored %d vessels from the last snapshot", loaded)
        except Exception:
            logger.exception("Sea: could not restore the vessel snapshot")
        if self._tick_task is None:
            self._tick_task = asyncio.create_task(self._tick_loop())

    async def stop(self) -> None:
        """Tear down the socket and the tick, and persist the final picture."""
        if self._tick_task is not None:
            self._tick_task.cancel()
            try:
                await self._tick_task
            except asyncio.CancelledError:
                pass
            self._tick_task = None
        await self._close_socket()
        try:
            await self.store.persist_snapshot(force=True)
        except Exception:
            logger.exception("Sea: could not persist the vessel snapshot on shutdown")

    def wake(self) -> None:
        """Signal-handler hook: abandon the socket so shutdown never waits on it."""
        if self._socket_task is not None:
            self._socket_task.cancel()

    async def _tick_loop(self) -> None:
        while True:
            try:
                await self.ensure()
            except Exception:
                logger.exception("Sea: AIS watchdog tick failed")
            await asyncio.sleep(settings.sea_ais_tick_ms / 1000)

    # ── the watchdog ──────────────────────────────────────────────────────────

    async def ensure(self) -> FeedStatus:
        """Drive the connection one step from the current settings and feed state.

        Called by the tick and by the Sea router on every snapshot request, so
        recovery never depends on browser traffic but also happens promptly
        when someone is actually looking.
        """
        config = await self._read_config()
        current = self._now()
        # Runs every tick, so a source switch empties the store promptly even
        # when no browser is polling.
        await self.store.switch_source(config["source_mode"])
        # Expiry sweep lives here, once a tick, rather than per message.
        self.store.prune(current)
        self.anonymous = not config["api_key"]

        if not config["enabled"] or config["mode"] == "no-source":
            await self._close_socket()
            self.status = "disabled" if not config["enabled"] else "no-source"
            self.error = None
            return self.status
        if config["mode"] == "unsupported-source":
            await self._close_socket()
            self.status = "unsupported-source"
            self.error = f"Off-grid source {config['url']!r} is not a supported AIS feed (use wss://)"
            return self.status
        if config["mode"] == "untrusted-destination":
            await self._close_socket()
            self.status = "unsupported-source"
            self.error = (
                f"Refusing to connect to {config['url']!r} — "
                f"only {settings.ais_ws_url!r}'s host over wss:// is allowed (AIS_WS_URL)"
            )
            return self.status
        if config["bounding_boxes"] is None and config["location"] is None:
            await self._close_socket()
            self.status = "no-coverage-area"
            self.error = "No coverage area — set this machine's location or a coverage area in Settings"
            return self.status

        fingerprint = key_fingerprint(config["api_key"])
        if self._limits_fingerprint != fingerprint:
            # Another token is another tier: forget the old one's limits.
            self._limits_fingerprint = fingerprint
            self.welcomed = False
            self.role = None
            self.limits = {}
        if self.auth_failed_fingerprint and self.auth_failed_fingerprint != fingerprint:
            # A different key clears the terminal state so it gets a fresh try.
            self.auth_failed_fingerprint = None
            self.reconnect_attempt = 0
            self.next_attempt_at = None

        subscription_fingerprint = hashlib.sha256(
            json.dumps(
                {
                    "boxes": config["bounding_boxes"],
                    "location": config["location"],
                    "url": config["url"],
                    "key": fingerprint,
                },
                sort_keys=True,
            ).encode("utf-8")
        ).hexdigest()
        if self.over_limit_fingerprint and self.over_limit_fingerprint != subscription_fingerprint:
            # A changed subscription (or token) clears the refusal so it gets a fresh try.
            self.over_limit_fingerprint = None
            self.reconnect_attempt = 0
            self.next_attempt_at = None

        if self._socket_task is not None and not self._socket_task.done():
            if self._subscription_fingerprint != subscription_fingerprint:
                logger.info("Sea: AIS subscription changed — recycling the socket")
                await self._close_socket()
            else:
                if self.status != "over-limit":
                    # A refused subscription is silent by design; holding the
                    # socket open is the point, so it is never recycled for it.
                    self._evaluate_silence(current)
                await self._maybe_persist(current)
                return self.status

        if self.auth_failed_fingerprint is not None and self.auth_failed_fingerprint == fingerprint:
            self.status = "auth-failed"
            if self.next_attempt_at is not None and current < self.next_attempt_at:
                return self.status
        elif self.over_limit_fingerprint is not None and self.over_limit_fingerprint == subscription_fingerprint:
            # The held socket went away. Reconnecting would be refused the same
            # way, so wait out the slow probe unless the subscription changes.
            self.status = "over-limit"
            if self.next_attempt_at is not None and current < self.next_attempt_at:
                return self.status
        elif self.next_attempt_at is not None and current < self.next_attempt_at:
            self.status = "reconnecting" if self.reconnect_attempt <= len(settings.sea_ais_backoff_ms) else "down"
            await self._maybe_persist(current)
            return self.status

        self._subscription_fingerprint = subscription_fingerprint
        self._generation += 1
        self.status = "connecting"
        self.error = None
        self._socket_task = asyncio.create_task(
            self._run_socket(config, fingerprint, subscription_fingerprint, self._generation)
        )
        return self.status

    def _evaluate_silence(self, current: int) -> None:
        reference = self.last_message_at or self.connected_at
        if reference is None:
            return
        silent_for = current - reference
        recycle_after = int(settings.sea_ais_silence_report_ms * settings.sea_ais_recycle_ratio)
        if silent_for >= recycle_after:
            logger.warning("Sea: AIS feed silent for %d s — recycling the socket", silent_for // 1000)
            self.error = "feed silent — reconnecting"
            self.status = "reconnecting"
            self._schedule_retry(current)
            # Only reached with a live socket task (see ensure).
            if self._socket_task is not None:  # pragma: no branch
                self._socket_task.cancel()
        elif silent_for >= settings.sea_ais_silence_report_ms:
            self.status = "stale"
            self.error = f"no AIS traffic for {silent_for // 1000} s"
        elif self.status in ("stale", "connecting") and self.last_message_at is not None:
            self.status = "live"
            self.error = None

    def _schedule_retry(self, current: int, *, auth_failure: bool = False) -> None:
        """Set the next attempt: the hourly probe after a rejected token, else the next ladder rung."""
        if auth_failure:
            self.next_attempt_at = current + settings.sea_ais_auth_probe_ms
            return
        ladder = settings.sea_ais_backoff_ms
        self.reconnect_attempt += 1
        if self.reconnect_attempt <= len(ladder):
            delay = ladder[self.reconnect_attempt - 1]
            self.status = "reconnecting"
        else:
            delay = settings.sea_ais_down_retry_ms
            self.status = "down"
        self.next_attempt_at = current + delay

    async def _maybe_persist(self, current: int) -> None:
        if current - self._last_persist_at < settings.sea_ais_snapshot_persist_ms:
            return
        self._last_persist_at = current
        try:
            await self.store.persist_snapshot()
        except Exception:
            logger.exception("Sea: vessel snapshot persist failed")

    # ── the socket ────────────────────────────────────────────────────────────

    async def _run_socket(
        self, config: dict[str, Any], fingerprint: str | None, subscription_fingerprint: str, generation: int
    ) -> None:
        try:
            socket = await self._connect(config["url"], config["api_key"])
            if generation != self._generation:
                await _close_quietly(socket)
                return
            self._socket = socket
            self.connected_at = self._now()
            await self._receive_welcome(socket, subscription_fingerprint)
            if generation != self._generation:
                return
            await socket.send(json.dumps(self._build_subscription(config)))
            async for frame in socket:
                if generation != self._generation:
                    break
                self._handle_frame(frame, subscription_fingerprint)
            # A clean upstream close is still a transport failure from the map's
            # point of view — there is no data until we reconnect.
            if generation == self._generation:
                self._socket_ended("Open Waters closed the connection")
        except asyncio.CancelledError:
            raise
        except ConnectionClosed as exc:
            if generation == self._generation:
                self._handle_close(exc, fingerprint)
        except InvalidStatus as exc:
            if generation == self._generation:
                self._handle_refused_handshake(exc.response.status_code, fingerprint)
        except Exception as exc:  # noqa: BLE001 — every other transport failure lands here
            if generation == self._generation:
                self._transport_failed(str(exc) or exc.__class__.__name__)
        finally:
            if generation == self._generation:
                await _close_quietly(self._socket)
                self._socket = None
                self.connected_at = None

    async def _receive_welcome(self, socket: Any, subscription_fingerprint: str) -> None:
        """Read the first frame (the welcome, normally) before subscribing.

        The welcome carries the tier's area cap, which sizes the default box.
        If it doesn't come in time, the reader subscribes anyway with the
        anonymous-sized box: a smaller box than allowed beats no data.
        """
        try:
            frame = await asyncio.wait_for(socket.recv(), timeout=settings.sea_ais_welcome_timeout_ms / 1000)
        except TimeoutError:
            logger.info("Sea: no welcome from Open Waters — subscribing with the anonymous limits")
            return
        self._handle_frame(frame, subscription_fingerprint)

    def _socket_ended(self, reason: str) -> None:
        """The socket closed: hold an over-limit refusal, otherwise retry along the ladder."""
        if self.status == "over-limit":
            self.next_attempt_at = self._now() + settings.sea_ais_auth_probe_ms
            return
        self._transport_failed(reason)

    def _transport_failed(self, reason: str) -> None:
        self.error = sanitise_upstream_text(reason)
        self._schedule_retry(self._now())
        logger.warning("Sea: Open Waters connection failed (%s); next attempt in %d s", self.error, self._retry_in_s())

    def _auth_failed(self, reason: str, fingerprint: str | None) -> None:
        self.error = sanitise_upstream_text(reason)
        self.status = "auth-failed"
        self.auth_failed_fingerprint = fingerprint
        self._schedule_retry(self._now(), auth_failure=True)
        logger.error("Sea: %s", self.error)

    def _handle_close(self, closed: ConnectionClosed, fingerprint: str | None) -> None:
        """Classify an upstream close by its code and reason.

        1008 is Open Waters' policy close: a bad token (it never falls back to
        anonymous), too many concurrent streams, or a client too slow to keep up.
        Only the first is terminal, and only when a token was sent.
        """
        close_frame = closed.rcvd
        code = close_frame.code if close_frame is not None else None
        reason = close_frame.reason if close_frame is not None else ""
        description = f"Open Waters closed the connection ({code}{': ' + reason if reason else ''})"
        # Only a token can be rejected: an anonymous stream has none to send.
        if code == _POLICY_VIOLATION_CLOSE_CODE and fingerprint is not None:
            if classify_error_text(reason) in ("auth", "unknown"):
                self._auth_failed(f"Open Waters rejected the token{': ' + reason if reason else ''}", fingerprint)
                return
        self._socket_ended(description)

    def _handle_refused_handshake(self, status_code: int, fingerprint: str | None) -> None:
        """A refused upgrade: 401/403 with a token is a rejected token, anything else is transport."""
        if status_code in (401, 403) and fingerprint is not None:
            self._auth_failed(f"Open Waters rejected the token (HTTP {status_code})", fingerprint)
            return
        self._transport_failed(f"Open Waters refused the connection (HTTP {status_code})")

    def _handle_frame(self, frame: str | bytes, subscription_fingerprint: str) -> None:
        try:
            envelope = json.loads(frame)
        except (json.JSONDecodeError, TypeError, UnicodeDecodeError):
            return
        if not isinstance(envelope, dict):
            return
        frame_type = envelope.get("type")
        if frame_type == "event":
            self._handle_event(envelope)
        elif frame_type == "welcome":
            self._handle_welcome(envelope)
        elif frame_type == "error":
            self._handle_error(envelope.get("error"), subscription_fingerprint)

    def _handle_welcome(self, welcome: dict[str, Any]) -> None:
        self.welcomed = True
        role = welcome.get("role")
        self.role = sanitise_upstream_text(role) if isinstance(role, str) and role else None
        limits = welcome.get("limits")
        self.limits = limits if isinstance(limits, dict) else {}
        logger.info(
            "Sea: Open Waters welcome — tier %s, area cap %s sq°", self.role or "unknown", self._limit("area") or "none"
        )

    def _handle_error(self, raw_text: object, subscription_fingerprint: str) -> None:
        # An error frame leaves the socket open; a rejected token closes it
        # (1008, see _handle_close), so nothing here is treated as auth.
        text = sanitise_upstream_text(raw_text) if raw_text else "Open Waters reported an error"
        self.error = text
        if classify_error_text(text) == "over-limit":
            # The socket stays open with no data. Hold it: reconnecting would
            # be refused the same way, and only a new subscription can help.
            self.status = "over-limit"
            self.over_limit_fingerprint = subscription_fingerprint
            logger.warning("Sea: Open Waters refused the coverage area: %s", text)
            return
        logger.warning("Sea: Open Waters error: %s", text)

    def _handle_event(self, event: dict[str, Any]) -> None:
        # Off grid the ships must come from the operator's own radio. The socket
        # is only closed on the next tick after a switch, so events that arrive
        # in between are dropped here rather than shown for the 30-minute
        # retention window as if the radio had heard them.
        if self.store.source_mode == "offgrid":
            return
        if event.get("msg_type") not in _WANTED_MESSAGE_TYPES:
            return
        envelope = openwaters_event_to_envelope(event)
        if envelope is None:
            return
        if self.store.ingest_envelope(envelope, self._now()):
            self.last_message_at = self._now()
            if self.status != "live":
                self.status = "live"
                self.error = None
                self.reconnect_attempt = 0
                self.next_attempt_at = None
                # Data is flowing, so whatever was refused no longer applies.
                self.over_limit_fingerprint = None

    async def _close_socket(self) -> None:
        self._generation += 1
        task = self._socket_task
        self._socket_task = None
        if task is not None and not task.done():
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, Exception):
                pass
        await _close_quietly(self._socket)
        self._socket = None
        self.connected_at = None

    @staticmethod
    async def _default_connect(url: str, api_key: str) -> Any:
        # The token goes in a header, never the URL (URLs get logged), and only
        # when one is set: no header means the anonymous tier. Ping/pong keeps
        # NAT tables warm through quiet stretches of a small coverage area.
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else None
        return await websockets.connect(
            url,
            additional_headers=headers,
            user_agent_header=user_agent(),
            ping_interval=20,
            ping_timeout=20,
            max_size=1_000_000,
            open_timeout=15,
        )

    # ── configuration ─────────────────────────────────────────────────────────

    async def _read_config(self) -> dict[str, Any]:
        # One read of Sea's settings, its secret and app.location per tick:
        # each may be a round trip to core.
        async with AsyncSessionLocal() as db:
            sea_settings = await domain_settings_map("sea", db)
            configured_key = await read_secret(db, "sea", "aisApiKey")
            location = location_of(await read_setting(db, "app", "location"))
        enabled = bool(sea_settings.get("sea.enabled", False))
        primary_url, _fallback = domain_urls_of("sea", sea_settings, online_default=settings.ais_ws_url)
        source_mode = effective_mode_of("sea", sea_settings)
        api_key = configured_key.strip() or settings.ais_api_key.strip()
        # None (the default) means "round my location"; so does an unusable
        # stored value, rather than silently asking for somewhere else.
        boxes = validate_bounding_boxes(sea_settings.get("sea.aisBoundingBoxes"))
        if primary_url is None:
            mode = "no-source"
        elif urlsplit(primary_url).scheme in ("ws", "wss"):
            # The connection carries the token and the coverage area, so it
            # only goes to the Open Waters host (AIS_WS_URL) — never to
            # whatever URL a settings write points ``sea.onlineUrl`` at.
            mode = "openwaters" if is_key_destination(primary_url) else "untrusted-destination"
        else:
            mode = "unsupported-source"
        return {
            "enabled": enabled,
            "url": primary_url,
            "mode": mode,
            "api_key": api_key,
            "bounding_boxes": boxes,
            "location": list(location) if location is not None else None,
            "source_mode": source_mode,
        }

    def _limit(self, name: str) -> float | None:
        """A numeric limit from the welcome, or None when absent (unlimited) or unusable."""
        value = self.limits.get(name)
        if isinstance(value, bool) or not isinstance(value, int | float) or not math.isfinite(value):
            return None
        return float(value)

    def _build_subscription(self, config: dict[str, Any]) -> dict[str, Any]:
        """The ``subscribe`` frame: the user's boxes as set, or a square round the location.

        A box the user set is sent as is; if it is over the tier's cap, the
        server says so in an ``error`` frame and the status becomes
        ``over-limit``. Before any welcome the default box assumes the
        anonymous cap.
        """
        if config["bounding_boxes"] is not None:
            bbox = openwaters_bboxes(config["bounding_boxes"])
        else:
            area_limit = self._limit("area") if self.welcomed else ANONYMOUS_AREA_LIMIT_SQ_DEG
            latitude, longitude = config["location"]
            bbox = box_round(latitude, longitude, default_box_side_deg(area_limit))
        return {"type": "subscribe", "bbox": bbox, "snapshot": True}

    # ── status ────────────────────────────────────────────────────────────────

    def _retry_in_s(self) -> int:
        if self.next_attempt_at is None:
            return 0
        return max(0, (self.next_attempt_at - self._now()) // 1000)

    def snapshot(self) -> dict[str, Any]:
        """Status metadata for the Sea snapshot endpoints (never includes the token).

        ``limits`` holds the tier's caps from the welcome frame (a ``None`` cap
        means unlimited), or is ``None`` itself until a welcome has arrived, so
        the UI can show the coverage area against its cap.
        """
        current = self._now()
        reference = self.last_message_at or self.connected_at
        return {
            "source": self.source_label,
            "status": self.status,
            "error": self.error,
            "lastMessageAt": self.last_message_at,
            "silentForMs": (current - reference) if reference is not None else None,
            "reconnectAttempt": self.reconnect_attempt,
            "nextAttemptAt": self.next_attempt_at,
            "staleAfterMs": settings.sea_ais_silence_report_ms,
            "retentionMs": settings.sea_ais_stale_ms,
            "newestPositionAt": self.store.newest_position_ms,
            "vesselCount": len(self.store),
            "anonymous": self.anonymous,
            "role": self.role,
            "limits": {"area": self._limit("area"), "mmsis": self._limit("mmsis")} if self.welcomed else None,
        }


async def _close_quietly(socket: Any) -> None:
    if socket is None:
        return
    try:
        await socket.close()
    except Exception:  # noqa: BLE001 — a close that fails is a socket already gone
        pass


# Process-wide reader, started from the app lifespan.
reader = AisStreamReader()
