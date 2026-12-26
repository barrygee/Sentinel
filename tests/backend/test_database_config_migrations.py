"""Tests for the config-related startup steps in backend/database.py.

- is_removed_setting(): what config imports must skip so they can't bring back
  a setting prune_removed_settings() deleted.
- seed_default_settings(): carries the legacy `app.lightMapTheme` flag onto
  `app.mapTheme`, and seeds `comms.aprsChannelHz` from the configured default.
- default_config.json: holds every setting the Settings panel offers.

The startup steps open their own sessions from the module-level
AsyncSessionLocal, so each test points that factory at the in-memory engine.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from backend import database as db
from backend.config import settings
from backend.models import UserSettings
from backend.services import app_config


@pytest.fixture()
def session_factory(test_engine, db_setup, monkeypatch):
    factory = sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False
    )
    monkeypatch.setattr(db, "AsyncSessionLocal", factory)
    return factory


async def _add(factory, rows: list[tuple[str, str, str]]) -> None:
    """Insert rows whose values are given as raw stored text."""
    async with factory() as session:
        for namespace, key, value_text in rows:
            session.add(
                UserSettings(
                    namespace=namespace, key=key, value=value_text, updated_at=1
                )
            )
        await session.commit()


async def _stored(factory) -> dict[tuple[str, str], tuple[str, int]]:
    async with factory() as session:
        rows = (await session.execute(select(UserSettings))).scalars().all()
        return {(row.namespace, row.key): (row.value, row.updated_at) for row in rows}


class TestIsRemovedSetting:
    def test_matches_a_removed_key(self):
        assert db.is_removed_setting("app", "connectivityProbeUrl") is True

    def test_matches_a_removed_key_prefix(self):
        assert db.is_removed_setting("comms", "feedCredential:42") is True

    def test_does_not_match_a_live_setting(self):
        assert db.is_removed_setting("app", "mapTheme") is False

    @pytest.mark.parametrize("namespace", ["air", "sea", "comms", "space"])
    @pytest.mark.parametrize("key", ["historyEnabled", "historyRetentionDays"])
    def test_movement_history_settings_are_removed(self, namespace, key):
        assert db.is_removed_setting(namespace, key) is True

    def test_a_near_miss_of_a_history_key_is_live(self):
        assert db.is_removed_setting("air", "history") is False
        assert db.is_removed_setting("sdr", "historyEnabled") is False

    def test_does_not_match_a_prefix_in_another_namespace(self):
        assert db.is_removed_setting("sea", "feedCredential:42") is False

    @pytest.mark.parametrize("key", ["enabled", "layers", "satellites"])
    def test_the_removed_globe_sections_settings_are_removed(self, key):
        assert db.is_removed_setting("globe", key) is True

    def test_the_same_key_in_a_live_section_is_still_live(self):
        # Only the GLOBE namespace went: every section keeps its own `enabled`.
        assert db.is_removed_setting("space", "enabled") is False
        assert db.is_removed_setting("air", "layers") is False


class TestPruneRemovedSettings:
    async def test_deletes_the_globe_sections_rows_and_keeps_live_ones(
        self, session_factory
    ):
        await _add(
            session_factory,
            [
                ("globe", "enabled", "true"),
                ("globe", "layers", '{"air": true, "space": false}'),
                ("globe", "satellites", '["25544"]'),
                ("space", "enabled", "true"),
            ],
        )
        await db.prune_removed_settings()
        stored = await _stored(session_factory)
        assert not [row for row in stored if row[0] == "globe"]
        assert stored[("space", "enabled")] == ("true", 1)

    async def test_with_nothing_to_prune_changes_nothing(self, session_factory):
        await _add(session_factory, [("space", "enabled", "true")])
        await db.prune_removed_settings()
        assert await _stored(session_factory) == {("space", "enabled"): ("true", 1)}


class TestLegacyMapThemeMigration:
    async def test_a_light_flag_becomes_the_light_map_theme(self, session_factory):
        await _add(session_factory, [("app", "lightMapTheme", "true")])
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("app", "mapTheme")][0] == '"light"'
        assert ("app", "lightMapTheme") not in stored

    async def test_a_dark_flag_becomes_the_dark_map_theme(self, session_factory):
        await _add(session_factory, [("app", "lightMapTheme", "false")])
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("app", "mapTheme")][0] == '"dark"'

    async def test_an_unreadable_flag_becomes_dark(self, session_factory):
        await _add(session_factory, [("app", "lightMapTheme", "{broken")])
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("app", "mapTheme")][0] == '"dark"'

    async def test_an_existing_map_theme_wins_and_the_flag_is_dropped(
        self, session_factory
    ):
        await _add(
            session_factory,
            [("app", "lightMapTheme", "true"), ("app", "mapTheme", '"dark"')],
        )
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("app", "mapTheme")][0] == '"dark"'
        assert ("app", "lightMapTheme") not in stored

    async def test_a_fresh_install_seeds_the_mint_map_theme(self, session_factory):
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("app", "mapTheme")][0] == '"mint"'


class TestRetiredColourMapThemeMigration:
    """COLOUR was renamed LIGHT (the old light map removed): a saved "colour"
    is today's LIGHT map, and must not fall back to dark."""

    async def test_colour_becomes_light(self, session_factory):
        await _add(session_factory, [("app", "mapTheme", '"colour"')])
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("app", "mapTheme")][0] == '"light"'

    @pytest.mark.parametrize("value", ['"light"', '"dark"'])
    async def test_other_choices_are_left_alone(self, session_factory, value):
        await _add(session_factory, [("app", "mapTheme", value)])
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("app", "mapTheme")][0] == value

    async def test_only_the_app_map_theme_is_rewritten(self, session_factory):
        await _add(
            session_factory,
            [("space", "mapTheme", '"colour"'), ("app", "mapTheme", '"dark"')],
        )
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("space", "mapTheme")][0] == '"colour"'
        assert stored[("app", "mapTheme")][0] == '"dark"'

    async def test_it_is_idempotent(self, session_factory):
        await _add(session_factory, [("app", "mapTheme", '"colour"')])
        await db.seed_default_settings()
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("app", "mapTheme")][0] == '"light"'


class TestSeededDefaults:
    async def test_aprs_channel_is_seeded_from_the_configured_default(
        self, session_factory, monkeypatch
    ):
        monkeypatch.setattr(settings, "aprs_channel_hz", 144_390_000)
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("comms", "aprsChannelHz")][
            0
        ] == "144390000"


class TestDefaultConfigJson:
    """default_config.json seeds every setting, so each one is in the live config file."""

    @pytest.fixture()
    def default_config(self) -> dict:
        return json.loads(Path(db._CONFIG_PATH).read_text(encoding="utf-8"))

    @pytest.mark.parametrize(
        ("namespace", "key"),
        [
            ("app", "rangeRingOrigin"),
            ("app", "mapTheme"),
            ("air", "offgridSdrSource"),
            ("air", "mapLayers"),
            ("comms", "aprsChannelHz"),
            ("sdr", "snapToKnown"),
            ("sdr", "displayWaterfallTimestamps"),
            ("sdr", "waterfallTimestampIntervalSec"),
            ("sdr", "resumeDelaySec"),
            ("sdr", "recordRawIq"),
            ("sdr", "aprs_radio_id"),
            ("sdr", "ais_radio_id"),
        ],
    )
    def test_seeds_a_setting_the_settings_panel_offers(
        self, default_config, namespace, key
    ):
        assert key in default_config[namespace]

    def test_stores_no_data_source_mode(self, default_config):
        # Sentinel is off grid only (ADR 0011): there is no mode to choose.
        assert "connectivityMode" not in default_config["app"]
        for section in ("air", "space", "sea", "comms"):
            assert "sourceOverride" not in default_config[section]

    def test_holds_nothing_a_startup_step_would_prune(self, default_config):
        for namespace, entries in default_config.items():
            if isinstance(entries, dict):
                for key in entries:
                    assert not db.is_removed_setting(namespace, key), (
                        f"{namespace}.{key}"
                    )


class TestRenamedNamespaces:
    """The LAND section became COMMS: its stored rows move with their values."""

    async def test_every_row_moves_with_its_value(self, session_factory):
        await _add(
            session_factory,
            [("land", "aprsRetentionMinutes", "17"), ("land", "enabled", "false")],
        )
        await db.migrate_renamed_namespaces()
        assert await _stored(session_factory) == {
            ("comms", "aprsRetentionMinutes"): ("17", 1),
            ("comms", "enabled"): ("false", 1),
        }

    async def test_a_value_already_under_the_new_namespace_wins(self, session_factory):
        await _add(
            session_factory,
            [
                ("land", "enabled", "false"),
                ("land", "aprsRetentionMinutes", "17"),
                ("comms", "enabled", "true"),
            ],
        )
        await db.migrate_renamed_namespaces()
        assert await _stored(session_factory) == {
            ("comms", "enabled"): ("true", 1),
            ("comms", "aprsRetentionMinutes"): ("17", 1),
        }

    async def test_other_sections_are_left_alone(self, session_factory):
        rows = [("air", "enabled", "false"), ("comms", "enabled", "true")]
        await _add(session_factory, rows)
        await db.migrate_renamed_namespaces()
        assert await _stored(session_factory) == {
            ("air", "enabled"): ("false", 1),
            ("comms", "enabled"): ("true", 1),
        }

    async def test_running_it_twice_changes_nothing_more(self, session_factory):
        await _add(session_factory, [("land", "enabled", "false")])
        await db.migrate_renamed_namespaces()
        after_first_run = await _stored(session_factory)
        await db.migrate_renamed_namespaces()
        assert await _stored(session_factory) == after_first_run

    async def test_a_removed_features_old_rows_are_still_pruned(self, session_factory):
        # A stored camera login under the old name must not outlive its feature.
        await _add(session_factory, [("land", "feedCredential:42", '"secret"')])
        await db.migrate_renamed_namespaces()
        await db.prune_removed_settings()
        assert await _stored(session_factory) == {}

    async def test_seeding_afterwards_keeps_the_operators_value(self, session_factory):
        await _add(session_factory, [("land", "aprsRetentionMinutes", "17")])
        await db.migrate_renamed_namespaces()
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("comms", "aprsRetentionMinutes")] == ("17", 1)
        assert not any(namespace == "land" for namespace, _key in stored)


class TestRenamedSettings:
    """A renamed setting keeps the operator's value, in the database and in the
    `air.mapLayers` object alike."""

    async def test_a_saved_value_moves_to_the_new_key(self, session_factory):
        await _add(
            session_factory,
            [
                ("sdr", "showBandPlan", json.dumps(False)),
                ("sdr", "showWaterfallTimestamps", json.dumps(False)),
                ("sdr", "showKnownFreqs", json.dumps(False)),
            ],
        )
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        assert stored[("sdr", "displayBandPlan")][0] == "false"
        assert stored[("sdr", "displayWaterfallTimestamps")][0] == "false"
        assert stored[("sdr", "displayKnownFrequencies")][0] == "false"
        assert ("sdr", "showBandPlan") not in stored
        assert ("sdr", "showWaterfallTimestamps") not in stored
        assert ("sdr", "showKnownFreqs") not in stored

    async def test_a_value_already_under_the_new_key_wins(self, session_factory):
        await _add(
            session_factory,
            [
                ("sdr", "showBandPlan", json.dumps(False)),
                ("sdr", "displayBandPlan", json.dumps(True)),
            ],
        )
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        assert stored[("sdr", "displayBandPlan")][0] == "true"
        assert ("sdr", "showBandPlan") not in stored

    async def test_the_same_key_in_another_namespace_is_left_alone(
        self, session_factory
    ):
        await _add(session_factory, [("air", "showBandPlan", json.dumps(False))])
        await db._migrate_renamed_settings()
        assert ("air", "showBandPlan") in await _stored(session_factory)

    async def test_a_map_layer_keeps_its_value_and_its_neighbours(
        self, session_factory
    ):
        layers = {"altitudeLegend": False, "airports": True}
        await _add(session_factory, [("air", "mapLayers", json.dumps(layers))])
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        assert json.loads(stored[("air", "mapLayers")][0]) == {
            "altitudeColouring": False,
            "airports": True,
        }

    async def test_map_layers_already_renamed_are_not_rewritten(self, session_factory):
        stored_text = '{ "altitudeColouring":   false }'
        await _add(session_factory, [("air", "mapLayers", stored_text)])
        await db._migrate_renamed_settings()
        assert (await _stored(session_factory))[("air", "mapLayers")][0] == stored_text

    @pytest.mark.parametrize("stored_text", ["not json", "[1, 2]"])
    async def test_unusable_map_layers_are_left_as_they_are(
        self, session_factory, stored_text
    ):
        await _add(session_factory, [("air", "mapLayers", stored_text)])
        await db._migrate_renamed_settings()
        assert (await _stored(session_factory))[("air", "mapLayers")][0] == stored_text

    async def test_running_it_twice_changes_nothing_more(self, session_factory):
        await _add(session_factory, [("sdr", "showBandPlan", json.dumps(False))])
        await db._migrate_renamed_settings()
        first_pass = await _stored(session_factory)
        await db._migrate_renamed_settings()
        assert await _stored(session_factory) == first_pass

    async def test_startup_runs_it_before_seeding_the_defaults(self, session_factory):
        await _add(session_factory, [("sdr", "showBandPlan", json.dumps(False))])
        await db.seed_default_settings()
        # Seeded first, the default would have taken the new key's place.
        assert (await _stored(session_factory))[("sdr", "displayBandPlan")][
            0
        ] == "false"

    def test_rename_map_layers_prefers_the_new_key(self):
        layers = {"altitudeLegend": False, "altitudeColouring": True}
        assert db.rename_map_layers(layers) is True
        assert layers == {"altitudeColouring": True}

    def test_rename_map_layers_reports_no_change(self):
        assert db.rename_map_layers({"airports": True}) is False


class TestConvertedSettings:
    """Mesh history was kept in hours and is now kept in minutes: a saved length stays
    as long, in the database and in an older settings file alike."""

    OLD, NEW = ("comms", "meshRetentionHours"), ("comms", "meshRetentionMinutes")

    async def test_a_saved_length_moves_to_the_new_key_in_minutes(
        self, session_factory
    ):
        await _add(session_factory, [(*self.OLD, "6")])
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        assert stored[self.NEW][0] == "360"
        assert self.OLD not in stored

    async def test_a_value_already_under_the_new_key_wins(self, session_factory):
        await _add(session_factory, [(*self.OLD, "6"), (*self.NEW, "15")])
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        assert stored[self.NEW][0] == "15"
        assert self.OLD not in stored

    @pytest.mark.parametrize("stored_value", ["true", "0", "-2", '"six"', "null", "{"])
    async def test_a_value_that_is_no_length_is_dropped(
        self, session_factory, stored_value
    ):
        await _add(session_factory, [(*self.OLD, stored_value)])
        await db._migrate_renamed_settings()
        assert await _stored(session_factory) == {}

    @pytest.mark.parametrize(
        ("comms", "expected"),
        [
            ({"meshRetentionHours": 6}, {"meshRetentionMinutes": 360}),
            (
                {"meshRetentionHours": 6, "meshRetentionMinutes": 15},
                {"meshRetentionMinutes": 15},
            ),
            ({"meshRetentionHours": "six"}, {}),
        ],
    )
    def test_an_older_settings_file_is_read_the_same_way(self, comms, expected):
        config = {"comms": comms}
        app_config._resolve_renamed_settings(config)
        assert config["comms"] == expected


class TestRemovedAppMapLayers:
    """A removed base-map layer's flag (terrain) is dropped from the stored
    `app.mapLayers` object at startup, keeping every other layer's value."""

    async def test_the_terrain_flag_is_dropped_and_the_others_kept(
        self, session_factory
    ):
        layers = {"roads": False, "names": True, "borders": False, "terrain": True}
        await _add(session_factory, [("app", "mapLayers", json.dumps(layers))])
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        assert json.loads(stored[("app", "mapLayers")][0]) == {
            "roads": False,
            "names": True,
            "borders": False,
        }

    async def test_layers_without_a_removed_flag_are_not_rewritten(
        self, session_factory
    ):
        # Odd spacing proves the row was left byte-for-byte, not re-serialised.
        stored_text = '{ "roads":   true }'
        await _add(session_factory, [("app", "mapLayers", stored_text)])
        await db._migrate_renamed_settings()
        assert (await _stored(session_factory))[("app", "mapLayers")][0] == stored_text

    @pytest.mark.parametrize("stored_text", ["not json", '["terrain"]', "null"])
    async def test_unusable_app_map_layers_are_left_as_they_are(
        self, session_factory, stored_text
    ):
        await _add(session_factory, [("app", "mapLayers", stored_text)])
        await db._migrate_renamed_settings()
        assert (await _stored(session_factory))[("app", "mapLayers")][0] == stored_text

    async def test_a_terrain_key_in_another_namespace_is_left_alone(
        self, session_factory
    ):
        layers = {"terrain": True, "airports": True}
        await _add(session_factory, [("air", "mapLayers", json.dumps(layers))])
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        assert json.loads(stored[("air", "mapLayers")][0]) == layers

    async def test_with_no_stored_layers_nothing_is_created(self, session_factory):
        await db._migrate_renamed_settings()
        assert ("app", "mapLayers") not in await _stored(session_factory)

    async def test_startup_drops_it(self, session_factory):
        layers = {"roads": True, "names": True, "borders": True, "terrain": False}
        await _add(session_factory, [("app", "mapLayers", json.dumps(layers))])
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert "terrain" not in json.loads(stored[("app", "mapLayers")][0])

    def test_drop_removed_app_map_layers_reports_a_change(self):
        layers = {"terrain": False, "roads": True}
        assert db.drop_removed_app_map_layers(layers) is True
        assert layers == {"roads": True}

    def test_drop_removed_app_map_layers_reports_no_change(self):
        layers = {"roads": True}
        assert db.drop_removed_app_map_layers(layers) is False
        assert layers == {"roads": True}
