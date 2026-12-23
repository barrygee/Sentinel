"""Tests for what is left of terrain downloads after their removal.

- create_tables() drops `offline_map_region.include_terrain` from a database an
  earlier version made. The column is NOT NULL with no database default, so
  leaving it would break every new region download.
- The job runner's startup sweep deletes `<id>.terrain.pmtiles` archives and
  corrects their regions' stored sizes.
- The API ignores `include_terrain` from a browser tab still running the
  previous page, and keeps the empty size table that page reads.
"""

from __future__ import annotations

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend import database
from backend.services.offline_map import job_runner as job_runner_module
from backend.services.offline_map import region_repository
from tests.backend.offline_map_test_helpers import (
    reset_job_runner_singleton,
    reset_tile_tier_resolver_singleton,
)


def _new_region_request(**overrides) -> region_repository.NewRegionRequest:
    fields = {
        "label": "Lake District",
        "west": -3.5,
        "south": 54.3,
        "east": -2.9,
        "north": 54.7,
        "max_zoom": 8,
        "include_basemap": True,
        "bytes_estimated": 1000,
        "tiles_estimated": 10,
        "source_url": "https://build.protomaps.com/20260101.pmtiles",
    }
    return region_repository.NewRegionRequest(**{**fields, **overrides})


class TestIncludeTerrainColumn:
    @pytest.fixture()
    async def file_engine(self, tmp_path, monkeypatch):
        engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'old.db'}")
        monkeypatch.setattr(database, "engine", engine)
        yield engine
        await engine.dispose()

    async def _column_names(self, engine) -> set[str]:
        async with engine.connect() as connection:
            columns = await connection.execute(
                text("PRAGMA table_info(offline_map_region)")
            )
            return {column["name"] for column in columns.mappings()}

    async def _restore_the_old_table(self, engine) -> None:
        """Rebuild the region table as the earlier version declared it, holding one region."""
        async with engine.begin() as connection:
            table_sql = (
                await connection.execute(
                    text(
                        "SELECT sql FROM sqlite_master WHERE name = 'offline_map_region'"
                    )
                )
            ).scalar_one()
            old_table_sql = table_sql.replace(
                "\tstatus TEXT", "\tinclude_terrain BOOLEAN NOT NULL, \n\tstatus TEXT"
            )
            await connection.execute(text("DROP TABLE offline_map_region"))
            await connection.execute(text(old_table_sql))
            await connection.execute(
                text(
                    "INSERT INTO offline_map_region (id, label, west, south, east, north, max_zoom, "
                    "include_basemap, include_terrain, status, bytes_done, bytes_estimated, "
                    "tiles_estimated, source_url, created_at) VALUES ('old-region', 'Old region', "
                    "0, 0, 1, 1, 8, 1, 1, 'complete', 5, 5, 5, '', 1)"
                )
            )

    async def test_the_column_is_dropped_and_existing_regions_are_kept(
        self, file_engine
    ):
        await database.create_tables()
        await self._restore_the_old_table(file_engine)
        assert "include_terrain" in await self._column_names(file_engine)

        await database.create_tables()

        assert "include_terrain" not in await self._column_names(file_engine)
        factory = sessionmaker(
            bind=file_engine, class_=AsyncSession, expire_on_commit=False
        )
        async with factory() as session:
            # Inserting is what the leftover NOT NULL column would have broken.
            await region_repository.create_region(session, _new_region_request())
            regions = await region_repository.list_regions(session)
        assert {region.label for region in regions} == {"Old region", "Lake District"}

    async def test_starting_again_without_the_column_changes_nothing(self, file_engine):
        await database.create_tables()
        columns_before = await self._column_names(file_engine)
        await database.create_tables()
        assert await self._column_names(file_engine) == columns_before


class TestLeftoverTerrainArchives:
    @pytest.fixture()
    def session_factory(self, test_engine, db_setup, monkeypatch, tmp_path):
        factory = sessionmaker(
            bind=test_engine, class_=AsyncSession, expire_on_commit=False
        )
        monkeypatch.setattr(job_runner_module, "AsyncSessionLocal", factory)
        monkeypatch.setattr(
            job_runner_module, "resolved_offline_tiles_dir", lambda: tmp_path
        )
        reset_job_runner_singleton()
        reset_tile_tier_resolver_singleton()
        yield factory
        reset_job_runner_singleton()
        reset_tile_tier_resolver_singleton()

    async def _completed_region(self, session_factory, **overrides) -> str:
        async with session_factory() as session:
            region = await region_repository.create_region(
                session, _new_region_request(**overrides)
            )
            await region_repository.update_region(
                session, region.id, status="complete", bytes_done=900, size_bytes=900
            )
        return region.id

    async def _sizes(self, session_factory, region_id) -> tuple[int, int]:
        async with session_factory() as session:
            region = await region_repository.get_region(session, region_id)
        return region.bytes_done, region.size_bytes

    async def test_the_terrain_archive_goes_and_the_basemap_and_its_size_stay(
        self, session_factory, tmp_path
    ):
        region_id = await self._completed_region(session_factory)
        basemap_archive = tmp_path / f"{region_id}.pmtiles"
        basemap_archive.write_bytes(b"b" * 300)
        terrain_archive = tmp_path / f"{region_id}.terrain.pmtiles"
        terrain_archive.write_bytes(b"t" * 600)

        await job_runner_module.runner._sweep_orphaned_files()

        assert not terrain_archive.exists()
        assert basemap_archive.exists()
        assert await self._sizes(session_factory, region_id) == (300, 300)

    async def test_a_terrain_only_region_is_kept_with_nothing_on_disk(
        self, session_factory, tmp_path
    ):
        region_id = await self._completed_region(session_factory, include_basemap=False)
        terrain_archive = tmp_path / f"{region_id}.terrain.pmtiles"
        terrain_archive.write_bytes(b"t" * 900)

        await job_runner_module.runner._sweep_orphaned_files()

        assert not terrain_archive.exists()
        assert await self._sizes(session_factory, region_id) == (0, 0)

    async def test_a_region_without_a_terrain_archive_keeps_its_stored_size(
        self, session_factory, tmp_path
    ):
        region_id = await self._completed_region(session_factory)
        (tmp_path / f"{region_id}.pmtiles").write_bytes(b"b" * 300)

        await job_runner_module.runner._sweep_orphaned_files()

        assert await self._sizes(session_factory, region_id) == (900, 900)


class TestRequestsFromThePreviousPage:
    AREA = {
        "west": -3.5,
        "south": 54.3,
        "east": -2.9,
        "north": 54.7,
        "max_zoom": 8,
        "include_basemap": True,
    }

    def test_include_terrain_is_ignored(self, client):
        without_flag = client.post("/api/offline-map/estimate", json=self.AREA)
        with_flag = client.post(
            "/api/offline-map/estimate", json={**self.AREA, "include_terrain": True}
        )
        assert with_flag.status_code == 200
        assert with_flag.json()["total_bytes"] == without_flag.json()["total_bytes"]

    def test_terrain_alone_is_refused(self, client):
        response = client.post(
            "/api/offline-map/estimate",
            json={**self.AREA, "include_basemap": False, "include_terrain": True},
        )
        assert response.status_code == 422

    def test_the_status_still_has_an_empty_terrain_size_table(self, client):
        status = client.get("/api/offline-map/status").json()
        assert status["avg_tile_bytes"]["terrain"] == {}
