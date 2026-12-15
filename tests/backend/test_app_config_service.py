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
from backend.services import app_config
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
        assert order["app"][0] == "connectivityMode"


class TestRowsToNamespaceDict:
    def test_keeps_a_value_that_is_not_json_as_the_raw_string(self):
        row = UserSettings(namespace="zz", key="note", value="not json", updated_at=1)
        assert rows_to_namespace_dict([row], "zz") == {"note": "not json"}

    def test_drops_secrets(self, sample_secret):
        row = UserSettings(
            namespace="sea", key="sampleSecret", value='"secret"', updated_at=1
        )
        assert rows_to_namespace_dict([row], "sea") == {}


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

    async def test_leaves_out_secret_data_and_internal_keys(
        self, session_factory, sample_secret
    ):
        await _add(
            session_factory,
            [
                ("sea", "sampleSecret", "secret"),
                ("sdr", "bandPlan", []),
                ("app", "instanceId", "abc"),
                ("app", "notificationSound", True),
            ],
        )
        async with session_factory() as session:
            snapshot = await build_config_snapshot(session)
        assert snapshot == {"sea": {}, "sdr": {}, "app": {"notificationSound": True}}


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
                    "land": {"feedCredential:7": "pw"},
                },
            )
        assert await _row(session_factory, "app", "connectivityProbeUrl") is None
        assert await _row(session_factory, "land", "feedCredential:7") is None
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
                session, {"app": {"mapTheme": "colour", "connectivityMode": "online"}}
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
            await apply_config(session, {"app": {"connectivityMode": "online"}})
        assert await _value(session_factory, "app", "mapTheme") == "dark"


class TestRetiredAutoMode:
    async def test_an_app_auto_becomes_online(self, session_factory):
        async with session_factory() as session:
            await apply_config(session, {"app": {"connectivityMode": "auto"}})
        assert await _value(session_factory, "app", "connectivityMode") == "online"

    async def test_a_section_auto_follows_the_documents_app_mode(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session,
                {
                    "app": {"connectivityMode": "offgrid"},
                    "sea": {"sourceOverride": "auto"},
                },
            )
        assert await _value(session_factory, "sea", "sourceOverride") == "offgrid"

    async def test_a_section_auto_follows_the_stored_app_mode_when_the_document_has_none(
        self, session_factory
    ):
        await _add(session_factory, [("app", "connectivityMode", "offgrid")])
        async with session_factory() as session:
            await apply_config(session, {"air": {"sourceOverride": "auto"}})
        assert await _value(session_factory, "air", "sourceOverride") == "offgrid"

    async def test_a_section_auto_becomes_online_when_the_stored_app_mode_is_invalid(
        self, session_factory
    ):
        await _add(session_factory, [("app", "connectivityMode", "auto")])
        async with session_factory() as session:
            await apply_config(session, {"space": {"sourceOverride": "auto"}})
        assert await _value(session_factory, "space", "sourceOverride") == "online"

    async def test_an_explicit_section_mode_is_kept(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session,
                {
                    "app": {"connectivityMode": "online"},
                    "sea": {"sourceOverride": "offgrid"},
                },
            )
        assert await _value(session_factory, "sea", "sourceOverride") == "offgrid"

    async def test_land_now_has_a_mode_so_its_auto_follows_the_app_mode_too(
        self, session_factory
    ):
        # Land joined the source switch with APRS-IS: a retired 'auto' resolves
        # like the other sections' rather than being left for the map to misread.
        async with session_factory() as session:
            await apply_config(
                session,
                {
                    "app": {"connectivityMode": "offgrid"},
                    "land": {"sourceOverride": "auto"},
                },
            )
        assert await _value(session_factory, "land", "sourceOverride") == "offgrid"

    async def test_namespaces_without_a_mode_of_their_own_are_not_touched(
        self, session_factory
    ):
        async with session_factory() as session:
            await apply_config(session, {"sdr": {"sourceOverride": "auto"}})
        # SDR has no data-source mode; its keys are not the 'auto' resolver's business.
        assert await _value(session_factory, "sdr", "sourceOverride") == "auto"


def test_the_source_mode_sections_are_air_space_sea_and_land():
    assert app_config.SOURCE_MODE_SECTIONS == ("air", "space", "sea", "land")
    assert app_config.SOURCE_MODES == frozenset({"online", "offgrid"})


class TestLandSettingsAnnouncedFromADocument:
    """A hand edit of the config file reaches Land's feeds at once, as a Settings
    save would: whatever the APRS-IS, KISS TNC and receiver feeds react to is
    announced when a document changes it, and nothing when it doesn't."""

    async def test_changed_land_settings_are_announced(self, session_factory):
        from backend.platform.bus import bus

        announced: list[list[str]] = []

        async def record(payload: dict) -> None:
            announced.append(sorted(payload["keys"]))

        unsubscribe = bus.subscribe("settings.changed.land", record)
        try:
            async with session_factory() as session:
                await apply_config(
                    session,
                    {
                        "land": {
                            "enabled": True,
                            "aprsKissServer": "192.168.1.20:8001",
                            "aprsIsServer": "euro.aprs2.net:14580",
                            "aprsCallsign": "M0ABC",
                            "aprsRangeKm": 50,
                            "aprsRangeOrigin": {
                                "kind": "aprs-receiver",
                                "sdrManagerHostId": None,
                            },
                        }
                    },
                )
            async with session_factory() as session:
                # The same document again changes nothing, so announces nothing.
                await apply_config(
                    session, {"land": {"enabled": True, "aprsRangeKm": 50}}
                )
        finally:
            unsubscribe()
        assert announced == [
            sorted(
                [
                    "enabled",
                    "aprsKissServer",
                    "aprsIsServer",
                    "aprsCallsign",
                    "aprsRangeKm",
                    "aprsRangeOrigin",
                ]
            )
        ]


class TestBlankAprsIsServerInADocument:
    """A config file written before the server held its address still says "":
    without translating it, the file sync would undo the startup migration."""

    @pytest.mark.parametrize("blank", ["", "   "])
    async def test_a_blank_server_lands_as_the_default_address(
        self, session_factory, blank
    ):
        async with session_factory() as session:
            await apply_config(session, {"land": {"aprsIsServer": blank}})
        assert (
            await _value(session_factory, "land", "aprsIsServer")
            == "rotate.aprs2.net:14580"
        )

    async def test_a_chosen_server_is_kept(self, session_factory):
        async with session_factory() as session:
            await apply_config(
                session, {"land": {"aprsIsServer": "euro.aprs2.net:14580"}}
            )
        assert (
            await _value(session_factory, "land", "aprsIsServer")
            == "euro.aprs2.net:14580"
        )

    async def test_a_document_without_land_or_the_server_is_untouched(
        self, session_factory
    ):
        async with session_factory() as session:
            await apply_config(
                session,
                {"app": {"connectivityMode": "online"}, "land": {"aprsRangeKm": 50}},
            )
        assert await _value(session_factory, "land", "aprsIsServer") is None
