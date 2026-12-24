"""The UK repeater-directory HTTP surface (`/api/comms/repeaters**`).

    GET  /api/comms/repeaters       — the directory + an X-Cache state header
    POST /api/comms/repeaters/refresh — download the register once and store it
    GET  /api/comms/repeaters/file  — the same list as an editable JSON document
    POST /api/comms/repeaters/file  — replace the directory from that document

The service layer is exercised directly in `test_repeaters_service.py`; these
tests are about the HTTP contract — status codes, headers, body shape, and the
validation gate on the write path refusing a bad document with the reason named
and without changing what is served.

Upstream is stubbed (`httpx.AsyncClient` replaced) and the bundled snapshot is
redirected to a temp file, so no test reaches ukrepeater.net or reads the
committed data file.
"""

from __future__ import annotations

import json

import httpx
import pytest
from backend.cache import now_ms
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from sentinel_comms.models import RepeaterCache
from sentinel_comms.services import repeaters

REPEATERS_URL = "/api/comms/repeaters"
REPEATERS_FILE_URL = "/api/comms/repeaters/file"
REPEATERS_REFRESH_URL = "/api/comms/repeaters/refresh"


def _channel_document(**overrides: object) -> dict[str, object]:
    channel = {
        "id": 101,
        "band": "2M",
        "channel": "RV50",
        "txMhz": 145.6,
        "rxMhz": 145.0,
        "modes": ["A"],
        "ctcssHz": 94.8,
        "dmrColourCode": None,
        "heightMagl": 30,
        "erpDbw": 12.0,
        "status": "OPERATIONAL",
    }
    channel.update(overrides)
    return channel


def _station_document(**overrides: object) -> dict[str, object]:
    station = {
        "callsign": "GB3LO",
        "latitude": 51.5,
        "longitude": -0.12,
        "locator": "IO91WM",
        "location": "LONDON",
        "postcode": "SW1A",
        "region": "LON",
        "keeper": "G0ABC",
        "channels": [_channel_document()],
    }
    station.update(overrides)
    return station


@pytest.fixture()
def session_factory(test_engine, db_setup):
    """Short-lived sessions on the same in-memory engine the client uses."""
    return sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)


@pytest.fixture(autouse=True)
def isolated_bundled_snapshot(tmp_path, monkeypatch):
    """Redirect the bundled snapshot to a temp file holding one known station."""
    path = tmp_path / "uk_repeaters.json"
    path.write_text(
        json.dumps({"stations": [_station_document(callsign="GB3BUNDLED")]}),
        encoding="utf-8",
    )
    monkeypatch.setattr(repeaters, "BUNDLED_JSON_PATH", path)
    return path


@pytest.fixture(autouse=True)
def offline_upstream(monkeypatch):
    """Default every test to an unreachable upstream — no accidental network."""

    class _UnreachableAsyncClient:
        def __init__(self, **kwargs: object) -> None:
            pass

        async def __aenter__(self) -> _UnreachableAsyncClient:
            return self

        async def __aexit__(self, *exc_info: object) -> bool:
            return False

        async def get(self, url: str) -> object:
            raise httpx.ConnectError("no route to host")

    monkeypatch.setattr(repeaters.httpx, "AsyncClient", _UnreachableAsyncClient)


async def _store_cache_row(session_factory, stations: list[dict[str, object]]) -> int:
    """Seed the cache with `stations`; returns the fetched_at stamp used."""
    fetched_at = now_ms()
    async with session_factory() as session:
        session.add(
            RepeaterCache(
                cache_key=repeaters.CACHE_KEY,
                payload=json.dumps(stations),
                fetched_at=fetched_at,
            )
        )
        await session.commit()
    return fetched_at


async def _stored_stations(session_factory) -> list[dict[str, object]] | None:
    async with session_factory() as session:
        row = (
            await session.execute(select(RepeaterCache).where(RepeaterCache.cache_key == repeaters.CACHE_KEY))
        ).scalar_one_or_none()
        return None if row is None else json.loads(row.payload)


class TestGetRepeaters:
    async def test_a_stored_list_is_served_with_a_hit_header(self, client, session_factory):
        fetched_at = await _store_cache_row(
            session_factory,
            [_station_document(callsign="GB3CACHED")],
        )
        response = client.get(REPEATERS_URL)
        assert response.status_code == 200
        assert response.headers["x-cache"] == "HIT"
        body = response.json()
        assert body["source"] == "updated"
        assert body["fetchedAt"] == fetched_at
        assert [station["callsign"] for station in body["stations"]] == ["GB3CACHED"]

    async def test_nothing_stored_serves_the_bundled_snapshot(self, client):
        response = client.get(REPEATERS_URL)
        assert response.status_code == 200
        assert response.headers["x-cache"] == "BUNDLED"
        body = response.json()
        assert body["source"] == "bundled"
        assert body["fetchedAt"] is None
        assert [station["callsign"] for station in body["stations"]] == ["GB3BUNDLED"]

    async def test_directory_is_never_browser_cached(self, client):
        # The X-Cache state is decided server-side; a browser cache would pin a
        # BUNDLED payload after the operator has replaced the list.
        assert client.get(REPEATERS_URL).headers["cache-control"] == "no-store"

    async def test_unavailable_directory_is_503_without_leaking_internals(
        self, client, monkeypatch, isolated_bundled_snapshot
    ):
        isolated_bundled_snapshot.unlink()
        response = client.get(REPEATERS_URL)
        assert response.status_code == 503
        assert response.json() == {"detail": "repeater directory unavailable"}
        assert "Traceback" not in response.text

    async def test_stations_carry_the_full_channel_shape(self, client, session_factory):
        await _store_cache_row(session_factory, [_station_document()])
        station = client.get(REPEATERS_URL).json()["stations"][0]
        assert set(station) == {
            "callsign",
            "latitude",
            "longitude",
            "locator",
            "location",
            "postcode",
            "region",
            "keeper",
            "channels",
        }
        assert set(station["channels"][0]) == {
            "id",
            "band",
            "channel",
            "txMhz",
            "rxMhz",
            "modes",
            "ctcssHz",
            "dmrColourCode",
            "heightMagl",
            "erpDbw",
            "status",
        }


class TestGetRepeatersFile:
    async def test_returns_the_editable_document_shape_only(self, client, session_factory):
        await _store_cache_row(session_factory, [_station_document()])
        response = client.get(REPEATERS_FILE_URL)
        assert response.status_code == 200
        body = response.json()
        # The editable document is {stations: [...]} — no source/fetchedAt.
        assert list(body) == ["stations"]
        assert body["stations"][0]["callsign"] == "GB3LO"

    async def test_falls_back_to_the_bundled_snapshot(self, client):
        body = client.get(REPEATERS_FILE_URL).json()
        assert [station["callsign"] for station in body["stations"]] == ["GB3BUNDLED"]

    async def test_unavailable_directory_is_503(self, client, isolated_bundled_snapshot):
        isolated_bundled_snapshot.unlink()
        response = client.get(REPEATERS_FILE_URL)
        assert response.status_code == 503
        assert response.json() == {"detail": "repeater directory unavailable"}

    async def test_document_round_trips_through_the_write_endpoint(self, client):
        # What GET hands the Settings editor must be accepted verbatim by POST.
        document = client.get(REPEATERS_FILE_URL).json()
        assert client.post(REPEATERS_FILE_URL, json=document).status_code == 200


class TestPostRepeatersFile:
    async def test_replaces_the_directory_and_reports_the_count(self, client, session_factory):
        document = {
            "stations": [
                _station_document(callsign="GB3AA"),
                _station_document(callsign="GB3BB"),
            ]
        }
        response = client.post(REPEATERS_FILE_URL, json=document)
        assert response.status_code == 200
        assert response.json() == {"status": "ok", "stations": 2}
        stored = await _stored_stations(session_factory)
        assert [station["callsign"] for station in stored] == ["GB3AA", "GB3BB"]

    async def test_uploaded_directory_is_then_served_as_a_hit(self, client):
        client.post(
            REPEATERS_FILE_URL,
            json={"stations": [_station_document(callsign="GB3MINE")]},
        )
        response = client.get(REPEATERS_URL)
        assert response.headers["x-cache"] == "HIT"
        assert [station["callsign"] for station in response.json()["stations"]] == ["GB3MINE"]

    async def test_empty_station_list_is_accepted(self, client):
        response = client.post(REPEATERS_FILE_URL, json={"stations": []})
        assert response.status_code == 200
        assert response.json() == {"status": "ok", "stations": 0}

    async def test_upload_overwrites_a_previous_upload(self, client, session_factory):
        client.post(
            REPEATERS_FILE_URL,
            json={"stations": [_station_document(callsign="GB3OLD")]},
        )
        client.post(
            REPEATERS_FILE_URL,
            json={"stations": [_station_document(callsign="GB3NEW")]},
        )
        stored = await _stored_stations(session_factory)
        assert [station["callsign"] for station in stored] == ["GB3NEW"]

    @pytest.mark.parametrize(
        "body_without_stations",
        [
            pytest.param({}, id="no stations key"),
            pytest.param({"stations": None}, id="null stations"),
            pytest.param({"stations": {}}, id="stations is an object"),
            pytest.param({"stations": "GB3LO"}, id="stations is a string"),
            pytest.param({"repeaters": []}, id="wrong key"),
        ],
    )
    async def test_body_without_a_stations_array_is_400(self, client, body_without_stations):
        response = client.post(REPEATERS_FILE_URL, json=body_without_stations)
        assert response.status_code == 400
        assert response.json() == {"detail": "Body must be a JSON object with a stations array"}

    @pytest.mark.parametrize(
        "non_object_body",
        [
            pytest.param([_station_document()], id="bare array"),
            pytest.param("stations", id="bare string"),
            pytest.param(7, id="bare number"),
        ],
    )
    async def test_body_that_is_not_a_json_object_is_rejected(self, client, non_object_body):
        # FastAPI's `dict` body model refuses these before the handler runs; the
        # handler's own isinstance check is the belt-and-braces behind it.
        assert client.post(REPEATERS_FILE_URL, json=non_object_body).status_code in (
            400,
            422,
        )

    async def test_malformed_json_body_is_rejected(self, client):
        response = client.post(
            REPEATERS_FILE_URL,
            content=b"{not json",
            headers={"Content-Type": "application/json"},
        )
        assert response.status_code == 422

    @pytest.mark.parametrize(
        "invalid_station,expected_detail",
        [
            pytest.param(
                {"latitude": 0.0},
                "GB3LO: latitude out of range",
                id="position outside the uk",
            ),
            pytest.param(
                {"longitude": 100.0},
                "GB3LO: longitude out of range",
                id="longitude outside the uk",
            ),
            pytest.param({"callsign": ""}, "station callsign is required", id="missing callsign"),
            pytest.param(
                {"channels": []},
                "GB3LO: at least one channel is required",
                id="no channels",
            ),
            pytest.param(
                {"keeper": 7},
                "GB3LO: keeper must be a string or null",
                id="non-string keeper",
            ),
        ],
    )
    async def test_invalid_station_is_400_with_the_reason_named(self, client, invalid_station, expected_detail):
        response = client.post(
            REPEATERS_FILE_URL,
            json={"stations": [_station_document(**invalid_station)]},
        )
        assert response.status_code == 400
        assert response.json() == {"detail": expected_detail}

    async def test_invalid_channel_is_400_with_the_station_named(self, client):
        document = {"stations": [_station_document(channels=[_channel_document(txMhz="145.6")])]}
        response = client.post(REPEATERS_FILE_URL, json=document)
        assert response.status_code == 400
        assert response.json() == {"detail": "GB3LO: txMhz must be a number"}

    async def test_rejected_upload_leaves_the_served_directory_untouched(self, client, session_factory):
        client.post(
            REPEATERS_FILE_URL,
            json={"stations": [_station_document(callsign="GB3GOOD")]},
        )
        rejected = client.post(
            REPEATERS_FILE_URL,
            json={
                "stations": [
                    _station_document(callsign="GB3GOOD"),
                    _station_document(callsign="GB3BAD", latitude=0.0),
                ]
            },
        )
        assert rejected.status_code == 400
        stored = await _stored_stations(session_factory)
        assert [station["callsign"] for station in stored] == ["GB3GOOD"]

    async def test_duplicate_callsigns_are_400(self, client):
        document = {"stations": [_station_document(), _station_document()]}
        response = client.post(REPEATERS_FILE_URL, json=document)
        assert response.status_code == 400
        assert response.json() == {"detail": "GB3LO: listed twice"}


class TestPostRepeatersRefresh:
    async def test_stores_the_download_and_reports_count_and_time(self, client, monkeypatch):
        async def _fetch_two_stations() -> list[dict[str, object]]:
            return [_station_document(callsign="GB3AA"), _station_document(callsign="GB3BB")]

        monkeypatch.setattr(repeaters, "_fetch_upstream", _fetch_two_stations)
        monkeypatch.setattr(repeaters, "now_ms", lambda: 1_765_800_000_000)

        response = client.post(REPEATERS_REFRESH_URL)

        assert response.status_code == 200
        assert response.json() == {"status": "ok", "stations": 2, "fetchedAt": 1_765_800_000_000}
        served = client.get(REPEATERS_URL).json()
        assert served["fetchedAt"] == 1_765_800_000_000
        assert [station["callsign"] for station in served["stations"]] == ["GB3AA", "GB3BB"]

    async def test_an_unreachable_upstream_is_502_and_keeps_the_stored_list(self, client, session_factory):
        await _store_cache_row(session_factory, [_station_document(callsign="GB3MINE")])

        response = client.post(REPEATERS_REFRESH_URL)

        # The exact body: httpx's own message must not reach the client.
        assert response.status_code == 502
        assert response.json() == {
            "detail": "Couldn't get the list from ukrepeater.net. Your current list is unchanged"
        }
        stored = await _stored_stations(session_factory)
        assert [station["callsign"] for station in stored] == ["GB3MINE"]

    async def test_a_get_never_downloads(self, client, monkeypatch):
        downloads: list[str] = []

        async def _record_download() -> list[dict[str, object]]:
            downloads.append("download")
            return [_station_document()]

        monkeypatch.setattr(repeaters, "_fetch_upstream", _record_download)
        client.get(REPEATERS_REFRESH_URL)
        client.get(REPEATERS_URL)
        client.get(REPEATERS_FILE_URL)
        assert downloads == []
