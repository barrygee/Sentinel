"""Reading aircraft from the operator's own ADS-B receiver (readsb / tar1090 `aircraft.json`).

Sentinel is off grid only (ADR 0011): Air reads no third-party feed, only the
receiver at Settings › AIR's off-grid URL, which is on the operator's LAN.
"""

from math import asin, cos, radians, sin, sqrt

import httpx
from backend.config import settings
from backend.platform.settings_client import read_setting
from sqlalchemy.ext.asyncio import AsyncSession

RECEIVER_URL_SETTING = "offgridDataSourceURL"
"""The `air` setting naming the receiver's `aircraft.json` (a string, or `{"url": ...}`)."""

_PLACEHOLDER_URLS = ("", "https://", "http://", "http://localhost")


async def receiver_url(db: AsyncSession) -> str | None:
    """Where the aircraft are read from: Settings › AIR's off-grid URL, else `adsb_offgrid_url`.

    None only when neither names a URL, which leaves the map with no source.
    Raises `SettingsUnavailable` when core's settings can't be read.
    """
    stored = await read_setting(db, "air", RECEIVER_URL_SETTING)
    if isinstance(stored, dict):
        stored = stored.get("url")
    return _clean_url(stored) or _clean_url(settings.adsb_offgrid_url)


def _clean_url(url: object) -> str | None:
    """The URL without a trailing slash, or None when it is empty or a placeholder."""
    if not isinstance(url, str) or url.strip() in _PLACEHOLDER_URLS:
        return None
    return url.strip().rstrip("/")


async def fetch_aircraft(lat: float, lon: float, radius: int, base_url: str) -> dict:
    """Fetch the aircraft a readsb/tar1090 receiver hears, within `radius` nm of (lat, lon).

    Args:
        lat: Centre latitude of the search area.
        lon: Centre longitude of the search area.
        radius: Search radius in nautical miles.
        base_url: The receiver's `aircraft.json`, or the directory holding it.

    Returns:
        The readsb snapshot in the v2 shape the app reads: {"ac": [...], ...}

    Raises:
        httpx.HTTPError: If the receiver can't be reached or returns a non-2xx status.
    """
    async with httpx.AsyncClient(timeout=10.0) as client:
        payload = await _get_json(client, _readsb_url(base_url))
    return _readsb_to_airplanes(payload, lat, lon, radius)


async def _get_response(client: httpx.AsyncClient, url: str) -> httpx.Response:
    """GET `url` with Sentinel's request headers, whatever the status."""
    return await client.get(
        url,
        headers={
            "User-Agent": "SENTINEL/1.0",
            "Accept": "application/json",
        },
    )


async def _get_json(client: httpx.AsyncClient, url: str) -> dict:
    """GET `url` and return its parsed body, raising on any non-2xx."""
    response = await _get_response(client, url)
    response.raise_for_status()  # raises HTTPStatusError on 4xx/5xx
    result: dict = response.json()
    return result


def _readsb_url(base_url: str) -> str:
    """Resolve the aircraft file's URL, accepting either the file or its directory."""
    trimmed = base_url.rstrip("/")
    if trimmed.lower().endswith(".json"):
        return trimmed
    return f"{trimmed}/aircraft.json"


def _readsb_to_airplanes(payload: dict, lat: float, lon: float, radius: int) -> dict:
    """Map readsb's `aircraft.json` onto the v2 shape the app reads.

    The two are closer than they look — the v2 feeds derive their own data from
    readsb, so the per-aircraft fields (`hex`, `flight`, `lat`, `lon`,
    `alt_baro`, `gs`, `track`, `squawk`, `category`, `r`, `t`) already match.
    Two things do not, and both are handled here.

    **The list is named `aircraft`, not `ac`.** Renaming it here rather than
    teaching the frontend a second shape keeps every consumer — map, labels,
    overhead alerts — reading one format.

    **readsb does not filter by radius.** It reports everything its aerial hears,
    which is the whole receiver's range rather than the map pane being asked
    about, so the filter the upstream API would have applied is applied here
    instead. Aircraft with no position yet (heard, but not yet located) are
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
        # readsb reports `now` in seconds; the app's other source reports
        # milliseconds, and a timestamp that silently changes unit between
        # sources would read as data from 1970.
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
