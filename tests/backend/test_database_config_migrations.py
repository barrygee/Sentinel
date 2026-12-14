"""Tests for the config-related startup steps in backend/database.py.

- resolve_retired_auto_modes(): the connectivity 'auto' mode is gone; stored
  'auto' values become the explicit mode they meant.
- is_removed_setting(): what config imports must skip so they can't bring back
  a setting prune_removed_settings() deleted.
- seed_default_settings(): carries the legacy `app.lightMapTheme` flag onto
  `app.mapTheme`, and seeds `land.aprsChannelHz` from the configured default.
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
        assert db.is_removed_setting("land", "feedCredential:42") is True

    def test_does_not_match_a_live_setting(self):
        assert db.is_removed_setting("app", "connectivityMode") is False

    @pytest.mark.parametrize("namespace", ["air", "sea", "land", "space"])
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


class TestResolveRetiredAutoModes:
    async def test_an_app_auto_becomes_online_and_so_do_auto_sections(
        self, session_factory
    ):
        await _add(
            session_factory,
            [
                ("app", "connectivityMode", '"auto"'),
                ("air", "sourceOverride", '"auto"'),
            ],
        )
        await db.resolve_retired_auto_modes()
        stored = await _stored(session_factory)
        assert stored[("app", "connectivityMode")][0] == '"online"'
        assert stored[("air", "sourceOverride")][0] == '"online"'
        assert stored[("app", "connectivityMode")][1] > 1

    async def test_an_auto_section_takes_the_app_mode_it_was_following(
        self, session_factory
    ):
        await _add(
            session_factory,
            [
                ("app", "connectivityMode", '"offgrid"'),
                ("sea", "sourceOverride", '"auto"'),
                ("space", "sourceOverride", "not json"),
            ],
        )
        await db.resolve_retired_auto_modes()
        stored = await _stored(session_factory)
        assert stored[("sea", "sourceOverride")][0] == '"offgrid"'
        assert stored[("space", "sourceOverride")][0] == '"offgrid"'
        assert stored[("app", "connectivityMode")] == ('"offgrid"', 1)

    async def test_with_no_app_mode_stored_sections_become_online(
        self, session_factory
    ):
        await _add(session_factory, [("air", "sourceOverride", '"auto"')])
        await db.resolve_retired_auto_modes()
        stored = await _stored(session_factory)
        assert stored[("air", "sourceOverride")][0] == '"online"'
        # It converts existing rows only — it does not invent an app mode row.
        assert ("app", "connectivityMode") not in stored

    async def test_an_unreadable_app_mode_is_treated_as_online(self, session_factory):
        await _add(
            session_factory,
            [
                ("app", "connectivityMode", "{broken"),
                ("air", "sourceOverride", '"auto"'),
            ],
        )
        await db.resolve_retired_auto_modes()
        stored = await _stored(session_factory)
        assert stored[("app", "connectivityMode")][0] == '"online"'
        assert stored[("air", "sourceOverride")][0] == '"online"'

    async def test_explicit_modes_and_other_namespaces_are_left_alone(
        self, session_factory
    ):
        await _add(
            session_factory,
            [
                ("app", "connectivityMode", '"online"'),
                ("air", "sourceOverride", '"offgrid"'),
                ("sdr", "sourceOverride", '"auto"'),
            ],
        )
        await db.resolve_retired_auto_modes()
        stored = await _stored(session_factory)
        assert stored[("air", "sourceOverride")] == ('"offgrid"', 1)
        # SDR has no source mode, so a key named like one is not resolved.
        assert stored[("sdr", "sourceOverride")] == ('"auto"', 1)

    async def test_a_land_auto_is_resolved_now_land_has_a_mode(self, session_factory):
        await _add(
            session_factory,
            [
                ("app", "connectivityMode", '"offgrid"'),
                ("land", "sourceOverride", '"auto"'),
            ],
        )
        await db.resolve_retired_auto_modes()
        stored = await _stored(session_factory)
        assert stored[("land", "sourceOverride")][0] == '"offgrid"'

    async def test_running_it_twice_changes_nothing_more(self, session_factory):
        await _add(session_factory, [("app", "connectivityMode", '"auto"')])
        await db.resolve_retired_auto_modes()
        first = await _stored(session_factory)
        await db.resolve_retired_auto_modes()
        assert await _stored(session_factory) == first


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

    async def test_a_fresh_install_seeds_the_dark_map_theme(self, session_factory):
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("app", "mapTheme")][0] == '"dark"'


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


class TestBlankAprsIsServerMigration:
    """Land's online APRS server used to be stored blank for "the default
    rotation"; it now holds the address, so the field and file show it."""

    async def test_a_blank_server_becomes_the_default_address(self, session_factory):
        await _add(session_factory, [("land", "aprsIsServer", '""')])
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("land", "aprsIsServer")][0] == '"rotate.aprs2.net:14580"'

    async def test_a_chosen_server_is_left_alone(self, session_factory):
        await _add(
            session_factory, [("land", "aprsIsServer", '"euro.aprs2.net:14580"')]
        )
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("land", "aprsIsServer")][0] == '"euro.aprs2.net:14580"'

    async def test_a_fresh_install_is_seeded_with_the_address(self, session_factory):
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("land", "aprsIsServer")][0] == '"rotate.aprs2.net:14580"'


class TestSeededDefaults:
    async def test_aprs_channel_is_seeded_from_the_configured_default(
        self, session_factory, monkeypatch
    ):
        monkeypatch.setattr(settings, "aprs_channel_hz", 144_390_000)
        await db.seed_default_settings()
        assert (await _stored(session_factory))[("land", "aprsChannelHz")][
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
            ("land", "aprsChannelHz"),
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

    def test_every_section_starts_offgrid(self, default_config):
        # Sentinel is off grid first: a new install uses no internet feed
        # until the operator switches a section online.
        assert default_config["app"]["connectivityMode"] == "offgrid"
        for section in ("air", "space", "sea", "land"):
            assert default_config[section]["sourceOverride"] == "offgrid"

    def test_holds_nothing_a_startup_step_would_prune(self, default_config):
        for namespace, entries in default_config.items():
            if isinstance(entries, dict):
                for key in entries:
                    assert not db.is_removed_setting(namespace, key), (
                        f"{namespace}.{key}"
                    )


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

    async def test_the_renamed_land_and_air_settings_keep_their_values(
        self, session_factory
    ):
        # APRS settings no longer say "APRS-IS", and "Online" left the refresh intervals.
        old_to_new = {
            ("land", "aprsIsRangeKm"): ("aprsRangeKm", "250"),
            ("land", "aprsIsCentre"): (
                "aprsRangeOrigin",
                json.dumps({"kind": "user", "sdrManagerHostId": None}),
            ),
            ("land", "aprsIsCallsign"): ("aprsCallsign", json.dumps("M0ABC-10")),
            ("land", "onlineRefreshIntervalSec"): ("refreshIntervalSec", "30"),
            ("air", "onlineRefreshIntervalSec"): ("refreshIntervalSec", "90"),
        }
        await _add(
            session_factory,
            [(ns, old, value) for (ns, old), (_, value) in old_to_new.items()],
        )
        await db._migrate_renamed_settings()
        stored = await _stored(session_factory)
        for (namespace, old_key), (new_key, value) in old_to_new.items():
            assert stored[(namespace, new_key)][0] == value
            assert (namespace, old_key) not in stored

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


class TestRetiredSettingValues:
    """aisstream.io shuts down on 31 Dec 2026: Sea's stored URL and its
    whole-world box (refused by Open Waters below its World tier) are replaced."""

    OLD_URL = json.dumps("wss://stream.aisstream.io/v0/stream")
    NEW_URL = json.dumps("wss://ais.openwaters.io/v1/stream")

    async def test_the_aisstream_url_moves_to_open_waters(self, session_factory):
        await _add(session_factory, [("sea", "onlineUrl", self.OLD_URL)])
        await db._migrate_retired_setting_values()
        assert (await _stored(session_factory))[("sea", "onlineUrl")][0] == self.NEW_URL

    @pytest.mark.parametrize(
        "world_box",
        ["[[[-90, -180], [90, 180]]]", "[[[-90.0, -180.0], [90.0, 180.0]]]"],
    )
    async def test_a_whole_world_box_becomes_round_my_location(
        self, session_factory, world_box
    ):
        await _add(session_factory, [("sea", "aisBoundingBoxes", world_box)])
        await db._migrate_retired_setting_values()
        assert (await _stored(session_factory))[("sea", "aisBoundingBoxes")][
            0
        ] == "null"

    @pytest.mark.parametrize(
        "namespace, key, value_text",
        [
            ("sea", "onlineUrl", json.dumps("wss://ais.openwaters.io/v1/stream")),
            ("sea", "onlineUrl", json.dumps("wss://my-relay.example/stream")),
            ("sea", "aisBoundingBoxes", "[[[50, -2], [52, 2]]]"),
            ("sea", "aisBoundingBoxes", "null"),
            ("sea", "aisBoundingBoxes", "not json"),
            # The same value under another key is not a retired value.
            ("land", "onlineUrl", json.dumps("wss://stream.aisstream.io/v0/stream")),
        ],
    )
    async def test_other_values_are_left_alone(
        self, session_factory, namespace, key, value_text
    ):
        await _add(session_factory, [(namespace, key, value_text)])
        await db._migrate_retired_setting_values()
        assert (await _stored(session_factory))[(namespace, key)] == (value_text, 1)

    async def test_with_no_rows_nothing_is_written(self, session_factory):
        await db._migrate_retired_setting_values()
        assert await _stored(session_factory) == {}

    async def test_it_is_idempotent_and_logs_each_replacement(
        self, session_factory, caplog
    ):
        await _add(
            session_factory,
            [
                ("sea", "onlineUrl", self.OLD_URL),
                ("sea", "aisBoundingBoxes", "[[[-90, -180], [90, 180]]]"),
            ],
        )
        with caplog.at_level("INFO", logger="backend.database"):
            await db._migrate_retired_setting_values()
            await db._migrate_retired_setting_values()
        replaced = [
            record.getMessage()
            for record in caplog.records
            if "retired value" in record.getMessage()
        ]
        assert replaced == [
            "Settings: replaced the retired value of sea.onlineUrl",
            "Settings: replaced the retired value of sea.aisBoundingBoxes",
        ]

    async def test_startup_seeding_runs_it(self, session_factory):
        await _add(
            session_factory,
            [
                ("sea", "onlineUrl", self.OLD_URL),
                ("sea", "aisBoundingBoxes", "[[[-90, -180], [90, 180]]]"),
            ],
        )
        await db.seed_default_settings()
        stored = await _stored(session_factory)
        assert stored[("sea", "onlineUrl")][0] == self.NEW_URL
        assert stored[("sea", "aisBoundingBoxes")][0] == "null"
