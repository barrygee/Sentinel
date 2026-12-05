"""
tests/backend/test_aprs_store.py

Tests for backend/services/aprs_store.py — the APRS station store the Land map
plots: event→station extraction, upsert-by-callsign (insert + update), the
TTL-filtered snapshot, and the expiry sweep. Both the injected-session and
self-opened-session code paths are exercised (AsyncSessionLocal is redirected to
a per-test in-memory database).
"""

import json

import pytest
from backend.config import settings
from backend.database import Base
from backend.db_helpers import upsert_setting
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from sentinel_land.models import AprsMessage, AprsObject, AprsStation, AprsStationReport
from sentinel_land.services import aprs_store


@pytest.fixture()
async def session_factory(monkeypatch):
    """Per-test in-memory DB; redirect the store's AsyncSessionLocal at it."""
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    monkeypatch.setattr(aprs_store, "AsyncSessionLocal", factory)
    yield factory
    await engine.dispose()


def _event(**overrides) -> dict:
    """A fully-populated position event, with per-test overrides."""
    base = {
        "type": "aprs",
        "from": "M0ABC-9",
        "latitude": 51.5,
        "longitude": -0.1,
        "symbol": "/>",
        "comment": "on the road",
        "course": 90,
        "speed": 30,
        "altitude": 120,
        "path": "WIDE1-1,WIDE2-1",
        "raw": "M0ABC-9>APRS:!5130.00N/00006.00W>",
    }
    base.update(overrides)
    return base


# ── _coerce_float ─────────────────────────────────────────────────────────────


class TestCoerceFloat:
    def test_none_is_none(self):
        assert aprs_store._coerce_float(None) is None

    def test_numeric_string(self):
        assert aprs_store._coerce_float("12.5") == 12.5

    def test_int_becomes_float(self):
        result = aprs_store._coerce_float(5)
        assert result == 5.0
        assert isinstance(result, float)

    def test_non_numeric_string_is_none(self):
        assert aprs_store._coerce_float("abc") is None

    def test_wrong_type_is_none(self):
        assert aprs_store._coerce_float([1, 2]) is None


# ── station_from_event ────────────────────────────────────────────────────────


class TestStationFromEvent:
    def test_full_event_maps_all_fields(self):
        station = aprs_store.station_from_event(_event())
        assert station == {
            "callsign": "M0ABC-9",
            "latitude": 51.5,
            "longitude": -0.1,
            "symbol": "/>",
            "comment": "on the road",
            "course": 90.0,
            "speed": 30.0,
            "altitude": 120.0,
            "path": "WIDE1-1,WIDE2-1",
            "raw": "M0ABC-9>APRS:!5130.00N/00006.00W>",
        }

    def test_callsign_fallback_key(self):
        # Some payloads may carry "callsign" instead of aprslib's "from".
        event = {"callsign": "G0XYZ", "latitude": 1.0, "longitude": 2.0}
        station = aprs_store.station_from_event(event)
        assert station is not None
        assert station["callsign"] == "G0XYZ"

    def test_missing_callsign_returns_none(self):
        assert aprs_store.station_from_event(_event(**{"from": None})) is None

    def test_missing_latitude_returns_none(self):
        event = _event()
        del event["latitude"]
        assert aprs_store.station_from_event(event) is None

    def test_missing_longitude_returns_none(self):
        event = _event()
        del event["longitude"]
        assert aprs_store.station_from_event(event) is None

    def test_non_numeric_position_returns_none(self):
        assert aprs_store.station_from_event(_event(latitude="north")) is None

    def test_optional_fields_default_to_none(self):
        event = {"from": "M0ABC", "latitude": 1.0, "longitude": 2.0}
        station = aprs_store.station_from_event(event)
        assert station is not None
        assert station["symbol"] is None
        assert station["course"] is None
        assert station["comment"] is None


# ── upsert + snapshot + cleanup ───────────────────────────────────────────────


class TestUpsertAndSnapshot:
    async def test_insert_then_read_back(self, session_factory):
        await aprs_store.upsert_station(aprs_store.station_from_event(_event()), 1000)
        stations = await aprs_store.get_stations(2000)
        assert len(stations) == 1
        assert stations[0]["callsign"] == "M0ABC-9"
        assert stations[0]["last_heard_ms"] == 1000
        assert stations[0]["latitude"] == 51.5

    async def test_upsert_updates_existing_row(self, session_factory):
        await aprs_store.upsert_station(aprs_store.station_from_event(_event()), 1000)
        # Same callsign, new position + comment + timestamp → updates in place.
        await aprs_store.upsert_station(
            aprs_store.station_from_event(_event(latitude=52.0, comment="moved")),
            5000,
        )
        stations = await aprs_store.get_stations(6000)
        assert len(stations) == 1  # not duplicated
        assert stations[0]["latitude"] == 52.0
        assert stations[0]["comment"] == "moved"
        assert stations[0]["last_heard_ms"] == 5000

    async def test_injected_session_path(self, session_factory):
        # Passing a session commits are the caller's responsibility.
        async with session_factory() as session:
            await aprs_store.upsert_station(
                aprs_store.station_from_event(_event(**{"from": "G7AAA"})),
                1000,
                db=session,
            )
            stations = await aprs_store.get_stations(2000, db=session)
        assert [s["callsign"] for s in stations] == ["G7AAA"]

    async def test_snapshot_newest_first(self, session_factory):
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "OLD"})), 1000)
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "NEW"})), 9000)
        stations = await aprs_store.get_stations(10000)
        assert [s["callsign"] for s in stations] == ["NEW", "OLD"]

    async def test_snapshot_excludes_expired(self, session_factory):
        ttl = settings.aprs_station_ttl_ms
        now = ttl + 10_000
        # Heard long ago (before the TTL window) → excluded from the snapshot.
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "STALE"})), 100)
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "FRESH"})), now - 1)
        stations = await aprs_store.get_stations(now)
        assert [s["callsign"] for s in stations] == ["FRESH"]

    async def test_cleanup_deletes_expired_only(self, session_factory):
        ttl = settings.aprs_station_ttl_ms
        now = ttl + 10_000
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "STALE"})), 100)
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "FRESH"})), now - 1)
        removed = await aprs_store.cleanup_expired(now)
        assert removed == 1
        # The fresh station survives; querying without a TTL cutoff confirms it.
        remaining = await aprs_store.get_stations(now)
        assert [s["callsign"] for s in remaining] == ["FRESH"]

    async def test_cleanup_injected_session(self, session_factory):
        async with session_factory() as session:
            await aprs_store.upsert_station(aprs_store.station_from_event(_event()), 100, db=session)
            removed = await aprs_store.cleanup_expired(settings.aprs_station_ttl_ms + 10_000, db=session)
        assert removed == 1

    async def test_cleanup_nothing_to_remove(self, session_factory):
        removed = await aprs_store.cleanup_expired(1000)
        assert removed == 0


# ── retention window (user-configurable) ──────────────────────────────────────


class TestRetentionWindow:
    async def test_defaults_to_config_fallback_when_unset(self, session_factory):
        async with session_factory() as session:
            assert await aprs_store._retention_ms(session) == settings.aprs_station_ttl_ms

    async def test_uses_the_land_setting_in_minutes(self, session_factory):
        async with session_factory() as session:
            await upsert_setting(session, "land", "aprsRetentionMinutes", 2)
            await session.commit()
        async with session_factory() as session:
            assert await aprs_store._retention_ms(session) == 120_000  # 2 min → ms

    async def test_falls_back_on_non_numeric_setting(self, session_factory):
        async with session_factory() as session:
            await upsert_setting(session, "land", "aprsRetentionMinutes", "soon")
            await session.commit()
        async with session_factory() as session:
            assert await aprs_store._retention_ms(session) == settings.aprs_station_ttl_ms

    async def test_falls_back_on_non_positive_setting(self, session_factory):
        async with session_factory() as session:
            await upsert_setting(session, "land", "aprsRetentionMinutes", 0)
            await session.commit()
        async with session_factory() as session:
            assert await aprs_store._retention_ms(session) == settings.aprs_station_ttl_ms

    async def test_snapshot_and_cleanup_honour_the_configured_window(self, session_factory):
        # Retention 5 min: a station last heard 6 min ago is expired, 4 min ago is fresh.
        async with session_factory() as session:
            await upsert_setting(session, "land", "aprsRetentionMinutes", 5)
            await session.commit()
        now = 100_000_000
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "STALE"})), now - 6 * 60_000)
        await aprs_store.upsert_station(aprs_store.station_from_event(_event(**{"from": "FRESH"})), now - 4 * 60_000)
        stations = await aprs_store.get_stations(now)
        assert [s["callsign"] for s in stations] == ["FRESH"]
        removed = await aprs_store.cleanup_expired(now)
        assert removed == 1


# ── packet types beyond positions: helpers ────────────────────────────────────

# Comfortably inside the default retention window from the timestamps below.
_NOW = 10_000


async def _all_rows(session_factory, model) -> list:
    """Every row of ``model``, for asserting what a write left behind."""
    async with session_factory() as session:
        return list((await session.execute(select(model))).scalars().all())


def _object_event(**overrides) -> dict:
    """A live object report as the decoder emits it, with per-test overrides."""
    base = {
        "type": "aprs",
        "format": "object",
        "from": "G4OBJ",
        "object_name": "FIELDDAY",
        "alive": True,
        "latitude": 51.0,
        "longitude": -1.0,
        "symbol": "/E",
        "comment": "Field day",
        "path": "WIDE1-1",
        "raw": "G4OBJ>APRS:;FIELDDAY *...",
    }
    base.update(overrides)
    return base


def _message_event(**overrides) -> dict:
    """A message from M0ABC to G0XYZ as the decoder emits it, with overrides."""
    base = {
        "type": "aprs",
        "format": "message",
        "from": "M0ABC",
        "addressee": "G0XYZ",
        "message_text": "hello",
        "message_id": "42",
        "path": "WIDE1-1",
        "raw": "M0ABC>APRS::G0XYZ    :hello{42",
    }
    base.update(overrides)
    return base


# ── _coerce_finite / _coerce_text / _load_json ────────────────────────────────


class TestCoerceFinite:
    def test_finite_number_is_kept(self):
        assert aprs_store._coerce_finite("1.5") == 1.5

    def test_nan_and_infinity_are_not_readings(self):
        assert aprs_store._coerce_finite(float("nan")) is None
        assert aprs_store._coerce_finite("inf") is None

    def test_missing_is_none(self):
        assert aprs_store._coerce_finite(None) is None


class TestCoerceText:
    def test_strips_and_truncates(self):
        assert aprs_store._coerce_text("  hello world  ", limit=5) == "hello"

    def test_blank_and_missing_are_none(self):
        assert aprs_store._coerce_text("   ") is None
        assert aprs_store._coerce_text(None) is None

    def test_non_text_is_stringified(self):
        assert aprs_store._coerce_text(42) == "42"


class TestLoadJson:
    def test_reads_a_dict(self):
        assert aprs_store._load_json('{"temperature": 1}') == {"temperature": 1}

    def test_empty_unreadable_or_non_dict_is_empty(self):
        assert aprs_store._load_json(None) == {}
        assert aprs_store._load_json("") == {}
        assert aprs_store._load_json("{not json") == {}
        assert aprs_store._load_json("[1, 2]") == {}


# ── extractors ────────────────────────────────────────────────────────────────


class TestStationFromObjectEvents:
    def test_object_or_item_does_not_move_its_sender(self):
        # The object's position is the object's, not G4OBJ's.
        assert aprs_store.station_from_event(_object_event()) is None
        assert aprs_store.station_from_event(_object_event(format="item")) is None
        assert aprs_store.station_from_event(_object_event(format=None)) is None


class TestObjectFromEvent:
    def test_live_object_fields(self):
        report = aprs_store.object_from_event(_object_event(course=90, speed="12", altitude=float("nan")))
        assert report == {
            "name": "FIELDDAY",
            "alive": True,
            "kind": "object",
            "owner": "G4OBJ",
            "latitude": 51.0,
            "longitude": -1.0,
            "symbol": "/E",
            "comment": "Field day",
            "course": 90.0,
            "speed": 12.0,
            "altitude": None,
            "path": "WIDE1-1",
            "raw": "G4OBJ>APRS:;FIELDDAY *...",
        }

    def test_item_kind(self):
        assert aprs_store.object_from_event(_object_event(format="item"))["kind"] == "item"

    def test_kill_needs_only_the_name(self):
        assert aprs_store.object_from_event(_object_event(alive=False, latitude=None)) == {
            "name": "FIELDDAY",
            "alive": False,
        }

    def test_name_is_capped_at_nine_characters(self):
        assert aprs_store.object_from_event(_object_event(object_name="ABCDEFGHIJKL"))["name"] == "ABCDEFGHI"

    def test_rejects_missing_name_owner_or_position(self):
        assert aprs_store.object_from_event(_object_event(object_name="  ")) is None
        assert aprs_store.object_from_event(_object_event(**{"from": None})) is None
        assert aprs_store.object_from_event(_object_event(latitude=None)) is None
        assert aprs_store.object_from_event(_object_event(longitude=float("inf"))) is None

    def test_position_event_is_not_an_object(self):
        assert aprs_store.object_from_event(_event()) is None


class TestWeatherFromEvent:
    def test_keeps_only_allow_listed_numeric_readings(self):
        event = _event(weather={"temperature": "12.5", "humidity": 80, "pressure": "high", "ozone": 3})
        assert aprs_store.weather_from_event(event) == {"temperature": 12.5, "humidity": 80.0}

    def test_none_when_nothing_usable(self):
        assert aprs_store.weather_from_event(_event()) is None
        assert aprs_store.weather_from_event(_event(weather="sunny")) is None
        assert aprs_store.weather_from_event(_event(weather={"pressure": None, "ozone": 3})) is None

    def test_object_weather_is_not_the_senders(self):
        assert aprs_store.weather_from_event(_object_event(weather={"temperature": 1})) is None


class TestTelemetryFromEvent:
    def test_values_are_padded_and_bits_kept(self):
        event = _event(telemetry={"seq": 7, "vals": [1, "2", None], "bits": "10100000"})
        assert aprs_store.telemetry_from_event(event) == {
            "seq": "7",
            "vals": [1.0, 2.0, None, None, None],
            "bits": "10100000",
        }

    def test_extra_values_are_dropped(self):
        event = _event(telemetry={"seq": "1", "vals": [1, 2, 3, 4, 5, 6, 7]})
        assert aprs_store.telemetry_from_event(event)["vals"] == [1.0, 2.0, 3.0, 4.0, 5.0]

    def test_malformed_bits_are_dropped(self):
        for bits in ("1010", "10100002", 101):
            event = _event(telemetry={"seq": "1", "vals": [1], "bits": bits})
            assert aprs_store.telemetry_from_event(event)["bits"] is None

    def test_bits_alone_are_enough(self):
        event = _event(telemetry={"seq": "1", "vals": [], "bits": "00000001"})
        assert aprs_store.telemetry_from_event(event)["bits"] == "00000001"

    def test_none_when_nothing_usable(self):
        assert aprs_store.telemetry_from_event(_event()) is None
        assert aprs_store.telemetry_from_event(_event(telemetry="1,2,3")) is None
        assert aprs_store.telemetry_from_event(_event(telemetry={"seq": "1", "vals": "1,2"})) is None
        assert aprs_store.telemetry_from_event(_event(telemetry={"seq": "1", "vals": ["x"], "bits": "1"})) is None


class TestTelemetryDefinitionsFromEvent:
    def _definitions_event(self, **overrides) -> dict:
        base = {"format": "telemetry-message", "from": "G4TLM", "addressee": "G4TLM-1"}
        base.update(overrides)
        return base

    def test_keyed_by_addressee_with_lists_padded(self):
        event = self._definitions_event(telemetry_names=["Battery", None, "x" * 30], telemetry_units=["V"])
        callsign, definitions = aprs_store.telemetry_definitions_from_event(event)
        assert callsign == "G4TLM-1"
        assert definitions["names"] == ["Battery", "", "x" * 20] + [""] * 10
        assert definitions["units"] == ["V"] + [""] * 12
        assert "equations" not in definitions

    def test_falls_back_to_the_sender(self):
        callsign, _ = aprs_store.telemetry_definitions_from_event(
            self._definitions_event(addressee=None, telemetry_units=["V"])
        )
        assert callsign == "G4TLM"

    def test_equations_default_bad_triples(self):
        event = self._definitions_event(telemetry_equations=[[0, 0.1, 1], [1, "x", 2], "junk", [1, 2]])
        _, definitions = aprs_store.telemetry_definitions_from_event(event)
        assert definitions["equations"] == [
            [0.0, 0.1, 1.0],
            [0.0, 1.0, 0.0],
            [0.0, 1.0, 0.0],
            [0.0, 1.0, 0.0],
            [0.0, 1.0, 0.0],
        ]

    def test_bits_carry_the_title(self):
        event = self._definitions_event(telemetry_bits="11110000", telemetry_title="Weather node")
        _, definitions = aprs_store.telemetry_definitions_from_event(event)
        assert definitions == {"bits": "11110000", "title": "Weather node"}

    def test_none_when_not_definitions_or_nothing_valid(self):
        assert aprs_store.telemetry_definitions_from_event(_message_event()) is None
        assert aprs_store.telemetry_definitions_from_event(self._definitions_event(telemetry_bits="12")) is None
        assert (
            aprs_store.telemetry_definitions_from_event(
                self._definitions_event(addressee=None, telemetry_units=["V"], **{"from": None})
            )
            is None
        )


class TestMessageFromEvent:
    def test_message_fields(self):
        assert aprs_store.message_from_event(_message_event()) == {
            "kind": "message",
            "sender": "M0ABC",
            "addressee": "G0XYZ",
            "message_id": "42",
            "bulletin_id": None,
            "bulletin_group": None,
            "text": "hello",
            "path": "WIDE1-1",
            "raw": "M0ABC>APRS::G0XYZ    :hello{42",
        }

    def test_bulletin_has_no_addressee(self):
        message = aprs_store.message_from_event(
            _message_event(format="group-bulletin", bulletin_id="1", bulletin_group="WX", message_id=None)
        )
        assert message["kind"] == "group-bulletin"
        assert message["addressee"] is None
        assert message["bulletin_id"] == "1"
        assert message["bulletin_group"] == "WX"

    def test_ack_and_rej_are_responses(self):
        for response in ("ack", "rej"):
            event = _message_event(**{"from": "G0XYZ"}, addressee="M0ABC", response=response, message_text=None)
            assert aprs_store.message_from_event(event) == {
                "response": response,
                "sender": "G0XYZ",
                "addressee": "M0ABC",
                "message_id": "42",
            }

    def test_response_without_addressee_or_number_is_dropped(self):
        assert aprs_store.message_from_event(_message_event(response="ack", message_id=None)) is None
        assert aprs_store.message_from_event(_message_event(response="ack", addressee=" ")) is None

    def test_none_when_not_a_message_or_no_text_or_sender(self):
        assert aprs_store.message_from_event(_event()) is None
        assert aprs_store.message_from_event(_message_event(format="telemetry-message")) is None
        assert aprs_store.message_from_event(_message_event(message_text="  ")) is None
        assert aprs_store.message_from_event(_message_event(**{"from": None})) is None


# ── writers ───────────────────────────────────────────────────────────────────


class TestApplyObject:
    async def test_insert_move_then_kill(self, session_factory):
        await aprs_store.apply_object(aprs_store.object_from_event(_object_event()), 1000)
        await aprs_store.apply_object(aprs_store.object_from_event(_object_event(latitude=52.0)), 2000)
        rows = await _all_rows(session_factory, AprsObject)
        assert len(rows) == 1
        assert rows[0].latitude == 52.0
        assert rows[0].last_heard_ms == 2000

        await aprs_store.apply_object(aprs_store.object_from_event(_object_event(alive=False)), 3000)
        assert await _all_rows(session_factory, AprsObject) == []

    async def test_injected_session_path(self, session_factory):
        async with session_factory() as session:
            await aprs_store.apply_object(aprs_store.object_from_event(_object_event()), 1000, db=session)
            await session.commit()
        assert [row.name for row in await _all_rows(session_factory, AprsObject)] == ["FIELDDAY"]


class TestApplyReport:
    async def test_weather_and_telemetry_replace_and_definitions_merge(self, session_factory):
        await aprs_store.apply_report("G4WX", 1000, weather={"temperature": 1.0})
        await aprs_store.apply_report("G4WX", 2000, weather={"temperature": 2.0}, telemetry={"seq": "1", "vals": []})
        await aprs_store.apply_report("G4WX", 3000, definitions={"names": ["A"], "units": ["V"]})
        await aprs_store.apply_report("G4WX", 4000, definitions={"names": ["Battery"]})
        [row] = await _all_rows(session_factory, AprsStationReport)
        assert json.loads(row.weather) == {"temperature": 2.0}
        assert row.weather_ms == 2000
        assert json.loads(row.telemetry) == {"seq": "1", "vals": []}
        assert row.telemetry_ms == 2000
        assert json.loads(row.telemetry_definitions) == {"names": ["Battery"], "units": ["V"]}
        assert row.last_heard_ms == 4000

    async def test_injected_session_path(self, session_factory):
        async with session_factory() as session:
            await aprs_store.apply_report("G4WX", 1000, weather={"humidity": 50.0}, db=session)
            await session.commit()
        [row] = await _all_rows(session_factory, AprsStationReport)
        assert row.telemetry is None
        assert row.telemetry_definitions is None


class TestApplyMessage:
    async def test_repeat_is_stored_once_and_refreshed(self, session_factory):
        await aprs_store.apply_message(aprs_store.message_from_event(_message_event()), 1000)
        await aprs_store.apply_message(aprs_store.message_from_event(_message_event(path="WIDE2-1")), 2000)
        [row] = await _all_rows(session_factory, AprsMessage)
        assert row.first_heard_ms == 1000
        assert row.last_heard_ms == 2000
        assert row.path == "WIDE2-1"
        assert row.acknowledged == 0

    async def test_bulletin_repeat_matches_on_null_fields(self, session_factory):
        bulletin = aprs_store.message_from_event(_message_event(format="bulletin", bulletin_id="1", message_id=None))
        await aprs_store.apply_message(bulletin, 1000)
        await aprs_store.apply_message(bulletin, 2000)
        assert len(await _all_rows(session_factory, AprsMessage)) == 1

    async def test_different_text_is_a_new_message(self, session_factory):
        await aprs_store.apply_message(aprs_store.message_from_event(_message_event()), 1000)
        await aprs_store.apply_message(aprs_store.message_from_event(_message_event(message_text="again")), 2000)
        assert len(await _all_rows(session_factory, AprsMessage)) == 2

    async def test_ack_marks_the_answered_message_and_rej_unmarks(self, session_factory):
        await aprs_store.apply_message(aprs_store.message_from_event(_message_event()), 1000)
        # Same number but the other direction: must not be marked.
        await aprs_store.apply_message(
            aprs_store.message_from_event(_message_event(**{"from": "G0XYZ"}, addressee="M0ABC")), 1000
        )
        ack = {"response": "ack", "sender": "G0XYZ", "addressee": "M0ABC", "message_id": "42"}
        await aprs_store.apply_message(ack, 2000)
        marked = {row.sender: row.acknowledged for row in await _all_rows(session_factory, AprsMessage)}
        assert marked == {"M0ABC": 1, "G0XYZ": 0}

        await aprs_store.apply_message({**ack, "response": "rej"}, 3000)
        marked = {row.sender: row.acknowledged for row in await _all_rows(session_factory, AprsMessage)}
        assert marked == {"M0ABC": 0, "G0XYZ": 0}

    async def test_oldest_heard_are_dropped_past_the_cap(self, session_factory, monkeypatch):
        monkeypatch.setattr(aprs_store, "MAX_MESSAGES", 2)
        for heard_ms, text in ((1000, "first"), (2000, "second"), (3000, "third")):
            await aprs_store.apply_message(aprs_store.message_from_event(_message_event(message_text=text)), heard_ms)
        assert sorted(row.text for row in await _all_rows(session_factory, AprsMessage)) == ["second", "third"]

    async def test_injected_session_path(self, session_factory):
        async with session_factory() as session:
            await aprs_store.apply_message(aprs_store.message_from_event(_message_event()), 1000, db=session)
            await session.commit()
        assert len(await _all_rows(session_factory, AprsMessage)) == 1


# ── describe_telemetry ────────────────────────────────────────────────────────


class TestDescribeTelemetry:
    def test_scales_names_and_senses(self):
        telemetry = {"seq": "5", "vals": [100.0, None, 3.0], "bits": "10000001"}
        definitions = {
            # Analogue A1-A5, then digital B1-B8: "Door" names B3.
            "names": ["Battery", "", "", "", ""] + ["", "", "Door", "", "", "", "", ""],
            "units": ["V", "", "", "", ""] + ["", "", "open", "", "", "", "", ""],
            "equations": [[0.0, 0.1, 1.0], [0.0, 1.0, 0.0], [1.0, 2.0, 3.0]],
            # B3's sense is 0, so its 0 bit reads active; B1 and B8 sent 1 against a 0 sense.
            "bits": "01011110",
            "title": "Shed",
        }
        described = aprs_store.describe_telemetry(telemetry, definitions)
        assert described["sequence"] == "5"
        assert described["title"] == "Shed"
        # 0.1·100 + 1 = 11; channel 2 left out; 1·3² + 2·3 + 3 = 18.
        assert described["analog"] == [
            {"name": "Battery", "value": 11.0, "unit": "V"},
            {"name": "A3", "value": 18.0, "unit": None},
        ]
        assert described["digital"][0] == {"name": "B1", "active": False, "label": None}
        assert described["digital"][2] == {"name": "Door", "active": True, "label": "open"}
        assert described["digital"][7]["active"] is False
        assert len(described["digital"]) == 8

    def test_without_definitions_values_are_raw_and_bit_one_is_active(self):
        described = aprs_store.describe_telemetry({"seq": "1", "vals": [7.5], "bits": "10000000"}, {})
        assert described["analog"] == [{"name": "A1", "value": 7.5, "unit": None}]
        assert described["digital"][0]["active"] is True
        assert described["digital"][1]["active"] is False
        assert described["title"] is None

    def test_no_values_or_bits(self):
        described = aprs_store.describe_telemetry({"seq": None}, {})
        assert described == {"sequence": None, "title": None, "analog": [], "digital": []}


# ── snapshot, sweep and dispatch ──────────────────────────────────────────────


class TestSnapshot:
    async def test_everything_heard_in_the_window_newest_first(self, session_factory):
        await aprs_store.store_event(_event(**{"from": "G4WX"}, weather={"temperature": 9.0}), 1000)
        await aprs_store.store_event(_event(**{"from": "M0OLD"}), 2000)
        await aprs_store.store_event(_object_event(), 3000)
        await aprs_store.store_event(_message_event(), 4000)
        await aprs_store.store_event(_message_event(message_text="later"), 5000)

        snapshot = await aprs_store.get_snapshot(_NOW)
        assert [station["callsign"] for station in snapshot["stations"]] == ["M0OLD", "G4WX"]
        weather_station = snapshot["stations"][1]
        assert weather_station["weather"] == {"temperature": 9.0}
        assert weather_station["weather_ms"] == 1000
        assert weather_station["telemetry"] is None
        assert weather_station["telemetry_ms"] is None
        assert snapshot["stations"][0]["weather"] is None
        assert snapshot["stations"][0]["weather_ms"] is None
        [placed] = snapshot["objects"]
        assert placed["name"] == "FIELDDAY"
        assert placed["owner"] == "G4OBJ"
        assert placed["kind"] == "object"
        assert placed["last_heard_ms"] == 3000
        assert [message["text"] for message in snapshot["messages"]] == ["later", "hello"]
        assert snapshot["messages"][0]["acknowledged"] is False
        assert isinstance(snapshot["messages"][0]["id"], int)

    async def test_station_telemetry_is_described(self, session_factory):
        await aprs_store.store_event(_event(telemetry={"seq": "1", "vals": [5]}), 1000)
        [station] = (await aprs_store.get_snapshot(_NOW))["stations"]
        assert station["telemetry"]["analog"] == [{"name": "A1", "value": 5.0, "unit": None}]
        assert station["telemetry_ms"] == 1000
        assert station["weather"] is None

    async def test_expired_entries_are_left_out(self, session_factory):
        await aprs_store.store_event(_object_event(), 100)
        await aprs_store.store_event(_message_event(), 100)
        now = 100 + settings.aprs_station_ttl_ms + 1
        assert await aprs_store.get_snapshot(now) == {"stations": [], "objects": [], "messages": []}

    async def test_injected_session_path(self, session_factory):
        await aprs_store.store_event(_event(), 1000)
        async with session_factory() as session:
            snapshot = await aprs_store.get_snapshot(_NOW, db=session)
        assert [station["callsign"] for station in snapshot["stations"]] == ["M0ABC-9"]


class TestCleanupAllTables:
    async def test_sweeps_stations_objects_reports_and_messages(self, session_factory):
        await aprs_store.store_event(_event(weather={"temperature": 1.0}), 100)
        await aprs_store.store_event(_object_event(), 100)
        await aprs_store.store_event(_message_event(), 100)
        now = 100 + settings.aprs_station_ttl_ms + 1
        assert await aprs_store.cleanup_expired(now) == 4
        for model in (AprsStation, AprsObject, AprsStationReport, AprsMessage):
            assert await _all_rows(session_factory, model) == []


class TestStoreEvent:
    async def test_weather_station_stores_position_and_weather(self, session_factory):
        await aprs_store.store_event(_event(weather={"temperature": 1.0}), 1000)
        assert [row.callsign for row in await _all_rows(session_factory, AprsStation)] == ["M0ABC-9"]
        assert [row.callsign for row in await _all_rows(session_factory, AprsStationReport)] == ["M0ABC-9"]

    async def test_object_is_stored_without_moving_its_sender(self, session_factory):
        await aprs_store.store_event(_object_event(), 1000)
        assert await _all_rows(session_factory, AprsStation) == []
        assert [row.name for row in await _all_rows(session_factory, AprsObject)] == ["FIELDDAY"]

    async def test_telemetry_without_position_is_stored_as_a_report(self, session_factory):
        await aprs_store.store_event({"format": "telemetry", "from": "G4TLM", "telemetry": {"vals": [1]}}, 1000)
        assert await _all_rows(session_factory, AprsStation) == []
        assert [row.callsign for row in await _all_rows(session_factory, AprsStationReport)] == ["G4TLM"]

    async def test_definitions_are_stored_for_the_station_they_describe(self, session_factory):
        await aprs_store.store_event(
            {"format": "telemetry-message", "from": "G4TLM", "addressee": "G4TLM-1", "telemetry_units": ["V"]}, 1000
        )
        [row] = await _all_rows(session_factory, AprsStationReport)
        assert row.callsign == "G4TLM-1"
        assert json.loads(row.telemetry_definitions)["units"][0] == "V"
        # Definitions are messages on the air but not shown as messages.
        assert await _all_rows(session_factory, AprsMessage) == []

    async def test_event_carrying_nothing_stores_nothing(self, session_factory):
        await aprs_store.store_event({"type": "log", "raw": "G0XYZ>APRS:>status"}, 1000)
        await aprs_store.store_event({"format": "telemetry", "telemetry": {"vals": [1]}}, 1000)
        for model in (AprsStation, AprsObject, AprsStationReport, AprsMessage):
            assert await _all_rows(session_factory, model) == []

    async def test_bus_subscriber_stores_the_payload_event_off_grid(self, session_factory, monkeypatch):
        monkeypatch.setattr(aprs_store, "resolve_effective_mode", _mode("offgrid"))
        await aprs_store._on_decode_event({"event": _message_event()})
        assert len(await _all_rows(session_factory, AprsMessage)) == 1

    async def test_bus_subscriber_ignores_decoded_traffic_while_online(self, session_factory, monkeypatch):
        # Online, Land's picture is APRS-IS; an SDR still decoding must not add to it.
        monkeypatch.setattr(aprs_store, "resolve_effective_mode", _mode("online"))
        await aprs_store._on_decode_event({"event": _message_event()})
        assert await _all_rows(session_factory, AprsMessage) == []


def _mode(mode: str):
    """A stand-in for resolve_effective_mode that answers ``mode`` for Land."""

    async def resolve(domain, session):
        assert domain == "land"
        return mode

    return resolve


class TestClearAll:
    """Run when Land's source changes, so the map never mixes APRS-IS and SDR traffic."""

    async def test_removes_every_kind_of_stored_traffic_and_counts_it(self, session_factory):
        await aprs_store.store_event(_message_event(), 1000)
        await aprs_store.store_event({"format": "telemetry", "from": "G4TLM", "telemetry": {"vals": [1]}}, 1000)
        assert await aprs_store.clear_all() == 2
        for model in (AprsStation, AprsObject, AprsStationReport, AprsMessage):
            assert await _all_rows(session_factory, model) == []

    async def test_clearing_an_empty_store_removes_nothing(self, session_factory):
        assert await aprs_store.clear_all() == 0
