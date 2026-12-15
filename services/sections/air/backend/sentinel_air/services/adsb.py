"""Fetching aircraft from the ADS-B decoder: readsb's `aircraft.json`, local or on the operator's LAN."""

from math import asin, cos, radians, sin, sqrt
from urllib.parse import urlsplit

import httpx
from backend.config import settings
from backend.services.upstream_rate_limit import MinimumIntervalRateLimiter

# Process-wide gate on calls to the decoder. Shared by every caller (map panes,
# tabs, the squawk watcher), so several cache keys expiring together still
# make one request per interval per host rather than a burst.
_adsb_rate_limiter = MinimumIntervalRateLimiter(settings.adsb_min_request_interval_ms / 1000)


async def fetch_aircraft(lat: float, lon: float, radius: int, base_url: str) -> dict:
    """Fetch the aircraft within `radius` nm of (lat, lon) from the readsb decoder at `base_url`.

    Calls are spaced per host by `adsb_min_request_interval_ms`; a call that
    would have to wait longer than `adsb_rate_limit_max_wait_ms` for a free
    slot is refused rather than queued, so the caller can serve cached data.

    Args:
        lat: Centre latitude of the search area.
        lon: Centre longitude of the search area.
        radius: Search radius in nautical miles.
        base_url: The decoder's `aircraft.json`, or the folder holding it.

    Returns:
        The snapshot in the shape the app reads: {"ac": [...], "total", "now", "msg"}.

    Raises:
        UpstreamThrottledError: If the rate limiter refused the call.
        httpx.HTTPError: If the request fails or returns a non-2xx status.
    """
    # Host, not full URL: one decoder may be reached through differing paths.
    decoder_host = urlsplit(base_url).netloc or base_url
    await _adsb_rate_limiter.acquire(decoder_host, max_wait_seconds=settings.adsb_rate_limit_max_wait_ms / 1000)
    async with httpx.AsyncClient(timeout=10.0) as client:
        payload = await _get_json(client, _readsb_url(base_url))
    return _readsb_to_airplanes(payload, lat, lon, radius)


async def _get_response(client: httpx.AsyncClient, url: str) -> httpx.Response:
    """GET `url` with Sentinel's request headers, whatever the status."""
    return await client.get(url, headers={"User-Agent": "SENTINEL/1.0", "Accept": "application/json"})


async def _get_json(client: httpx.AsyncClient, url: str) -> dict:
    """GET `url` and return its parsed body, raising on any non-2xx."""
    response = await _get_response(client, url)
    response.raise_for_status()  # raises HTTPStatusError on 4xx/5xx
    result: dict = response.json()
    return result


def _readsb_url(base_url: str) -> str:
    """Resolve the aircraft file's URL, accepting either the file or its directory.

    readsb writes one static file holding everything its aerial can hear, so a
    URL that doesn't name the `.json` itself is taken as the folder holding it
    (e.g. tar1090's `/data`).
    """
    trimmed = base_url.rstrip("/")
    if trimmed.lower().endswith(".json"):
        return trimmed
    return f"{trimmed}/aircraft.json"


def _readsb_to_airplanes(payload: dict, lat: float, lon: float, radius: int) -> dict:
    """Map readsb's `aircraft.json` onto the `{"ac": [...]}` snapshot the app reads.

    The per-aircraft fields (`hex`, `flight`, `lat`, `lon`, `alt_baro`, `gs`,
    `track`, `squawk`, `category`, `r`, `t`) are readsb's own. Two things
    differ, and both are handled here.

    **The list is named `aircraft`, not `ac`.** Renaming it here rather than
    teaching the frontend a second shape keeps every consumer — map, labels,
    overhead alerts — reading one format.

    **readsb does not filter by radius.** It reports everything its aerial hears,
    which is the whole receiver's range rather than the map pane being asked
    about, so the area asked for is applied here. Aircraft with no position yet (heard, but not yet located) are
    dropped: they cannot be plotted, and passing them through would inflate the
    count the UI shows against an empty map.
    """
    aircraft = payload.get("aircraft")
    if not isinstance(aircraft, list):
        aircraft = []

    within_radius = [
        entry for entry in aircraft if isinstance(entry, dict) and _is_within_radius(entry, lat, lon, radius)
    ]

    return {
        "ac": within_radius,
        "total": len(within_radius),
        # readsb reports `now` in seconds; the app reads milliseconds.
        "now": int(float(payload.get("now", 0)) * 1000),
        "msg": "readsb",
    }


def _is_within_radius(aircraft: dict, lat: float, lon: float, radius_nm: int) -> bool:
    """Whether one readsb aircraft entry sits inside the requested circle."""
    aircraft_lat = aircraft.get("lat")
    aircraft_lon = aircraft.get("lon")
    if not isinstance(aircraft_lat, (int, float)) or not isinstance(aircraft_lon, (int, float)):
        return False
    return _distance_nm(lat, lon, float(aircraft_lat), float(aircraft_lon)) <= radius_nm


def _distance_nm(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in nautical miles.

    Haversine rather than a flat approximation: an equirectangular shortcut is
    fine near the equator and increasingly wrong towards the poles, and the
    receiver this serves sits at 55°N where the longitude error is already
    large enough to admit or exclude the wrong aircraft at the edge of a pane.
    """
    earth_radius_nm = 3440.065
    delta_lat = radians(lat2 - lat1)
    delta_lon = radians(lon2 - lon1)
    haversine = sin(delta_lat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(delta_lon / 2) ** 2
    return 2 * earth_radius_nm * asin(sqrt(haversine))
