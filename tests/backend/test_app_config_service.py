"""Tests for backend/services/app_config.py — the application config document.

The settings router (Settings › Application Config) and the live config-file
sync both build and apply the document through this module, so these tests pin
the rules both rely on: what is kept out of the document, how an imported
document is applied, and how the retired connectivity 'auto' mode is resolved.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from backend import database
from backend.models import UserSettings
from backend.services.app_config import (
    InvalidConfigError,
    apply_config,
    build_config_snapshot,
    canonical_key_order,
    rows_to_namespace_dict,
    validated_aircraft_icon_style,
    validated_location,
)


@pytest.fixture()
def session_factory(test_engine, db_setup):
    return sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)


async def _add(
    factory, rows: list[tuple[str, str, object]], *, raw: bool = False
) -> None:
    async with factory() as session:
        for namespace, key, value in rows:
            session.add(
                UserSettings(
                    namespace=namespace,
                    key=key,
                    value=value if raw else json.dumps(value),
                    updated_at=1,
                )
            )
        await session.commit()


async def _value(factory, namespace: str, key: str) -> object:
    async with factory() as session:
        row = (
            await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == namespace, UserSettings.key == key
                )
            )
        ).scalar_one_or_none()
        return None if row is None else json.loads(row.value)


async def _row(factory, namespace: str, key: str) -> UserSettings | None:
    async with factory() as session:
        return (
            await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == namespace, UserSettings.key == key
                )
            )
        ).scalar_one_or_none()


class TestValidatedLocation:
    def test_rejects_a_non_object(self):
        with pytest.raises(InvalidConfigError, match="must be an object"):
            validated_location("51,0")

    def test_rejects_an_out_of_range_longitude(self):
        with pytest.raises(InvalidConfigError, match="longitude out of range"):
            validated_location({"latitude": 51, "longitude": 181})

    def test_accepts_a_valid_pair_as_floats(self):
        assert validated_location({"latitude": "51.5", "longitude": -0.1}) == {
            "latitude": 51.5,
            "longitude": -0.1,
        }


class TestValidatedAircraftIconStyle:
    @pytest.mark.parametrize("style", ["arrow", "silhouette"])
    def test_accepts_each_style(self, style):
        assert validated_aircraft_icon_style(style) == style

    @pytest.mark.parametrize(
        "value",
        [
            "ARROW",
            "Silhouette",
            "sideways",
            "",
            " arrow",
            None,
            1,
            True,
            ["arrow"],
            {"style": "arrow"},
        ],
    )
    def test_rejects_anything_else(self, value):
        with pytest.raises(
            InvalidConfigError,
            match="aircraftIconStyle must be 'arrow' or 'silhouette'",
        ):
            validated_aircraft_icon_style(value)


class TestCanonicalKeyOrder:
    def test_is_empty_when_the_template_cannot_be_read(
        self, monkeypatch, tmp_path: Path
    ):
        monkeypatch.setattr(database, "_CONFIG_PATH", tmp_path / "missing.json")
        canonical_key_order.cache_clear()
        try:
            assert canonical_key_order() == {}
        finally:
            canonical_key_order.cache_clear()

    def test_follows_default_config_json(self):
        canonical_key_order.cache_clear()
        order = canonical_key_order()
        assert list(order)[:3] == ["app", "air", "space"]
        assert order["app"][0] == "machineName"


class TestRowsToNamespaceDict:
    def test_keeps_a_value_that_is_not_json_as_the_raw_string(self):
        row = UserSettings(namespace="zz", key="note", value="not json", updated_at=1)
        assert rows_to_namespace_dict([row], "zz") == {"note": "not json"}


class TestBuildConfigSnapshot:
    async def test_orders_namespaces_like_the_template_with_unknown_ones_last(
        self, session_factory
    ):
        await _add(
            session_factory,
            [
                ("zzz", "x", 1),
                ("sdr", "enabled", True),
                ("app", "notificationSound", False),
            ],
        )
        async with session_factory() as session:
            snapshot = await build_config_snapshot(session)
        assert list(snapshot) == ["app", "sdr", "zzz"]

    async def test_leaves_out_data_and_internal_keys(self, session_factory):
        await _add(
            session_factory,
            [
                ("sdr", "bandPlan", []),
                ("app", "instanceId", "abc"),
                ("app", "notificationSound", True),
            ],
        )
        async with session_factory() as session:
            snapshot = await build_config_snapshot(session)
        assert snapshot == {"sdr": {}, "app": {"notificationSound": True}}


class TestApplyConfig:
    async def test_rejects_a_document_that_is_not_an_object(self, session_factory):
        async with session_factory() as session:
            with pytest.raises(InvalidConfigError, match="must be a JSON object"):
                await apply_config(session, ["app"])

    async def test_rejects_an_invalid_location_without_writing_anything(
        self, session_factory
    ):
        async with session_factory() as session:
            with pytest.raises(InvalidConfigError):
                await apply_config(
                    session,
                    {
                        "app": {
                            "notificationSound": True,
                            "location": {"latitude": 99, "longitude": 0},
                        }
                    },
                )
        assert await _value(session_factory, "app", "notificationSound") is None

    async def test_stores_a_valid_aircraft_icon_style(self, session_factory):
        async with session_factory() as session:
            await apply_config(session, {"air": {"aircraftIconStyle": "silhouette"}})
        assert await _value(session_factory, "air", "aircraftIconStyle") == "silhouette"

    async def test_rejects_an_invalid_aircraft_icon_style_without_writing_anything(
        self, session_factory
    ):
        async with session_factory() as session:
            with pytest.raises(InvalidConfigError, match="aircraftIconStyle"):
                await apply_config(
                    session,
                    {
                        "app": {"notificationSound": True},
                        "air": {"aircraftIconStyle": "<script>"},
                    },
                )
        assert await _value(session_factory, "app", "notificationSound") is None
        assert await _value(session_factory, "air", "aircraftIconStyle") is None

    async def test_leaves_an_air_block_without_the_icon_style_alone(
        self, session_factory
    ):
        async with session_factory() as session:
            await apply_config(session, {"air": {"enabled": True}})
        assert await _value(session_factory, "air", "aircraftIconStyle") is None
        assert await _value(session_factory, "air", "enabled") is True

    async def test_ignores_reserved_entries_like_the_comment(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session,
                {
                    "_comment": "hello",
                    "_meta": {"version": 1},
                    "app": {"notificationSound": True},
                },
            )
        assert await _value(session_factory, "_meta", "version") is None
        assert await _value(session_factory, "app", "notificationSound") is True

    async def test_does_not_resurrect_settings_of_removed_features(
        self, session_factory
    ):
        async with session_factory() as session:
            await apply_config(
                session,
                {
                    "app": {
                        "connectivityProbeUrl": "https://x",
                        "notificationSound": True,
                    },
                    "comms": {"feedCredential:7": "pw"},
                },
            )
        assert await _row(session_factory, "app", "connectivityProbeUrl") is None
        assert await _row(session_factory, "comms", "feedCredential:7") is None
        assert await _value(session_factory, "app", "notificationSound") is True

    async def test_does_not_resurrect_movement_history_settings(self, session_factory):
        # An export or live config file from before replay was removed.
        async with session_factory() as session:
            await apply_config(
                session,
                {
                    "air": {
                        "historyEnabled": True,
                        "historyRetentionDays": 7,
                        "enabled": True,
                    },
                    "space": {"historyEnabled": True},
                },
            )
        assert await _row(session_factory, "air", "historyEnabled") is None
        assert await _row(session_factory, "air", "historyRetentionDays") is None
        assert await _row(session_factory, "space", "historyEnabled") is None
        assert await _value(session_factory, "air", "enabled") is True

    async def test_does_not_resurrect_the_globe_sections_settings(
        self, session_factory
    ):
        # An export or live config file from before the GLOBE section was removed.
        async with session_factory() as session:
            await apply_config(
                session,
                {
                    "globe": {
                        "enabled": True,
                        "layers": {
                            "air": True,
                            "space": True,
                            "sea": True,
                            "aprs": True,
                        },
                        "satellites": ["25544"],
                    },
                    "space": {"enabled": True},
                },
            )
        assert await _row(session_factory, "globe", "enabled") is None
        assert await _row(session_factory, "globe", "layers") is None
        assert await _row(session_factory, "globe", "satellites") is None
        assert await _value(session_factory, "space", "enabled") is True

    async def test_leaves_an_unchanged_value_untouched(self, session_factory):
        await _add(session_factory, [("app", "notificationSound", True)])
        async with session_factory() as session:
            await apply_config(session, {"app": {"notificationSound": True}})
        row = await _row(session_factory, "app", "notificationSound")
        assert row is not None and row.updated_at == 1

    async def test_updates_a_changed_value(self, session_factory):
        await _add(session_factory, [("app", "notificationSound", True)])
        async with session_factory() as session:
            await apply_config(session, {"app": {"notificationSound": False}})
        row = await _row(session_factory, "app", "notificationSound")
        assert row is not None and json.loads(row.value) is False and row.updated_at > 1

    async def test_reconciles_ais_decode_when_the_ais_radio_changes(
        self, session_factory, monkeypatch
    ):
        calls: list[tuple[object, object]] = []

        async def fake_reconcile(_db, previous, following):
            calls.append((previous, following))

        monkeypatch.setattr(
            "sentinel_radio.routers.decode.reconcile_ais_decode", fake_reconcile
        )
        async with session_factory() as session:
            await apply_config(session, {"sdr": {"ais_radio_id": 4}})
        assert calls == [(None, 4)]


class TestRenamedSettingsInADocument:
    """An older export, or the live config file written before a rename, still
    carries the old key: without translating it the file sync would bring it back."""

    async def test_an_old_key_lands_on_the_new_one(self, session_factory):
        async with session_factory() as session:
            await apply_config(session, {"sdr": {"showBandPlan": False}})
        assert await _value(session_factory, "sdr", "displayBandPlan") is False
        assert await _value(session_factory, "sdr", "showBandPlan") is None

    async def test_an_old_known_frequencies_key_lands_on_the_new_one(
        self, session_factory
    ):
        async with session_factory() as session:
            await apply_config(session, {"sdr": {"showKnownFreqs": False}})
        assert await _value(session_factory, "sdr", "displayKnownFrequencies") is False
        assert await _value(session_factory, "sdr", "showKnownFreqs") is None

    async def test_the_new_key_wins_when_a_document_has_both(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session, {"sdr": {"showBandPlan": False, "displayBandPlan": True}}
            )
        assert await _value(session_factory, "sdr", "displayBandPlan") is True

    async def test_an_old_map_layer_lands_on_the_new_one(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session, {"air": {"mapLayers": {"altitudeLegend": False}}}
            )
        assert await _value(session_factory, "air", "mapLayers") == {
            "altitudeColouring": False
        }

    async def test_a_document_without_map_layers_is_fine(self, session_factory):
        async with session_factory() as session:
            await apply_config(session, {"air": {"mapZoom": 6}, "sdr": "not a block"})
        assert await _value(session_factory, "air", "mapZoom") == 6


class TestRenamedSectionInADocument:
    """An older export still names the COMMS section `land`."""

    async def test_the_old_section_lands_on_the_new_one(self, session_factory):
        async with session_factory() as session:
            await apply_config(session, {"land": {"aprsRetentionMinutes": 17}})
        assert await _value(session_factory, "comms", "aprsRetentionMinutes") == 17
        assert await _value(session_factory, "land", "aprsRetentionMinutes") is None

    async def test_the_new_section_wins_when_a_document_has_both(self, session_factory):
        document = {
            "land": {"enabled": False, "aprsRetentionMinutes": 17},
            "comms": {"enabled": True},
        }
        async with session_factory() as session:
            await apply_config(session, document)
        assert await _value(session_factory, "comms", "enabled") is True
        assert await _value(session_factory, "comms", "aprsRetentionMinutes") == 17

    async def test_an_unusable_new_section_does_not_lose_the_old_one(
        self, session_factory
    ):
        async with session_factory() as session:
            await apply_config(
                session,
                {"land": {"aprsRetentionMinutes": 17}, "comms": "not a block"},
            )
        assert await _value(session_factory, "comms", "aprsRetentionMinutes") == 17

    async def test_an_unusable_old_section_is_ignored(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session,
                {"land": "not a block", "comms": {"aprsRetentionMinutes": 9}},
            )
        assert await _value(session_factory, "comms", "aprsRetentionMinutes") == 9

    async def test_old_names_are_still_validated(self, session_factory):
        # The rename must happen before validation, or an old name would skip it.
        async with session_factory() as session:
            with pytest.raises(InvalidConfigError):
                await apply_config(
                    session, {"land": {"aprsKissServer": "not a server"}}
                )
        assert await _value(session_factory, "comms", "aprsKissServer") is None


class TestRemovedMapLayersInADocument:
    """An older export still carries the removed terrain flag in `app.mapLayers`:
    an upload must not bring it back."""

    async def test_the_terrain_flag_is_dropped_and_the_others_kept(
        self, session_factory
    ):
        async with session_factory() as session:
            await apply_config(
                session,
                {"app": {"mapLayers": {"roads": False, "terrain": True}}},
            )
        assert await _value(session_factory, "app", "mapLayers") == {"roads": False}

    @pytest.mark.parametrize(
        ("document", "stored_layers"),
        [
            ({"app": "not a block"}, None),
            ({"app": {"mapZoom": 6}}, None),
            # Not an object, so there is no flag to drop: stored as given.
            ({"app": {"mapLayers": "not an object"}}, "not an object"),
        ],
    )
    async def test_a_document_without_usable_app_map_layers_is_fine(
        self, session_factory, document, stored_layers
    ):
        async with session_factory() as session:
            await apply_config(session, document)
        assert await _value(session_factory, "app", "mapLayers") == stored_layers


class TestRemovedRecordingsFolder:
    async def test_an_upload_can_not_bring_it_back(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session, {"sdr": {"recordingsFolder": "satellites/noaa"}}
            )
        assert await _value(session_factory, "sdr", "recordingsFolder") is None


class TestRetiredColourMapTheme:
    """COLOUR was renamed LIGHT; an imported "colour" — an older export, or the
    live config file written before the rename — means today's LIGHT map."""

    async def test_a_colour_map_theme_becomes_light(self, session_factory):
        async with session_factory() as session:
            await apply_config(session, {"app": {"mapTheme": "colour"}})
        assert await _value(session_factory, "app", "mapTheme") == "light"

    async def test_the_config_file_cannot_undo_the_startup_migration(
        self, session_factory, monkeypatch
    ):
        # The sequence seen live: startup rewrites the stored "colour" to "light",
        # then the config-file sync re-imports the file, which still says "colour".
        monkeypatch.setattr(database, "AsyncSessionLocal", session_factory)
        await _add(session_factory, [("app", "mapTheme", "colour")])
        await database.seed_default_settings()
        assert await _value(session_factory, "app", "mapTheme") == "light"
        async with session_factory() as session:
            await apply_config(
                session, {"app": {"mapTheme": "colour", "notificationSound": True}}
            )
        assert await _value(session_factory, "app", "mapTheme") == "light"

    @pytest.mark.parametrize("theme", ["dark", "light"])
    async def test_other_themes_are_imported_as_they_are(self, session_factory, theme):
        async with session_factory() as session:
            await apply_config(session, {"app": {"mapTheme": theme}})
        assert await _value(session_factory, "app", "mapTheme") == theme

    async def test_a_document_without_an_app_block_is_fine(self, session_factory):
        await _add(session_factory, [("app", "mapTheme", "dark")])
        async with session_factory() as session:
            await apply_config(session, {"air": {"enabled": True}})
        assert await _value(session_factory, "app", "mapTheme") == "dark"

    async def test_a_document_without_a_map_theme_leaves_it_alone(
        self, session_factory
    ):
        await _add(session_factory, [("app", "mapTheme", "dark")])
        async with session_factory() as session:
            await apply_config(session, {"app": {"notificationSound": True}})
        assert await _value(session_factory, "app", "mapTheme") == "dark"


class TestCommsSettingsAnnouncedFromADocument:
    """A hand edit of the config file reaches Comms's feeds at once, as a Settings
    save would: whatever the KISS TNC feed and the receiver react to is
    announced when a document changes it, and nothing when it doesn't."""

    async def test_changed_comms_settings_are_announced(self, session_factory):
        from backend.platform.bus import bus

        announced: list[list[str]] = []

        async def record(payload: dict) -> None:
            announced.append(sorted(payload["keys"]))

        unsubscribe = bus.subscribe("settings.changed.comms", record)
        try:
            async with session_factory() as session:
                await apply_config(
                    session,
                    {
                        "comms": {
                            "enabled": True,
                            "aprsKissServer": "192.168.1.20:8001",
                            "aprsSdrRadioId": 2,
                        }
                    },
                )
            async with session_factory() as session:
                # The same document again changes nothing, so announces nothing.
                await apply_config(
                    session, {"comms": {"enabled": True, "aprsSdrRadioId": 2}}
                )
        finally:
            unsubscribe()
        assert announced == [
            sorted(
                [
                    "enabled",
                    "aprsKissServer",
                    "aprsSdrRadioId",
                ]
            )
        ]
