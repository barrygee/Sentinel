"""
services/sections/sea/backend/tests/test_vessel_upkeep.py

The background upkeep of the vessel store (sentinel_sea/services/vessel_upkeep.py).
Pinned:
  * start restores the last snapshot, and a failed restore doesn't stop Sea starting;
  * a tick drops ships past their retention and saves only when a save is due;
  * a failed tick or save is logged and the loop carries on;
  * stop ends the loop and saves the final picture.
"""

from __future__ import annotations

import asyncio
import logging
from unittest.mock import AsyncMock

import pytest
from backend.config import settings
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from sentinel_sea.services import ais_store, vessel_upkeep
from sentinel_sea.services.vessel_upkeep import VesselUpkeep

MMSI = "232012345"


@pytest.fixture(autouse=True)
def store(test_engine, db_setup, monkeypatch) -> ais_store.AisVesselStore:
    """An empty process-wide store, saving to the in-memory test database."""
    factory = sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)
    monkeypatch.setattr(ais_store, "AsyncSessionLocal", factory)
    fresh_store = ais_store.AisVesselStore()
    monkeypatch.setattr(ais_store, "store", fresh_store)
    return fresh_store


def hear_vessel(store: ais_store.AisVesselStore, heard_ms: int) -> None:
    store.ingest_envelope(
        {
            "MessageType": "PositionReport",
            "MetaData": {"MMSI": MMSI, "latitude": 51.0, "longitude": 1.0},
            "Message": {"PositionReport": {"Sog": 5.0}},
        },
        heard_ms,
    )


async def saved_vessel_count() -> int:
    return await ais_store.AisVesselStore().load_snapshot(ais_store.now_ms())


async def wait_until(condition) -> None:
    async with asyncio.timeout(2):
        while not condition():
            await asyncio.sleep(0.005)


class TestStart:
    async def test_restores_the_last_snapshot(self, store, monkeypatch, caplog):
        hear_vessel(store, ais_store.now_ms())
        await store.persist_snapshot()
        restarted_store = ais_store.AisVesselStore()
        monkeypatch.setattr(ais_store, "store", restarted_store)
        upkeep = VesselUpkeep()

        with caplog.at_level(logging.INFO, logger=vessel_upkeep.__name__):
            await upkeep.start()
        await upkeep.stop()

        assert restarted_store.get(MMSI) is not None
        assert "restored 1 vessels" in caplog.text

    async def test_a_failed_restore_is_logged_and_the_tick_still_starts(self, store, monkeypatch, caplog):
        monkeypatch.setattr(store, "load_snapshot", AsyncMock(side_effect=RuntimeError("disk gone")))
        upkeep = VesselUpkeep()

        await upkeep.start()
        try:
            assert "could not restore the vessel snapshot" in caplog.text
            assert upkeep._tick_task is not None and not upkeep._tick_task.done()
        finally:
            await upkeep.stop()

    async def test_a_second_start_keeps_the_one_tick(self):
        upkeep = VesselUpkeep()
        await upkeep.start()
        first_task = upkeep._tick_task
        try:
            await upkeep.start()
            assert upkeep._tick_task is first_task
        finally:
            await upkeep.stop()


class TestRunOnce:
    async def test_drops_only_ships_past_their_retention(self, store, monkeypatch):
        heard_ms = 1_000_000_000_000
        hear_vessel(store, heard_ms)
        upkeep = VesselUpkeep()

        monkeypatch.setattr(vessel_upkeep, "now_ms", lambda: heard_ms + settings.sea_ais_stale_ms)
        await upkeep.run_once()
        assert store.get(MMSI) is not None

        monkeypatch.setattr(vessel_upkeep, "now_ms", lambda: heard_ms + settings.sea_ais_stale_ms + 1)
        await upkeep.run_once()
        assert store.get(MMSI) is None

    async def test_saves_at_once_then_only_when_the_interval_has_passed(self, store, monkeypatch):
        persist = AsyncMock(return_value=0)
        monkeypatch.setattr(store, "persist_snapshot", persist)
        start_ms = 1_000_000_000_000
        upkeep = VesselUpkeep()

        saves_after_each_tick = []
        for elapsed_ms in (0, settings.sea_ais_snapshot_persist_ms - 1, settings.sea_ais_snapshot_persist_ms):
            monkeypatch.setattr(vessel_upkeep, "now_ms", lambda elapsed_ms=elapsed_ms: start_ms + elapsed_ms)
            await upkeep.run_once()
            saves_after_each_tick.append(persist.await_count)

        assert saves_after_each_tick == [1, 1, 2]
        persist.assert_awaited_with(force=False)

    async def test_a_due_save_reaches_the_database(self, store):
        hear_vessel(store, ais_store.now_ms())
        await VesselUpkeep().run_once()
        assert await saved_vessel_count() == 1

    async def test_a_failed_save_is_logged_not_raised(self, store, monkeypatch, caplog):
        monkeypatch.setattr(store, "persist_snapshot", AsyncMock(side_effect=RuntimeError("locked")))
        await VesselUpkeep().run_once()
        assert "could not save the vessel snapshot" in caplog.text


class TestTickLoop:
    async def test_a_failed_tick_is_logged_and_the_loop_carries_on(self, store, monkeypatch, caplog):
        monkeypatch.setattr(settings, "sea_ais_tick_ms", 1)
        prune_calls = []

        def failing_first_prune(current_ms: int) -> int:
            prune_calls.append(current_ms)
            if len(prune_calls) == 1:
                raise RuntimeError("bad row")
            return 0

        monkeypatch.setattr(store, "prune", failing_first_prune)
        upkeep = VesselUpkeep()
        await upkeep.start()
        try:
            await wait_until(lambda: len(prune_calls) >= 2)
        finally:
            await upkeep.stop()
        assert "vessel upkeep tick failed" in caplog.text


class TestStop:
    async def test_saves_the_final_picture_and_ends_the_tick(self, store):
        upkeep = VesselUpkeep()
        await upkeep.start()
        await asyncio.sleep(0)
        tick_task = upkeep._tick_task
        hear_vessel(store, ais_store.now_ms())

        await upkeep.stop()

        assert tick_task.cancelled()
        assert upkeep._tick_task is None
        assert await saved_vessel_count() == 1

    async def test_forces_a_full_save_without_having_started(self, store, monkeypatch):
        persist = AsyncMock(return_value=0)
        monkeypatch.setattr(store, "persist_snapshot", persist)
        await VesselUpkeep().stop()
        persist.assert_awaited_once_with(force=True)
