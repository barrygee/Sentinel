"""Server-side squawk alerts: notice emergency squawks with no browser open.

Plan: docs/plans/adsb-server-alerts.md. Three parts, all Air's:

- `SquawkTracker` is handed every aircraft snapshot Air fetches (the router's
  fetches for the map, and the watcher's own) and publishes
  `air.squawk.changed` on the event bus whenever an aircraft's squawk differs
  from the last one seen.
- `_on_squawk_changed` turns a change to or from an emergency code into a core
  notification (`notifications.raise`), which core stores and pushes to every
  open browser.
- `AdsbWatcher` fetches a snapshot itself, around the receiver (else the
  operator's location), only while no browser is fetching.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

import httpx
from backend.config import settings
from backend.database import AsyncSessionLocal
from backend.platform.bus import EventPayload, bus
from backend.platform.settings_client import read_setting
from backend.services.upstream_rate_limit import UpstreamThrottledError
from backend.utils import resolve_offgrid_url
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_air.services import adsb as adsb_service
from sentinel_air.services import adsb_cache, adsb_source

logger = logging.getLogger(__name__)

SQUAWK_CHANGED_SUBJECT = "air.squawk.changed"
NOTIFICATIONS_RAISE_SUBJECT = "notifications.raise"

EMERGENCY_SQUAWKS: dict[str, str] = {
    "7700": "General Emergency",
    "7600": "Radio Failure / Lost Comm",
    "7500": "Hijacking / Unlawful Interference",
}

FORGET_AFTER_MS = 10 * 60 * 1000
"""An aircraft unseen this long is forgotten. Snapshots cover different areas
(the map follows the browser; the watcher stays home), so missing from one is
not "gone" — forgetting at once would alert again when it reappeared."""

WATCH_TICK_S = 5.0
"""How often the watcher checks whether it has to fetch."""

WATCH_INTERVAL_SETTING = "squawkWatchOffgridIntervalSec"
"""The `air` setting holding the watcher's interval."""

MIN_WATCH_INTERVAL_S = WATCH_TICK_S
"""Shorter can't be honoured: the watcher only looks this often."""

MAX_WATCH_INTERVAL_S = 9999
"""The Settings input takes four digits."""


def _now_ms() -> int:
    return int(time.time() * 1000)


def callsign_of(aircraft: dict[str, Any]) -> str:
    """Flight number, else registration, else hex — as the map labels it."""
    return (aircraft.get("flight") or "").strip() or (aircraft.get("r") or "").strip() or aircraft["hex"]


class SquawkTracker:
    """Last squawk seen per aircraft; publishes each change."""

    def __init__(self) -> None:
        self._squawks: dict[str, tuple[str, int]] = {}
        self.last_observed_ms = 0
        # When a browser last asked for aircraft, whatever the answer. A map
        # served from cache, or whose fetch was throttled, is still a map that
        # is open — and still spending the decoder's rate budget.
        self.last_browser_poll_ms = 0

    def browser_polled(self) -> None:
        """Note that a browser asked for aircraft, which keeps the watcher idle."""
        self.last_browser_poll_ms = _now_ms()

    async def observe(self, snapshot: dict[str, Any], db: AsyncSession) -> None:
        """Compare a snapshot (`{"ac": [...]}`) with what was seen before.

        The first sighting of an aircraft counts as a change only when it is
        already squawking an emergency, as on the map before this moved here.
        """
        now = _now_ms()
        self.last_observed_ms = now
        for aircraft in snapshot.get("ac") or []:
            hex_code = aircraft.get("hex")
            if not hex_code:
                continue
            squawk = aircraft.get("squawk") or ""
            seen = self._squawks.get(hex_code)
            previous = seen[0] if seen else None
            self._squawks[hex_code] = (squawk, now)
            if squawk == previous or (previous is None and squawk not in EMERGENCY_SQUAWKS):
                continue
            await bus.publish(
                SQUAWK_CHANGED_SUBJECT,
                {
                    "hex": hex_code,
                    "callsign": callsign_of(aircraft),
                    "squawk": squawk,
                    "previous": previous,
                    "alt_baro": aircraft.get("alt_baro"),
                    "gs": aircraft.get("gs"),
                    "lat": aircraft.get("lat"),
                    "lon": aircraft.get("lon"),
                    "ts": now,
                    "db": db,
                },
            )
        self._forget_unseen(now)

    def _forget_unseen(self, now: int) -> None:
        for hex_code in [code for code, (_, seen_at) in self._squawks.items() if now - seen_at > FORGET_AFTER_MS]:
            del self._squawks[hex_code]


tracker = SquawkTracker()


def emergency_detail(squawk: str, alt_baro: Any, ground_speed: Any) -> str:
    """`SQK 7700 — General Emergency · ALT 12,000 ft · GS 420 kt`.

    No date/time: the alert card shows its own, in the viewer's time zone.
    """
    parts = [f"SQK {squawk} — {EMERGENCY_SQUAWKS[squawk]}"]
    # alt_baro is a number, or "ground" on the ground.
    parts.append(f"ALT {alt_baro:,} ft" if isinstance(alt_baro, int | float) and alt_baro > 0 else "ON GROUND")
    if ground_speed:
        parts.append(f"GS {round(ground_speed)} kt")
    return " · ".join(parts)


async def _on_squawk_changed(payload: EventPayload) -> None:
    """Raise an alert for a squawk change to or from an emergency code."""
    squawk = payload["squawk"]
    previous = payload["previous"]
    if squawk in EMERGENCY_SQUAWKS:
        alert_type = "emergency"
        detail = emergency_detail(squawk, payload.get("alt_baro"), payload.get("gs"))
    elif previous in EMERGENCY_SQUAWKS:
        alert_type = "squawk-clr"
        detail = f"Squawk changed to {squawk or '(none)'}"
    else:
        return
    await bus.publish(
        NOTIFICATIONS_RAISE_SUBJECT,
        {
            "msg_id": f"adsb-squawk:{payload['hex']}:{squawk or 'none'}:{payload['ts']}",
            "type": alert_type,
            "title": payload["callsign"],
            "detail": detail,
            "ts": payload["ts"],
            "hex": payload["hex"],
            "db": payload["db"],
        },
    )


bus.subscribe(SQUAWK_CHANGED_SUBJECT, _on_squawk_changed)


async def _parse_location(db: AsyncSession) -> tuple[float, float] | None:
    """Settings › App › Location as `(lat, lon)`, or None while it is unset."""
    location = await read_setting(db, "app", "location", default=None)
    if not isinstance(location, dict):
        return None
    try:
        return float(location["latitude"]), float(location["longitude"])
    except (KeyError, TypeError, ValueError):
        return None


async def watch_interval_s(db: AsyncSession) -> float:
    """Seconds between the watcher's own fetches.

    The operator's Settings › AIR value, or the config default while that is
    unset or out of range — a hand-edited config file must not make the
    watcher spin or stop checking altogether.
    """
    default = settings.adsb_watch_offgrid_interval_s
    value = await read_setting(db, "air", WATCH_INTERVAL_SETTING)
    if not isinstance(value, int | float):
        return default
    if not MIN_WATCH_INTERVAL_S <= value <= MAX_WATCH_INTERVAL_S:
        return default
    return float(value)


async def watch_area(db: AsyncSession) -> tuple[float, float] | None:
    """Where the watcher looks: the receiver, else the operator's location;
    None leaves the watcher idle."""
    try:
        receiver = await adsb_source.receiver_location(db)
    except (LookupError, TimeoutError):
        # No radio hub answering: fall back to the operator's location.
        receiver = None
    if receiver is not None:
        return receiver
    return await _parse_location(db)


async def watch_once(db: AsyncSession) -> bool:
    """Fetch one snapshot for the tracker unless a browser polled, or a snapshot arrived, recently.

    "Recently" for a snapshot is the operator's interval (`watch_interval_s`).
    Returns whether a snapshot was observed.
    """
    # Idle while a browser is polling, not just while its fetches succeed: when
    # the decoder is slow, the map's requests are answered from cache, and a
    # watcher fetching then takes the rate budget the map's next fetch needed.
    now_ms = _now_ms()
    if now_ms - tracker.last_browser_poll_ms < settings.adsb_watch_idle_s * 1000:
        return False
    # Any snapshot counts, the map's included, so the interval is the gap
    # between fetches whoever made them.
    if now_ms - tracker.last_observed_ms < await watch_interval_s(db) * 1000:
        return False
    area = await watch_area(db)
    if area is None:
        return False
    decoder_url = await resolve_offgrid_url("air", db, offgrid_default=settings.adsb_offgrid_url)
    if decoder_url is None:
        return False
    lat, lon = area
    try:
        snapshot = await adsb_service.fetch_aircraft(lat, lon, settings.adsb_watch_radius_nm, decoder_url)
    except (UpstreamThrottledError, httpx.HTTPError):
        # The map's own fetches log decoder trouble; wait for the next tick.
        return False
    await tracker.observe(snapshot, db)
    await _cache_for_the_map(db, lat, lon, snapshot, settings.adsb_ttl_ms)
    return True


async def _cache_for_the_map(db: AsyncSession, lat: float, lon: float, snapshot: dict, fresh_for_ms: int) -> None:
    """Keep the watcher's snapshot where the map can borrow it (`adsb_cache`).

    The call it cost may be the one that holds the map's next fetch back, and
    a map opening then would otherwise have nothing nearby to show. Best
    effort: a locked database only costs that stand-in, so it is logged, not
    raised.
    """
    radius = settings.adsb_watch_radius_nm
    try:
        row = await adsb_cache.find_snapshot(db, lat, lon, radius)
        adsb_cache.store_snapshot(db, row, lat, lon, radius, snapshot, _now_ms(), fresh_for_ms)
        await db.commit()
    except OperationalError:
        await db.rollback()
        logger.warning("ADS-B squawk watcher could not cache its snapshot for the map")


class AdsbWatcher:
    """Background task running `watch_once` every `WATCH_TICK_S`."""

    def __init__(self) -> None:
        self._task: asyncio.Task[None] | None = None

    def start(self) -> None:
        self._task = asyncio.create_task(self._run())

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            await asyncio.gather(self._task, return_exceptions=True)
            self._task = None

    async def _run(self) -> None:
        while True:
            try:
                async with AsyncSessionLocal() as db:
                    await watch_once(db)
            except Exception:
                logger.exception("ADS-B squawk watcher pass failed")
            await asyncio.sleep(WATCH_TICK_S)


watcher = AdsbWatcher()
