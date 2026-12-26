"""Configuration, seeding and schema for the UK repeater directory.

Three small surfaces the feature added or changed, each of which silently breaks
the Comms repeater layer if it drifts:

* `backend/config.py` — the upstream URL and timeout of an update the
  operator asks for.
* `backend/default_config.json` + `seed_default_settings()` — the Comms repeater
  defaults a fresh install gets.
* `backend/models.py` — the `repeater_cache` table the service writes through.
"""

from __future__ import annotations

import json

import pytest
from sqlalchemy import inspect, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from backend import database as database_module
from backend.config import settings
from backend.models import UserSettings
from sentinel_comms.models import RepeaterCache

@pytest.fixture()
def session_factory(test_engine, db_setup, monkeypatch):
    """Point the module-level session factory at the per-test in-memory engine."""
    factory = sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False
    )
    monkeypatch.setattr(database_module, "AsyncSessionLocal", factory)
    return factory


async def _add_setting(factory, namespace: str, key: str, value: object) -> None:
    async with factory() as session:
        session.add(
            UserSettings(
                namespace=namespace, key=key, value=json.dumps(value), updated_at=1
            )
        )
        await session.commit()


async def _stored_setting(factory, namespace: str, key: str):
    async with factory() as session:
        row = (
            await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == namespace, UserSettings.key == key
                )
            )
        ).scalar_one_or_none()
        return None if row is None else json.loads(row.value)


class TestRepeaterSettings:
    def test_upstream_url_points_at_the_etcc_export(self):
        assert (
            settings.repeaters_upstream_url == "https://ukrepeater.net/csvcreate8.php"
        )

    def test_fetch_timeout_is_positive_and_finite(self):
        assert 0 < settings.repeaters_fetch_timeout_s < 120

    def test_the_upstream_url_is_overridable_from_the_environment(self, monkeypatch):
        from backend.config import Settings

        monkeypatch.setenv("REPEATERS_UPSTREAM_URL", "http://nas.local/repeaters.csv")
        overridden = Settings()
        assert overridden.repeaters_upstream_url == "http://nas.local/repeaters.csv"


class TestDefaultConfigRepeaterEntries:
    @pytest.fixture()
    def comms_defaults(self) -> dict:
        defaults = {
            (namespace, key): value
            for namespace, key, value in database_module._build_default_settings()
        }
        return {
            key: value
            for (namespace, key), value in defaults.items()
            if namespace == "comms"
        }

    def test_repeaters_are_a_default_comms_layer(self, comms_defaults):
        assert "repeaters" in comms_defaults["defaultLayers"]

    def test_repeater_filters_default_to_everything(self, comms_defaults):
        assert comms_defaults["repeaterFilters"] == {
            "bands": [],
            "modes": [],
            "status": "all",
        }

    def test_repeater_label_fields_default_to_the_identifying_trio(self, comms_defaults):
        label_fields = comms_defaults["repeaterLabelFields"]
        assert [name for name, enabled in label_fields.items() if enabled] == [
            "symbol",
            "callsign",
            "band",
        ]

    def test_every_repeater_label_field_is_a_boolean(self, comms_defaults):
        # The Settings control renders one checkbox per entry; a non-boolean
        # would render an unusable control.
        assert all(
            isinstance(enabled, bool)
            for enabled in comms_defaults["repeaterLabelFields"].values()
        )

    def test_mesh_label_fields_default_to_symbol_and_name(self, comms_defaults):
        assert comms_defaults["meshLabelFields"] == {
            "symbol": True,
            "name": True,
            "role": False,
            "heard": False,
            "key": False,
            "position": False,
        }

    def test_no_aprs_radio_is_designated_by_default(self, comms_defaults):
        assert comms_defaults["aprsSdrRadioId"] is None


class TestSeedDefaultSettings:
    async def test_seeds_the_repeater_defaults_on_a_fresh_install(
        self, session_factory
    ):
        await database_module.seed_default_settings()
        assert await _stored_setting(session_factory, "comms", "repeaterFilters") == {
            "bands": [],
            "modes": [],
            "status": "all",
        }
        label_fields = await _stored_setting(
            session_factory, "comms", "repeaterLabelFields"
        )
        assert label_fields["callsign"] is True

    async def test_does_not_overwrite_a_customised_repeater_setting(
        self, session_factory
    ):
        customised = {"bands": ["2M"], "modes": ["A"], "status": "OPERATIONAL"}
        await _add_setting(session_factory, "comms", "repeaterFilters", customised)
        await database_module.seed_default_settings()
        assert (
            await _stored_setting(session_factory, "comms", "repeaterFilters")
            == customised
        )

    async def test_is_idempotent_across_startups(self, session_factory):
        await database_module.seed_default_settings()
        await database_module.seed_default_settings()
        assert (
            await _stored_setting(session_factory, "comms", "repeaterFilters")
            is not None
        )


class TestRepeaterCacheModel:
    async def test_table_is_created_from_the_orm_models(self, test_engine, db_setup):
        async with test_engine.connect() as connection:
            table_names = await connection.run_sync(
                lambda sync: inspect(sync).get_table_names()
            )
        assert "repeater_cache" in table_names

    async def test_columns_match_what_the_service_writes(self, test_engine, db_setup):
        async with test_engine.connect() as connection:
            columns = await connection.run_sync(
                lambda sync: {
                    column["name"]: column
                    for column in inspect(sync).get_columns("repeater_cache")
                }
            )
        assert set(columns) == {
            "id",
            "cache_key",
            "payload",
            "fetched_at",
        }
        assert all(
            not columns[name]["nullable"]
            for name in ("cache_key", "payload", "fetched_at")
        )

    async def test_cache_key_is_unique_so_one_row_per_source(
        self, test_engine, db_setup
    ):
        from sqlalchemy.exc import IntegrityError

        factory = sessionmaker(
            bind=test_engine, class_=AsyncSession, expire_on_commit=False
        )
        async with factory() as session:
            session.add(RepeaterCache(cache_key="uk", payload="[]", fetched_at=1))
            await session.commit()
        async with factory() as session:
            session.add(RepeaterCache(cache_key="uk", payload="[]", fetched_at=3))
            with pytest.raises(IntegrityError):
                await session.commit()
