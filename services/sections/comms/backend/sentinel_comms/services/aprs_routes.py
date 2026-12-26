"""How each APRS station was heard: its packets' routes, and where the relays are.

Two tables. ``aprs_station_routes`` holds the distinct routes a station's
packets took within the retention window. One transmission is often heard twice,
direct and again from a digipeater, so keeping only the latest packet's
path would hide that the station can be heard direct.

``aprs_digipeaters`` remembers the last known position of the stations that
relay packets, for :data:`DIGIPEATER_RETENTION_MS`. Digipeaters beacon far less
often than the default station retention, so without this most routes could not
be drawn. It holds one position per digipeater, never a trail, and nothing about
stations that don't relay.
"""

from __future__ import annotations

import json

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_comms.aprs_packet.route import PacketRoute, parse_packet_route
from sentinel_comms.models import AprsDigipeater, AprsStation, AprsStationRoute

# How long a digipeater's position is kept after it was last heard.
DIGIPEATER_RETENTION_MS = 24 * 60 * 60 * 1000

# The most routes returned for one station, newest first.
MAX_ROUTES_PER_STATION = 5

# Longest path kept: eight digipeaters of nine characters and their commas.
MAX_PATH_LENGTH = 100


def route_from_event(event: dict) -> PacketRoute | None:
    """The route a decoded event's packet took, or None when it has no raw packet."""
    raw = event.get("raw")
    return parse_packet_route(raw) if isinstance(raw, str) else None


async def store_route(db: AsyncSession, callsign: str, route: PacketRoute, now_ms: int) -> None:
    """Record that ``callsign`` was just heard over ``route``, and note its relays."""
    path = route["path"][:MAX_PATH_LENGTH]
    hops = json.dumps(route["hops"])
    existing = (
        await db.execute(
            select(AprsStationRoute).where(
                AprsStationRoute.callsign == callsign,
                AprsStationRoute.path == path,
                AprsStationRoute.hops == hops,
            )
        )
    ).scalar_one_or_none()
    if existing is None:
        db.add(AprsStationRoute(callsign=callsign, path=path, hops=hops, last_heard_ms=now_ms))
    else:
        existing.last_heard_ms = now_ms
    for relay in dict.fromkeys(hop["callsign"] for hop in route["hops"] if hop["callsign"]):
        await _note_digipeater(db, relay, now_ms)


async def _note_digipeater(db: AsyncSession, callsign: str, now_ms: int) -> None:
    """Remember that ``callsign`` relays packets, with the position it last beaconed, if known."""
    digipeater = (
        await db.execute(select(AprsDigipeater).where(AprsDigipeater.callsign == callsign))
    ).scalar_one_or_none()
    if digipeater is not None:
        digipeater.last_relayed_ms = now_ms
        return
    beacon = (await db.execute(select(AprsStation).where(AprsStation.callsign == callsign))).scalar_one_or_none()
    db.add(
        AprsDigipeater(
            callsign=callsign,
            latitude=beacon.latitude if beacon else None,
            longitude=beacon.longitude if beacon else None,
            position_ms=beacon.last_heard_ms if beacon else None,
            last_relayed_ms=now_ms,
        )
    )


async def update_digipeater_position(db: AsyncSession, station: dict, now_ms: int) -> None:
    """Move a known digipeater to the position it just beaconed; other stations are ignored."""
    digipeater = (
        await db.execute(select(AprsDigipeater).where(AprsDigipeater.callsign == station["callsign"].upper()))
    ).scalar_one_or_none()
    if digipeater is None:
        return
    digipeater.latitude = station["latitude"]
    digipeater.longitude = station["longitude"]
    digipeater.position_ms = now_ms


async def routes_by_callsign(db: AsyncSession, cutoff: int, now_ms: int) -> dict[str, list[dict]]:
    """Every station's routes heard since ``cutoff``, newest first, by callsign.

    Each hop carries its digipeater's last known position, or None for both
    coordinates when it is unknown, too old, or the hop didn't identify itself.
    """
    rows = (
        (
            await db.execute(
                select(AprsStationRoute)
                .where(AprsStationRoute.last_heard_ms >= cutoff)
                .order_by(AprsStationRoute.last_heard_ms.desc(), AprsStationRoute.id.desc())
            )
        )
        .scalars()
        .all()
    )
    if not rows:
        return {}
    positions = {
        digipeater.callsign: digipeater
        for digipeater in (
            await db.execute(
                select(AprsDigipeater).where(AprsDigipeater.position_ms >= now_ms - DIGIPEATER_RETENTION_MS)
            )
        )
        .scalars()
        .all()
    }

    def _placed(hop: dict) -> dict:
        digipeater = positions.get(hop["callsign"])
        return {
            **hop,
            "latitude": digipeater.latitude if digipeater else None,
            "longitude": digipeater.longitude if digipeater else None,
        }

    routes: dict[str, list[dict]] = {}
    for row in rows:
        station_routes = routes.setdefault(row.callsign, [])
        if len(station_routes) < MAX_ROUTES_PER_STATION:
            station_routes.append(
                {
                    "path": row.path,
                    "hops": [_placed(hop) for hop in json.loads(row.hops)],
                    "last_heard_ms": row.last_heard_ms,
                }
            )
    return routes


async def cleanup_expired_routes(db: AsyncSession, cutoff: int, now_ms: int) -> int:
    """Delete routes not heard since ``cutoff``, and digipeaters whose position is
    older than :data:`DIGIPEATER_RETENTION_MS` (or that never sent one and last
    relayed that long ago). Returns the number of rows removed."""
    routes = await db.execute(delete(AprsStationRoute).where(AprsStationRoute.last_heard_ms < cutoff))
    digipeaters = await db.execute(
        delete(AprsDigipeater).where(
            func.coalesce(AprsDigipeater.position_ms, AprsDigipeater.last_relayed_ms) < now_ms - DIGIPEATER_RETENTION_MS
        )
    )
    return (routes.rowcount or 0) + (digipeaters.rowcount or 0)
