"""Air's ADS-B snapshot for a point: the decision behind the map's aircraft feed.

`GET /api/air/adsb/point/{lat}/{lon}/{radius}` answers from
`aircraft_near_point`, which applies the receiver centre, the cache states
and the per-host rate limiter.

The function returns an `AdsbPointSnapshot` rather than an HTTP response; the
router turns it into headers (`X-Cache`, `X-Snapshot-Age-Ms`, ...).
"""

from __future__ import annotations

import json
import logging
import math
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx
from backend.cache import is_fresh, is_within_stale, now_ms
from backend.config import settings
from backend.platform.settings_client import SettingsUnavailable
from backend.services.upstream_rate_limit import UpstreamThrottledError
from backend.utils import resolve_offgrid_url
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_air.models import AdsbCache
from sentinel_air.services import adsb as adsb_service
from sentinel_air.services import adsb_cache, adsb_source
from sentinel_air.services.adsb_squawk import tracker as squawk_tracker

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class AdsbPointSnapshot:
    """What a poll for one point found.

    `aircraft_snapshot` is the readsb-shaped `{ac: [...]}` document, or None when
    there was nothing to serve; then `unavailable_reason` says why (`no-source`,
    `upstream` or `settings`). `cache_state` is the `X-Cache` vocabulary (HIT,
    MISS, BYPASS, THROTTLED, STALE, NEARBY, NO-SETTINGS, UNAVAILABLE). `age_ms` is how old the snapshot is (0 when fetched by this
    poll) and `lifetime_ms` how long it was meant to stand.
    """

    aircraft_snapshot: dict | None
    cache_state: str
    age_ms: int = 0
    lifetime_ms: int = 0
    unavailable_reason: str | None = None


# How far (nm) a cached query centre may be from the requested one and still
# stand in for it. Half the query radius keeps most of the requested area
# covered by the borrowed row's own 250 nm circle.
_NEARBY_FRACTION_OF_RADIUS = 0.5


async def _nearest_recent_row(db: AsyncSession, lat: float, lon: float, radius: int, stale_ms: int) -> AdsbCache | None:
    """Return the closest cached ADS-B row for the same radius, or None.

    Only rows still inside the stale window are considered, and only one whose
    centre lies within half the query radius of (lat, lon) — beyond that the
    borrowed aircraft list would miss too much of the area being asked about.
    """
    oldest_usable = now_ms() - stale_ms
    lon_scale = math.cos(math.radians(lat))
    # Equirectangular squared distance in degrees: plenty accurate at these ranges,
    # and cheap enough for SQLite to order by.
    squared_distance = (AdsbCache.lat - lat) * (AdsbCache.lat - lat) + ((AdsbCache.lon - lon) * lon_scale) * (
        (AdsbCache.lon - lon) * lon_scale
    )
    result = await db.execute(
        select(AdsbCache)
        .where(AdsbCache.radius_nm == radius, AdsbCache.fetched_at >= oldest_usable)
        .order_by(squared_distance)
        .limit(1)
    )
    nearest = result.scalar_one_or_none()
    if nearest is None:
        return None
    distance_nm = 60 * math.hypot(nearest.lat - lat, (nearest.lon - lon) * lon_scale)
    return nearest if distance_nm <= radius * _NEARBY_FRACTION_OF_RADIUS else None


def _fresh(aircraft_snapshot: dict, cache_state: str, lifetime_ms: int) -> AdsbPointSnapshot:
    """A snapshot fetched by this poll, meant to stand for `lifetime_ms`."""
    return AdsbPointSnapshot(aircraft_snapshot, cache_state, age_ms=0, lifetime_ms=lifetime_ms)


def _nothing_to_serve(reason: str) -> AdsbPointSnapshot:
    """No snapshot to send, and why; the router answers it as `204 No Content`."""
    return AdsbPointSnapshot(None, "UNAVAILABLE", unavailable_reason=reason)


def _cached(row: AdsbCache, cache_state: str) -> AdsbPointSnapshot:
    """A snapshot from the cache, with how long ago it was fetched and how long it was meant to stand."""
    return AdsbPointSnapshot(
        json.loads(row.payload),
        cache_state,
        age_ms=max(0, now_ms() - row.fetched_at),
        lifetime_ms=max(0, row.expires_at - row.fetched_at),
    )


async def _serve_without_settings(db: AsyncSession, lat: float, lon: float, radius: int) -> AdsbPointSnapshot:
    """Answer a poll while core's settings can't be read: a cached snapshot, or nothing.

    Never an error: the map clears every aircraft after three failed polls, so
    a core restart or a slow reply would empty it even though the cache is
    fine. Nothing for a row older than `adsb_stale_ms` costs nothing, as the
    map keeps what it has.
    """
    nearby_row = await _nearest_recent_row(db, lat, lon, radius, settings.adsb_stale_ms)
    if nearby_row is not None:
        return _cached(nearby_row, "NO-SETTINGS")
    return _nothing_to_serve("settings")


async def aircraft_near_point(db: AsyncSession, lat: float, lon: float, radius: int) -> AdsbPointSnapshot:
    """The aircraft within `radius` nm of (lat, lon), through Air's write-through cache.

    Cache strategy:
      - HIT:    fresh row exists (within adsb_ttl_ms) → return immediately
      - MISS:   no row or expired → fetch from the decoder, upsert row, return fresh data
      - THROTTLED: our own limiter declined the call (see adsb_min_request_interval_ms)
                → serve the cache row if within adsb_stale_ms
      - STALE:  the decoder failed but row within adsb_stale_ms → serve old data
      - NEARBY: no row for this exact point and no fresh fetch → serve the nearest
                recent row (the point tracks the receiver or map centre, so a
                move misses the cache)
      - NO-SETTINGS: core's settings couldn't be read, so no source is known
                → serve the nearest row within adsb_stale_ms
      - UNAVAILABLE: nothing to serve (`unavailable_reason` says why)
    """
    # Any poll, cache hit or not, means a map is open: the squawk watcher
    # stays idle rather than compete with it for the decoder's rate budget.
    squawk_tracker.browser_polled()
    # The aircraft come from the operator's own receiver, which only hears
    # what is around it, so the area is centred on that receiver rather than
    # on wherever the map is panned (the browser always sends the map centre).
    # With no known receiver position, the map centre stands in.
    try:
        receiver = await adsb_source.receiver_location(db)
        if receiver is not None:
            lat, lon = receiver
        decoder_url = await resolve_offgrid_url("air", db, offgrid_default=settings.adsb_offgrid_url)
    except SettingsUnavailable as error:
        logger.warning("ADS-B poll served without settings: %s", error)
        return await _serve_without_settings(db, lat, lon, radius)

    # No decoder configured: say there is nothing rather than serve stale data.
    if decoder_url is None:
        return _nothing_to_serve("no-source")

    row = await adsb_cache.find_snapshot(db, lat, lon, radius)
    if row and is_fresh(row.expires_at):
        return _cached(row, "HIT")

    data: dict | None = None
    throttled = False
    try:
        data = await adsb_service.fetch_aircraft(lat, lon, radius, decoder_url)
    except UpstreamThrottledError:
        # Our own limiter declined the call; a refresh is at most one interval away.
        throttled = True
    except httpx.HTTPStatusError as exc:
        # Name the decoder and status, so a misconfigured URL shows up here
        # rather than only as a blank map.
        logger.warning(
            "ADS-B decoder %s returned HTTP %s; serving cached data",
            urlsplit(decoder_url).netloc or decoder_url,
            exc.response.status_code,
        )
    except httpx.HTTPError as exc:
        logger.warning(
            "ADS-B decoder %s unreachable (%s); serving cached data",
            urlsplit(decoder_url).netloc or decoder_url,
            exc.__class__.__name__,
        )

    if data is not None:
        # Every fresh snapshot feeds the server-side squawk alerts, which is
        # also what keeps their watcher from fetching while a map is open. Own
        # session (on the same engine): an alert write must never disturb this
        # request's cache write.
        async with AsyncSession(db.bind, expire_on_commit=False) as alert_db:
            await squawk_tracker.observe(data, alert_db)
        adsb_cache.store_snapshot(db, row, lat, lon, radius, data, now_ms(), settings.adsb_ttl_ms)
        # Best-effort cache write: if SQLite is locked beyond busy_timeout we
        # still have fresh data, so serve it rather than fail.
        try:
            await db.commit()
        except OperationalError:
            await db.rollback()
            return _fresh(data, "BYPASS", settings.adsb_ttl_ms)

        return _fresh(data, "MISS", settings.adsb_ttl_ms)

    stale_ms = settings.adsb_stale_ms
    # No usable row for this exact point: the query point follows the receiver
    # (or the map centre without one), so a move lands on a new cache key, or
    # on one last fetched long ago. Borrow the nearest recent row so a
    # throttled or failed fetch shows the aircraft we already have instead of
    # nothing. An expired row must not block this: it is too old to serve
    # below anyway.
    if row is None or not is_within_stale(row.fetched_at, stale_ms):
        nearby_row = await _nearest_recent_row(db, lat, lon, radius, stale_ms)
        if nearby_row is not None:
            return _cached(nearby_row, "NEARBY")

    # No fresh snapshot: serve the cached row, but only inside the stale window
    # whatever the reason — locally throttled (THROTTLED) or failed (STALE). An
    # older row would put aircraft on the map minutes after they were last
    # seen there.
    if row and is_within_stale(row.fetched_at, stale_ms):
        return _cached(row, "THROTTLED" if throttled else "STALE")
    return _nothing_to_serve("upstream")
