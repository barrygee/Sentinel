"""Stored routes and digipeater positions (``sentinel_comms.services.aprs_routes``),
through the store's own entry points: event in, map snapshot out."""

import pytest
from backend.config import settings
from backend.database import Base
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from sentinel_comms.models import AprsDigipeater, AprsStationRoute
from sentinel_comms.services import aprs_store
from sentinel_comms.services.aprs_routes import DIGIPEATER_RETENTION_MS, MAX_ROUTES_PER_STATION

NOW = 100_000_000


@pytest.fixture()
async def session_factory(monkeypatch):
    """Per-test in-memory DB; redirect the store's AsyncSessionLocal at it."""
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    monkeypatch.setattr(aprs_store, "AsyncSessionLocal", factory)
    yield factory
    await engine.dispose()


async def _hear(callsign: str, path: str = "", *, at: int = NOW, latitude: float = 51.5, **fields) -> None:
    """Store a position packet from ``callsign`` heard over ``path``."""
    raw = f"{callsign}>APRS{',' + path if path else ''}:!x"
    event = {"from": callsign, "latitude": latitude, "longitude": -0.5, "raw": raw, **fields}
    await aprs_store.store_event(event, at)


async def _routes(callsign: str, *, at: int = NOW) -> list[dict]:
    stations = (await aprs_store.get_snapshot(at))["stations"]
    return next(station["routes"] for station in stations if station["callsign"] == callsign)


async def _count(session_factory, model) -> int:
    async with session_factory() as session:
        return len((await session.execute(select(model))).scalars().all())


async def test_direct_and_relayed_copies_are_both_kept_newest_first(session_factory):
    await _hear("M0ABC", "WIDE1-1")
    await _hear("M0ABC", "MB7UAA*", at=NOW + 1)
    assert await _routes("M0ABC", at=NOW + 1) == [
        {
            "path": "MB7UAA*",
            "hops": [{"callsign": "MB7UAA", "gateway": False, "latitude": None, "longitude": None}],
            "last_heard_ms": NOW + 1,
        },
        {"path": "WIDE1-1", "hops": [], "last_heard_ms": NOW},
    ]


async def test_a_repeated_route_only_refreshes_when_it_was_heard(session_factory):
    await _hear("M0ABC", "MB7UAA*")
    await _hear("M0ABC", "MB7UAA*", at=NOW + 5)
    assert [route["last_heard_ms"] for route in await _routes("M0ABC", at=NOW + 5)] == [NOW + 5]
    assert await _count(session_factory, AprsDigipeater) == 1


async def test_only_the_newest_routes_are_returned(session_factory):
    for offset in range(MAX_ROUTES_PER_STATION + 2):
        await _hear("M0ABC", f"M{offset}DIG*", at=NOW + offset)
    paths = [route["path"] for route in await _routes("M0ABC", at=NOW + 10)]
    assert paths == ["M6DIG*", "M5DIG*", "M4DIG*", "M3DIG*", "M2DIG*"]


async def test_a_digipeater_heard_before_it_relayed_is_placed(session_factory):
    await _hear("MB7UAA", latitude=52.0)
    await _hear("M0ABC", "MB7UAA*")
    [route] = await _routes("M0ABC")
    assert (route["hops"][0]["latitude"], route["hops"][0]["longitude"]) == (52.0, -0.5)


async def test_a_digipeater_that_beacons_after_relaying_is_placed(session_factory):
    await _hear("M0ABC", "MB7UAA*")
    await _hear("MB7UAA", latitude=53.0)
    assert (await _routes("M0ABC"))[0]["hops"][0]["latitude"] == 53.0


async def test_an_unnamed_relay_has_no_position(session_factory):
    await _hear("M0ABC", "WIDE1*")
    [route] = await _routes("M0ABC")
    assert route["hops"] == [{"callsign": None, "gateway": False, "latitude": None, "longitude": None}]
    assert await _count(session_factory, AprsDigipeater) == 0


async def test_stations_that_do_not_relay_are_not_remembered(session_factory):
    await _hear("M0ABC")
    assert await _count(session_factory, AprsDigipeater) == 0


async def test_a_digipeater_outlives_station_retention_but_not_a_day(session_factory):
    await _hear("MB7UAA", latitude=52.0)
    await _hear("M0ABC", "MB7UAA*")
    for later, expected in ((DIGIPEATER_RETENTION_MS, 52.0), (DIGIPEATER_RETENTION_MS + 1, None)):
        await _hear("M0ABC", "MB7UAA*", at=NOW + later)
        [route] = await _routes("M0ABC", at=NOW + later)
        assert route["hops"][0]["latitude"] == expected


async def test_an_object_carries_its_owners_routes(session_factory):
    await _hear("G4OBJ", "MB7UAA*", format="object", object_name="RALLY", alive=True)
    [placed] = (await aprs_store.get_snapshot(NOW))["objects"]
    assert [route["path"] for route in placed["routes"]] == ["MB7UAA*"]


async def test_a_station_whose_event_has_no_raw_packet_has_no_routes(session_factory):
    await _hear("M0ABC", raw=None)
    assert await _routes("M0ABC") == []


async def test_cleanup_drops_old_routes_then_day_old_digipeaters(session_factory):
    await _hear("MB7UAA")
    await _hear("M0ABC", "MB7UAA*")
    await _hear("M0ABC", "MB7UZZ*")  # never says where it is
    expired = NOW + settings.aprs_station_ttl_ms + 1
    # Two stations and three routes go; both digipeaters stay.
    assert await aprs_store.cleanup_expired(expired) == 5
    assert await _count(session_factory, AprsStationRoute) == 0
    assert await _count(session_factory, AprsDigipeater) == 2
    assert await aprs_store.cleanup_expired(NOW + DIGIPEATER_RETENTION_MS) == 0
    assert await aprs_store.cleanup_expired(NOW + DIGIPEATER_RETENTION_MS + 1) == 2


async def test_cleanup_drops_an_old_position_even_while_the_digipeater_relays(session_factory):
    await _hear("MB7UAA")
    await _hear("M0ABC", "MB7UAA*")
    later = NOW + DIGIPEATER_RETENTION_MS + 1
    await _hear("M0ABC", "MB7UAA*", at=later)
    await aprs_store.cleanup_expired(later)
    assert await _count(session_factory, AprsDigipeater) == 0
