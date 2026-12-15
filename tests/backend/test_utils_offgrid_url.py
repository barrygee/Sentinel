"""
tests/backend/test_utils_offgrid_url.py

Tests for backend/utils.py::resolve_offgrid_url.

AIR has no data source field in Settings: it reads the bundled `adsb-decoder`
sidecar, supplied as ``offgrid_default``. A value stored in the config database
must still win, and a caller that passes no default gets ``None`` when nothing
is stored.
"""

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from backend.config import settings
from backend.db_helpers import upsert_setting
from backend.models import UserSettings
from backend.platform import settings_client as settings_client_module
from backend.utils import resolve_offgrid_url

DECODER = "http://adsb-decoder:8080/data/aircraft.json"
STORED = "http://other.box:8090/data/aircraft.json"


@pytest.fixture
async def db(test_engine, db_setup):
    factory = sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False
    )
    async with factory() as session:
        yield session


class TestOffgridDefault:
    async def test_is_used_when_nothing_is_stored(self, db):
        assert await resolve_offgrid_url("air", db, offgrid_default=DECODER) == DECODER

    async def test_fills_in_for_the_seeded_empty_url(self, db):
        # default_config.json seeds air.offgridDataSourceURL as {"url": ""}.
        await upsert_setting(db, "air", "offgridDataSourceURL", {"url": ""})
        assert await resolve_offgrid_url("air", db, offgrid_default=DECODER) == DECODER

    async def test_a_stored_url_object_wins(self, db):
        await upsert_setting(db, "air", "offgridDataSourceURL", {"url": STORED})
        assert await resolve_offgrid_url("air", db, offgrid_default=DECODER) == STORED

    async def test_a_stored_plain_string_wins(self, db):
        await upsert_setting(db, "air", "offgridDataSourceURL", STORED)
        assert await resolve_offgrid_url("air", db, offgrid_default=DECODER) == STORED

    async def test_a_placeholder_default_is_ignored(self, db):
        url = await resolve_offgrid_url("air", db, offgrid_default="http://localhost")
        assert url is None

    async def test_without_a_default_nothing_stored_means_none(self, db):
        assert await resolve_offgrid_url("air", db) is None

    async def test_a_value_stored_as_bare_text_is_used_as_is(self, db):
        # Rows written before every value was JSON-encoded hold the bare URL.
        db.add(
            UserSettings(
                namespace="air", key="offgridDataSourceURL", value=STORED, updated_at=0
            )
        )
        await db.commit()
        assert await resolve_offgrid_url("air", db, offgrid_default=DECODER) == STORED


class TestRemoteSettings:
    """A section in its own container has no user_settings table: the same
    resolution runs on the namespace core returns over HTTP (P6)."""

    @pytest.fixture
    def core_settings(self, monkeypatch):
        namespaces: dict[str, dict] = {}
        requested: list[str] = []
        real_client = httpx.AsyncClient

        def answer(request: httpx.Request) -> httpx.Response:
            namespace = request.url.path.rsplit("/", 1)[-1]
            requested.append(namespace)
            return httpx.Response(200, json=namespaces.get(namespace, {}))

        monkeypatch.setattr(settings, "sentinel_core_url", "http://core.test:8000")
        monkeypatch.setattr(
            settings_client_module.httpx,
            "AsyncClient",
            lambda **options: real_client(
                transport=httpx.MockTransport(answer), **options
            ),
        )
        namespaces["requested"] = requested  # type: ignore[assignment]  # test-only record
        return namespaces

    async def test_reads_the_stored_url_from_core_in_one_request(self, core_settings):
        core_settings["air"] = {"offgridDataSourceURL": {"url": STORED}}

        url = await resolve_offgrid_url("air", None, offgrid_default=DECODER)

        assert url == STORED
        assert core_settings["requested"] == ["air"]

    async def test_unset_falls_back_to_the_default(self, core_settings):
        url = await resolve_offgrid_url("air", None, offgrid_default=DECODER)
        assert url == DECODER
