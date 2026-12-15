"""Characterization tests for the air router. ADS-B fetches are stubbed, never sent."""

from __future__ import annotations

import logging

import httpx
import pytest
from backend.config import settings
from backend.platform import settings_client
from backend.platform.settings_client import SettingsUnavailable
from backend.services.upstream_rate_limit import UpstreamThrottledError
from sqlalchemy.exc import OperationalError
from tests.backend.air_test_helpers import assert_nothing_to_serve

from sentinel_air.services import adsb as adsb_service
from sentinel_air.services import adsb_cache, adsb_point, adsb_source

# ── /api/air/messages ─────────────────────────────────────────────────────────


class TestAirMessages:
    def test_list_empty(self, client):
        resp = client.get("/api/air/messages")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_create_returns_201(self, client):
        body = {
            "msg_id": "m1",
            "type": "flight",
            "title": "X",
            "detail": "Y",
            "ts": 100,
        }
        resp = client.post("/api/air/messages", json=body)
        assert resp.status_code == 201
        assert resp.json() == {"status": "created"}

    def test_create_is_idempotent_by_msg_id(self, client):
        body = {"msg_id": "m1", "type": "flight", "title": "X", "ts": 1}
        client.post("/api/air/messages", json=body)
        # Second create with same msg_id returns 200 'exists'
        resp = client.post("/api/air/messages", json=body)
        assert resp.status_code == 200
        assert resp.json() == {"status": "exists"}

    def test_list_returns_newest_first(self, client):
        for i, ts in enumerate([100, 300, 200]):
            client.post(
                "/api/air/messages",
                json={"msg_id": f"m{i}", "type": "flight", "title": str(i), "ts": ts},
            )
        msgs = client.get("/api/air/messages").json()
        assert [m["ts"] for m in msgs] == [300, 200, 100]

    def test_list_omits_dismissed_flag(self, client):
        client.post(
            "/api/air/messages",
            json={"msg_id": "m1", "type": "flight", "title": "X", "ts": 1},
        )
        msg = client.get("/api/air/messages").json()[0]
        assert set(msg.keys()) == {"msg_id", "type", "title", "detail", "ts", "hex"}

    def test_create_stores_the_subject_aircraft(self, client):
        client.post(
            "/api/air/messages",
            json={"msg_id": "m1", "type": "emergency", "title": "X", "ts": 1, "hex": "4ca123"},
        )
        assert client.get("/api/air/messages").json()[0]["hex"] == "4ca123"

    def test_hex_defaults_to_null(self, client):
        client.post("/api/air/messages", json={"msg_id": "m1", "type": "flight", "title": "X", "ts": 1})
        assert client.get("/api/air/messages").json()[0]["hex"] is None

    def test_dismiss_unknown_is_idempotent(self, client):
        # The endpoint is intentionally idempotent: dismissing a missing
        # message returns 200 {"status": "absent"}, not 404 (see docstring).
        resp = client.delete("/api/air/messages/does_not_exist")
        assert resp.status_code == 200
        assert resp.json() == {"status": "absent"}

    def test_dismiss_hides_from_list(self, client):
        client.post(
            "/api/air/messages",
            json={"msg_id": "m1", "type": "flight", "title": "X", "ts": 1},
        )
        resp = client.delete("/api/air/messages/m1")
        assert resp.status_code == 200
        assert resp.json() == {"status": "dismissed"}
        assert client.get("/api/air/messages").json() == []

    def test_dismiss_all_clears_list(self, client):
        for i in range(3):
            client.post(
                "/api/air/messages",
                json={"msg_id": f"m{i}", "type": "flight", "title": "X", "ts": i},
            )
        resp = client.delete("/api/air/messages")
        assert resp.status_code == 200
        assert resp.json() == {"status": "cleared"}
        assert client.get("/api/air/messages").json() == []


# ── /api/air/tracking ─────────────────────────────────────────────────────────


class TestAirTracking:
    def test_list_empty(self, client):
        resp = client.get("/api/air/tracking")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_add_returns_201(self, client):
        resp = client.post(
            "/api/air/tracking",
            json={"hex": "abc123", "callsign": "TEST", "follow": False},
        )
        assert resp.status_code == 201
        assert resp.json() == {"status": "created"}

    def test_add_persists_fields(self, client):
        client.post(
            "/api/air/tracking",
            json={"hex": "abc123", "callsign": "TEST", "follow": True},
        )
        rows = client.get("/api/air/tracking").json()
        assert len(rows) == 1
        assert rows[0]["hex"] == "abc123"
        assert rows[0]["callsign"] == "TEST"
        assert rows[0]["follow"] is True
        assert isinstance(rows[0]["added_at"], int)

    def test_add_existing_returns_200_updated(self, client):
        client.post("/api/air/tracking", json={"hex": "abc123", "callsign": "A"})
        resp = client.post(
            "/api/air/tracking",
            json={"hex": "abc123", "callsign": "B", "follow": True},
        )
        assert resp.status_code == 200
        assert resp.json() == {"status": "updated"}
        row = client.get("/api/air/tracking").json()[0]
        assert row["callsign"] == "B"
        assert row["follow"] is True

    def test_remove_existing(self, client):
        client.post("/api/air/tracking", json={"hex": "abc123"})
        resp = client.delete("/api/air/tracking/abc123")
        assert resp.status_code == 200
        assert resp.json() == {"status": "removed"}
        assert client.get("/api/air/tracking").json() == []

    def test_remove_unknown_returns_200(self, client):
        # API contract: deleting an unknown hex is idempotent — still returns "removed".
        resp = client.delete("/api/air/tracking/never_existed")
        assert resp.status_code == 200
        assert resp.json() == {"status": "removed"}


# ── /api/air/adsb/point — upstream failure handling ───────────────────────────


class TestAdsbDecoderFailures:
    """The decoder's failure branches, which decide what an outage looks like.

    These mock `fetch_aircraft` rather than hitting the network. A failure has
    to name itself in the log: otherwise a misconfigured or unreachable
    decoder is indistinguishable from "no aircraft overhead".
    """

    DECODER = "http://decoder.example/data/aircraft.json"
    POINT = "/api/air/adsb/point/54.0/-1.5/100"

    def _configure_decoder(self, client):
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": self.DECODER}})

    @staticmethod
    def _status_error(status_code: int) -> httpx.HTTPStatusError:
        request = httpx.Request("GET", "http://decoder.example/data/aircraft.json")
        response = httpx.Response(status_code, request=request)
        return httpx.HTTPStatusError("boom", request=request, response=response)

    @staticmethod
    def _air_warnings(caplog) -> str:
        """Only this router's warnings — caplog also collects httpx's INFO chatter."""
        return "\n".join(
            record.getMessage()
            for record in caplog.records
            if record.name == "sentinel_air.services.adsb_point" and record.levelno >= logging.WARNING
        )

    def _patch_fetch(self, monkeypatch, behaviour):
        """Replace the decoder fetch with `behaviour(base_url)`, recording calls."""
        calls: list[str] = []

        async def fake_fetch(lat, lon, radius, base_url):
            calls.append(base_url)
            return behaviour(base_url)

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)
        return calls

    @pytest.mark.parametrize("status_code", [403, 404, 429, 500])
    def test_an_error_status_is_logged_with_host_and_status(self, client, monkeypatch, caplog, status_code):
        """An error from the decoder must not masquerade as an empty sky."""
        self._configure_decoder(client)

        def behaviour(base_url):
            raise self._status_error(status_code)

        self._patch_fetch(monkeypatch, behaviour)

        with caplog.at_level(logging.WARNING, logger="sentinel_air.services.adsb_point"):
            resp = client.get(self.POINT)

        # No cached row exists, so the failure has nothing to serve.
        assert_nothing_to_serve(resp, "upstream")
        warnings = self._air_warnings(caplog)
        assert "decoder.example" in warnings
        assert f"HTTP {status_code}" in warnings

    def test_transport_error_warns_with_exception_name(self, client, monkeypatch, caplog):
        """An unreachable host is the other way this silently produced a blank map."""
        self._configure_decoder(client)

        def behaviour(base_url):
            raise httpx.ConnectError("no route to host")

        self._patch_fetch(monkeypatch, behaviour)

        with caplog.at_level(logging.WARNING, logger="sentinel_air.services.adsb_point"):
            resp = client.get(self.POINT)

        assert_nothing_to_serve(resp, "upstream")
        warnings = self._air_warnings(caplog)
        assert "unreachable" in warnings
        assert "ConnectError" in warnings
        assert "decoder.example" in warnings

    def test_a_throttled_call_is_not_logged(self, client, monkeypatch, caplog):
        """Our own limiter refusing a call is routine, not trouble worth a warning."""
        self._configure_decoder(client)

        def behaviour(base_url):
            raise UpstreamThrottledError()

        self._patch_fetch(monkeypatch, behaviour)

        with caplog.at_level(logging.WARNING, logger="sentinel_air.services.adsb_point"):
            resp = client.get(self.POINT)

        assert_nothing_to_serve(resp, "upstream")
        assert self._air_warnings(caplog) == ""

    def test_a_successful_fetch_calls_only_the_decoder_and_stays_quiet(self, client, monkeypatch, caplog):
        """Air has one source: a mode left set to online must not change it."""
        self._configure_decoder(client)
        client.put("/api/settings/air/sourceOverride", json={"value": "online"})
        payload = {"ac": [], "total": 0}
        calls = self._patch_fetch(monkeypatch, lambda base_url: payload)

        with caplog.at_level(logging.WARNING, logger="sentinel_air.services.adsb_point"):
            resp = client.get(self.POINT)

        assert resp.status_code == 200
        assert resp.headers["X-Cache"] == "MISS"
        assert calls == [self.DECODER]
        assert self._air_warnings(caplog) == ""


# ── /api/air/adsb/point — borrowing the nearest cached row ────────────────────


class TestAdsbNearbyCacheFallback:
    """A fetch that cannot happen for a brand-new point borrows a nearby cached row.

    The query point follows the map centre, so every pan lands on a cache key
    with no row. Before this fallback, a locally throttled or rate-limited fetch
    for such a key answered 503 — a console error on every pan — even though
    aircraft for a point a few miles away were sitting in the cache.
    """

    DECODER = "http://decoder.example/data/aircraft.json"
    # Radius 100 nm, so a row may stand in when its centre is within 50 nm.
    RADIUS = 100

    @classmethod
    def _point(cls, lat: float, lon: float, radius: int | None = None) -> str:
        return f"/api/air/adsb/point/{lat}/{lon}/{radius or cls.RADIUS}"

    def _configure_sources(self, client):
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": self.DECODER}})

    def _prime(self, client, monkeypatch, lat, lon, payload, radius=None):
        """Cache `payload` for (lat, lon) through a successful upstream fetch."""

        async def succeeding_fetch(fetch_lat, fetch_lon, fetch_radius, base_url):
            return payload

        monkeypatch.setattr(adsb_service, "fetch_aircraft", succeeding_fetch)
        resp = client.get(self._point(lat, lon, radius))
        assert resp.headers["X-Cache"] == "MISS"

    @staticmethod
    def _fail_every_fetch(monkeypatch, error: Exception):
        async def failing_fetch(fetch_lat, fetch_lon, fetch_radius, base_url):
            raise error

        monkeypatch.setattr(adsb_service, "fetch_aircraft", failing_fetch)

    @staticmethod
    def _error_status() -> httpx.HTTPStatusError:
        request = httpx.Request("GET", "http://decoder.example/data/aircraft.json")
        response = httpx.Response(503, request=request)
        return httpx.HTTPStatusError("unavailable", request=request, response=response)

    def test_throttled_fetch_serves_the_nearby_row(self, client, monkeypatch):
        self._configure_sources(client)
        payload = {"ac": [{"hex": "abc123"}], "total": 1}
        self._prime(client, monkeypatch, 54.0, -1.5, payload)
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        resp = client.get(self._point(54.3, -1.5))

        assert resp.status_code == 200
        assert resp.headers["X-Cache"] == "NEARBY"
        assert resp.json() == payload

    def test_an_error_status_serves_the_nearby_row(self, client, monkeypatch):
        self._configure_sources(client)
        payload = {"ac": [{"hex": "def456"}], "total": 1}
        self._prime(client, monkeypatch, 54.0, -1.5, payload)
        self._fail_every_fetch(monkeypatch, self._error_status())

        resp = client.get(self._point(54.3, -1.5))

        assert resp.status_code == 200
        assert resp.headers["X-Cache"] == "NEARBY"

    def test_unreachable_decoder_serves_the_nearby_row(self, client, monkeypatch):
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": [], "total": 0})
        self._fail_every_fetch(monkeypatch, httpx.ConnectError("no route to host"))

        resp = client.get(self._point(54.3, -1.5))

        assert resp.headers["X-Cache"] == "NEARBY"

    def test_the_closest_of_several_rows_wins(self, client, monkeypatch):
        self._configure_sources(client)
        # The far row is inserted first, so returning it would mean the query
        # fell back to insertion order instead of ordering by distance.
        self._prime(client, monkeypatch, 54.6, -1.5, {"ac": [{"hex": "far"}]})
        self._prime(client, monkeypatch, 54.1, -1.5, {"ac": [{"hex": "near"}]})
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        resp = client.get(self._point(54.0, -1.5))

        assert resp.json() == {"ac": [{"hex": "near"}]}

    def test_a_row_just_inside_half_the_radius_is_used(self, client, monkeypatch):
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": []})
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        # 0.8 degrees of latitude = 48 nm, under the 50 nm limit.
        resp = client.get(self._point(54.8, -1.5))

        assert resp.status_code == 200
        assert resp.headers["X-Cache"] == "NEARBY"

    def test_a_row_just_beyond_half_the_radius_is_not_used(self, client, monkeypatch):
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": []})
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        # 0.9 degrees of latitude = 54 nm, over the 50 nm limit.
        resp = client.get(self._point(54.9, -1.5))

        assert_nothing_to_serve(resp)

    def test_longitude_is_scaled_by_latitude(self, client, monkeypatch):
        """At 54N a degree of longitude is ~35 nm, not 60 nm.

        1.3 degrees east is ~46 nm there, so the row qualifies; measuring
        longitude like latitude would put it at 78 nm and wrongly refuse it.
        """
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": []})
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        resp = client.get(self._point(54.0, -0.2))

        assert resp.headers["X-Cache"] == "NEARBY"

    def test_a_row_for_another_radius_is_not_borrowed(self, client, monkeypatch):
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": []}, radius=250)
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        resp = client.get(self._point(54.0, -1.5))

        assert_nothing_to_serve(resp)

    def test_a_row_past_the_stale_window_is_not_borrowed(self, client, monkeypatch):
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": []})
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())
        # Jump the router's clock past the stale window since the row was cached.
        real_now = adsb_point.now_ms()
        monkeypatch.setattr(adsb_point, "now_ms", lambda: real_now + settings.adsb_stale_ms + 1_000)

        resp = client.get(self._point(54.3, -1.5))

        assert_nothing_to_serve(resp)

    def test_an_empty_cache_still_has_nothing_to_serve(self, client, monkeypatch):
        self._configure_sources(client)
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        resp = client.get(self._point(54.0, -1.5))

        assert_nothing_to_serve(resp, "upstream")
        assert "Retry-After" not in resp.headers

    def test_no_decoder_set_says_there_is_no_source(self, client, monkeypatch):
        async def no_decoder(domain, db, *, offgrid_default):
            return None

        monkeypatch.setattr(adsb_point, "resolve_offgrid_url", no_decoder)

        assert_nothing_to_serve(client.get(self._point(54.0, -1.5)), "no-source")

    def test_an_expired_row_for_the_point_does_not_block_borrowing(self, client, monkeypatch):
        """The slow first load: the map opens on its default centre, whose row
        was cached hours ago. That row is too old to serve, and it used to stop
        the fresh row a few miles away from being borrowed, so the map stayed
        empty (then a 503) until the next fetch."""
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": [{"hex": "hours-old"}]})
        real_now = adsb_point.now_ms()
        monkeypatch.setattr(adsb_point, "now_ms", lambda: real_now + settings.adsb_stale_ms + 1_000)
        # Freshness and staleness judged on the same jumped clock.
        monkeypatch.setattr(adsb_point, "is_fresh", lambda expires_at: expires_at > adsb_point.now_ms())
        monkeypatch.setattr(
            adsb_point,
            "is_within_stale",
            lambda fetched_at, stale_ms: adsb_point.now_ms() - fetched_at <= stale_ms,
        )
        # Cached at the jumped clock, so fresh now.
        self._prime(client, monkeypatch, 54.3, -1.5, {"ac": [{"hex": "fresh-nearby"}]})
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        resp = client.get(self._point(54.0, -1.5))

        assert resp.status_code == 200
        assert resp.headers["X-Cache"] == "NEARBY"
        assert resp.json() == {"ac": [{"hex": "fresh-nearby"}]}

    def test_the_points_own_row_inside_the_stale_window_still_wins(self, client, monkeypatch):
        """Borrowing is only for a point with nothing usable: its own recent row
        beats a nearby one, even a fresher one."""
        self._configure_sources(client)
        self._prime(client, monkeypatch, 54.0, -1.5, {"ac": [{"hex": "own"}]})
        self._prime(client, monkeypatch, 54.3, -1.5, {"ac": [{"hex": "nearby"}]})
        # Past the point's TTL (so it refetches) but inside its stale window.
        real_now = adsb_point.now_ms()
        monkeypatch.setattr(adsb_point, "now_ms", lambda: real_now + settings.adsb_stale_ms // 2)
        monkeypatch.setattr(adsb_point, "is_fresh", lambda expires_at: False)
        self._fail_every_fetch(monkeypatch, UpstreamThrottledError())

        resp = client.get(self._point(54.0, -1.5))

        assert resp.headers["X-Cache"] == "THROTTLED"
        assert resp.json() == {"ac": [{"hex": "own"}]}


# ── /api/air/adsb/point — off-grid source with no Settings field ──────────────


class TestAdsbOffgridDecoderDefault:
    """AIR reads the bundled decoder unless a stored URL says otherwise.

    The Settings › AIR › Off Grid Data Source field was removed, so this default
    is the only way a fresh install finds its aircraft.
    """

    POINT = "/api/air/adsb/point/54.0/-1.5/100"
    DECODER = "http://decoder.test:8080/data/aircraft.json"

    def _patch_fetch(self, monkeypatch):
        calls: list[str] = []

        async def fake_fetch(lat, lon, radius, base_url):
            calls.append(base_url)
            return {"ac": [], "total": 0}

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)
        return calls

    def test_reads_the_configured_decoder_when_no_url_is_stored(self, client, monkeypatch):
        monkeypatch.setattr(settings, "adsb_offgrid_url", self.DECODER)
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": ""}})
        calls = self._patch_fetch(monkeypatch)

        resp = client.get(self.POINT)

        assert resp.status_code == 200
        assert calls == [self.DECODER]

    def test_a_stored_url_still_wins(self, client, monkeypatch):
        monkeypatch.setattr(settings, "adsb_offgrid_url", self.DECODER)
        client.put(
            "/api/settings/air/offgridDataSourceURL",
            json={"value": {"url": "http://stored.test/data/aircraft.json"}},
        )
        calls = self._patch_fetch(monkeypatch)

        client.get(self.POINT)

        assert calls[0] == "http://stored.test/data/aircraft.json"


def test_offgrid_url_defaults_to_the_local_decoder():
    from backend.config import Settings

    assert Settings().adsb_offgrid_url == "http://127.0.0.1:8090/data/aircraft.json"


def test_offgrid_url_is_overridable_from_the_environment(monkeypatch):
    from backend.config import Settings

    monkeypatch.setenv("ADSB_OFFGRID_URL", "http://elsewhere:8090/data/aircraft.json")
    assert Settings().adsb_offgrid_url == "http://elsewhere:8090/data/aircraft.json"


# ── /api/air/adsb/point — feeding the server-side squawk alerts ──────────────


class TestAdsbFeedsSquawkAlerts:
    """Every fresh snapshot the map fetches goes through the squawk tracker, so
    an emergency squawk raises a stored alert whichever path fetched it."""

    POINT = "/api/air/adsb/point/54.0/-1.5/100"

    def test_a_fresh_snapshot_with_an_emergency_squawk_raises_an_alert(self, client, monkeypatch):
        from sentinel_air.services.adsb_squawk import tracker

        monkeypatch.setattr(tracker, "_squawks", {})
        snapshot = {"ac": [{"hex": "4ca123", "flight": "EIN123", "squawk": "7700", "alt_baro": 9000, "gs": 300}]}

        async def fake_fetch(lat, lon, radius, base_url):
            return snapshot

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)
        resp = client.get(self.POINT)
        assert resp.headers["X-Cache"] == "MISS"
        alerts = client.get("/api/air/messages").json()
        assert [(alert["type"], alert["title"], alert["hex"]) for alert in alerts] == [
            ("emergency", "EIN123", "4ca123")
        ]

    def test_a_cache_hit_is_not_fed_again(self, client, monkeypatch):
        from sentinel_air.services.adsb_squawk import tracker

        monkeypatch.setattr(tracker, "_squawks", {})
        observed: list[dict] = []

        async def fake_fetch(lat, lon, radius, base_url):
            return {"ac": []}

        async def record(snapshot, db):
            observed.append(snapshot)

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)
        monkeypatch.setattr(tracker, "observe", record)
        client.get(self.POINT)
        resp = client.get(self.POINT)
        assert resp.headers["X-Cache"] == "HIT"
        assert len(observed) == 1


# ── /api/air/adsb/point — the decoder is Air's only source ──────────────────


class TestTheDecoderIsTheOnlySource:
    """Air reads only the operator's decoder, whatever connectivity mode is stored.

    The regression this replaced: a decoder with no source yet answered 404,
    the resolver handed back adsb.lol as a fallback, and its aircraft filled
    an off-grid map. Sentinel no longer has an online ADS-B feed at all.
    """

    DECODER = "http://decoder.example/data/aircraft.json"
    POINT = "/api/air/adsb/point/54.0/-1.5/100"

    @staticmethod
    def _not_found() -> httpx.HTTPStatusError:
        request = httpx.Request("GET", "http://decoder.example/data/aircraft.json")
        return httpx.HTTPStatusError("no source", request=request, response=httpx.Response(404, request=request))

    @pytest.mark.parametrize("stored_mode", ["online", "offgrid"])
    @pytest.mark.parametrize(
        "decoder_failure",
        [
            pytest.param("not-found", id="decoder-404"),
            pytest.param(httpx.ConnectError("refused"), id="decoder-unreachable"),
            pytest.param(UpstreamThrottledError(), id="decoder-throttled"),
        ],
    )
    def test_a_failing_decoder_is_the_only_call(self, client, monkeypatch, decoder_failure, stored_mode):
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": self.DECODER}})
        client.put("/api/settings/air/sourceOverride", json={"value": stored_mode})
        failure = self._not_found() if decoder_failure == "not-found" else decoder_failure
        calls: list[str] = []

        async def fake_fetch(lat, lon, radius, base_url):
            calls.append(base_url)
            raise failure

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)

        response = client.get(self.POINT)

        assert calls == [self.DECODER]
        assert_nothing_to_serve(response, "upstream")


# ── /api/air/adsb/point — a failed fetch serves the cached row ──────────────


class TestAFailedFetchServesTheCachedRow:
    """A throttled or failed fetch serves the point's own row, inside the stale window."""

    DECODER = "http://decoder.example/data/aircraft.json"
    POINT = "/api/air/adsb/point/54.0/-1.5/100"
    CACHED = {"ac": [{"hex": "abc123"}], "total": 1}

    def _decoder_answers(self, monkeypatch, outcome) -> list[str]:
        calls: list[str] = []

        async def fake_fetch(lat, lon, radius, base_url):
            calls.append(base_url)
            if isinstance(outcome, Exception):
                raise outcome
            return outcome

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)
        return calls

    def _prime_expired(self, client, monkeypatch):
        """Cache CACHED for the point with a row that is already past its TTL."""
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": self.DECODER}})
        with monkeypatch.context() as zero_ttl:
            zero_ttl.setattr(settings, "adsb_ttl_ms", 0)
            self._decoder_answers(monkeypatch, self.CACHED)
            assert client.get(self.POINT).headers["X-Cache"] == "MISS"

    def test_an_unreachable_decoder_serves_the_stale_row(self, client, monkeypatch):
        self._prime_expired(client, monkeypatch)
        self._decoder_answers(monkeypatch, httpx.ConnectError("down"))

        resp = client.get(self.POINT)

        assert resp.headers["X-Cache"] == "STALE"
        assert resp.json() == self.CACHED

    def test_a_throttled_call_serves_the_row_as_throttled(self, client, monkeypatch):
        self._prime_expired(client, monkeypatch)
        self._decoder_answers(monkeypatch, UpstreamThrottledError())

        resp = client.get(self.POINT)

        assert resp.headers["X-Cache"] == "THROTTLED"
        assert resp.json() == self.CACHED

    def test_an_empty_answer_is_the_truth_and_is_cached(self, client, monkeypatch):
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": self.DECODER}})
        calls = self._decoder_answers(monkeypatch, {"ac": [], "total": 0})

        assert client.get(self.POINT).headers["X-Cache"] == "MISS"
        assert client.get(self.POINT).headers["X-Cache"] == "HIT"
        assert calls == [self.DECODER]

    def test_a_locked_database_still_serves_the_fresh_aircraft(self, client, monkeypatch):
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": self.DECODER}})
        calls = self._decoder_answers(monkeypatch, self.CACHED)
        real_store_snapshot = adsb_cache.store_snapshot

        async def locked_commit():
            raise OperationalError("INSERT", {}, Exception("database is locked"))

        def store_then_lock(db, *arguments):
            real_store_snapshot(db, *arguments)
            monkeypatch.setattr(db, "commit", locked_commit)

        monkeypatch.setattr(adsb_cache, "store_snapshot", store_then_lock)

        for _attempt in range(2):
            resp = client.get(self.POINT)
            assert resp.status_code == 200
            assert resp.headers["X-Cache"] == "BYPASS"
            assert resp.json() == self.CACHED
        # Nothing was cached, so the second poll asked the decoder again.
        assert calls == [self.DECODER, self.DECODER]


class TestEveryPollKeepsTheSquawkWatcherIdle:
    POINT = "/api/air/adsb/point/54.0/-1.5/100"

    def test_a_cache_hit_still_counts_as_a_browser_poll(self, client, monkeypatch):
        from sentinel_air.services.adsb_squawk import tracker

        async def fake_fetch(lat, lon, radius, base_url):
            return {"ac": []}

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)
        client.get(self.POINT)
        monkeypatch.setattr(tracker, "last_browser_poll_ms", 0)

        resp = client.get(self.POINT)

        assert resp.headers["X-Cache"] == "HIT"
        assert tracker.last_browser_poll_ms > 0

    def test_a_poll_that_fails_outright_still_counts(self, client, monkeypatch):
        from sentinel_air.services.adsb_squawk import tracker

        async def failing_fetch(lat, lon, radius, base_url):
            raise httpx.ConnectError("down")

        monkeypatch.setattr(adsb_service, "fetch_aircraft", failing_fetch)
        monkeypatch.setattr(tracker, "last_browser_poll_ms", 0)

        assert_nothing_to_serve(client.get(self.POINT))
        assert tracker.last_browser_poll_ms > 0


# ── /api/air/adsb/point — snapshot age, and how old a stand-in may be ────────


class TestSnapshotAge:
    """Every answer says how old its snapshot is (X-Snapshot-Age-Ms), so the map
    ages aircraft by when they were observed; and no stand-in older than the
    stale window is served, whatever the reason the fetch failed."""

    DECODER = "http://decoder.example/data/aircraft.json"
    POINT = "/api/air/adsb/point/54.0/-1.5/100"
    SNAPSHOT = {"ac": [{"hex": "abc123"}], "total": 1}

    @pytest.fixture
    def clock(self, monkeypatch) -> list[int]:
        """One controllable clock for the router and the cache helpers."""
        from backend import cache

        current = [1_800_000_000_000]
        monkeypatch.setattr(cache, "now_ms", lambda: current[0])
        monkeypatch.setattr(adsb_point, "now_ms", lambda: current[0])
        return current

    def _configure_sources(self, client):
        client.put("/api/settings/air/offgridDataSourceURL", json={"value": {"url": self.DECODER}})

    @staticmethod
    def _every_fetch(monkeypatch, outcome):
        async def fake_fetch(lat, lon, radius, base_url):
            if isinstance(outcome, Exception):
                raise outcome
            return outcome

        monkeypatch.setattr(adsb_service, "fetch_aircraft", fake_fetch)

    @staticmethod
    def _error_status() -> httpx.HTTPStatusError:
        request = httpx.Request("GET", "http://decoder.example/data/aircraft.json")
        return httpx.HTTPStatusError("unavailable", request=request, response=httpx.Response(503, request=request))

    def _prime(self, client, monkeypatch):
        self._configure_sources(client)
        self._every_fetch(monkeypatch, self.SNAPSHOT)
        response = client.get(self.POINT)
        assert response.headers["X-Cache"] == "MISS"
        return response

    def test_a_fresh_fetch_is_age_zero(self, client, monkeypatch, clock):
        assert self._prime(client, monkeypatch).headers["X-Snapshot-Age-Ms"] == "0"

    def test_a_cache_hit_reports_how_long_ago_it_was_fetched(self, client, monkeypatch, clock):
        self._prime(client, monkeypatch)
        clock[0] += 3_089

        response = client.get(self.POINT)

        assert response.headers["X-Cache"] == "HIT"
        assert response.headers["X-Snapshot-Age-Ms"] == "3089"

    def test_a_borrowed_nearby_row_reports_its_own_age(self, client, monkeypatch, clock):
        self._prime(client, monkeypatch)
        clock[0] += 12_000
        self._every_fetch(monkeypatch, UpstreamThrottledError())

        response = client.get("/api/air/adsb/point/54.1/-1.5/100")

        assert response.headers["X-Cache"] == "NEARBY"
        assert response.headers["X-Snapshot-Age-Ms"] == "12000"

    @pytest.mark.parametrize(
        ("failure", "cache_state"),
        [
            ("error_status", "STALE"),
            ("throttled", "THROTTLED"),
            ("unreachable", "STALE"),
        ],
    )
    def test_a_stand_in_inside_the_stale_window_is_served_with_its_age(
        self, client, monkeypatch, clock, failure, cache_state
    ):
        self._prime(client, monkeypatch)
        clock[0] += settings.adsb_stale_ms - 1
        error = {
            "error_status": self._error_status(),
            "throttled": UpstreamThrottledError(),
            "unreachable": httpx.ConnectError("down"),
        }[failure]
        self._every_fetch(monkeypatch, error)

        response = client.get(self.POINT)

        assert response.headers["X-Cache"] == cache_state
        assert response.headers["X-Snapshot-Age-Ms"] == str(settings.adsb_stale_ms - 1)
        assert response.json() == self.SNAPSHOT

    @pytest.mark.parametrize(
        "failure",
        ["error_status", "throttled", "unreachable"],
    )
    def test_no_stand_in_past_the_stale_window_whatever_the_failure(self, client, monkeypatch, clock, failure):
        # Before: a failed or throttled fetch served the row regardless of
        # age, so panning back to an area seen long ago showed old aircraft as live.
        self._prime(client, monkeypatch)
        clock[0] += settings.adsb_stale_ms + 1
        error = {
            "error_status": self._error_status(),
            "throttled": UpstreamThrottledError(),
            "unreachable": httpx.ConnectError("down"),
        }[failure]
        self._every_fetch(monkeypatch, error)

        assert_nothing_to_serve(client.get(self.POINT))

    def test_a_row_stamped_in_the_future_reports_age_zero_not_negative(self, client, monkeypatch, clock):
        self._prime(client, monkeypatch)
        clock[0] -= 5_000  # the host clock stepped back after the fetch

        response = client.get(self.POINT)

        assert response.headers["X-Snapshot-Age-Ms"] == "0"

    # ── X-Snapshot-Lifetime-Ms ──────────────────────────────────────────────
    # How long the snapshot was meant to stand: the cache TTL. The map dims an
    # aircraft only once it has gone unheard past that.

    LIFETIME = "X-Snapshot-Lifetime-Ms"

    def test_a_fresh_snapshot_stands_for_the_cache_ttl(self, client, monkeypatch, clock):
        assert self._prime(client, monkeypatch).headers[self.LIFETIME] == str(settings.adsb_ttl_ms)

    def test_a_cache_hit_keeps_the_lifetime_it_was_fetched_with(self, client, monkeypatch, clock):
        self._prime(client, monkeypatch)
        clock[0] += settings.adsb_ttl_ms // 2

        response = client.get(self.POINT)

        assert response.headers["X-Cache"] == "HIT"
        assert response.headers[self.LIFETIME] == str(settings.adsb_ttl_ms)

    def test_a_borrowed_nearby_row_reports_its_own_lifetime(self, client, monkeypatch, clock):
        self._prime(client, monkeypatch)
        clock[0] += 12_000
        self._every_fetch(monkeypatch, UpstreamThrottledError())

        response = client.get("/api/air/adsb/point/54.1/-1.5/100")

        assert response.headers["X-Cache"] == "NEARBY"
        assert response.headers[self.LIFETIME] == str(settings.adsb_ttl_ms)


class TestAdsbPollWhileSettingsAreUnreadable:
    """Core restarting or replying slowly must not empty the map.

    The map clears every aircraft after three failed polls, so these polls have
    to answer with cached aircraft or a 204, never an error status. `client`
    re-raises server exceptions, so an unhandled failure fails the test outright.
    """

    RADIUS = 100
    SNAPSHOT = {"ac": [{"hex": "abc123"}]}

    @classmethod
    def _point(cls, lat: float = 51.5, lon: float = -0.1) -> str:
        return f"/api/air/adsb/point/{lat}/{lon}/{cls.RADIUS}"

    def _prime(self, client, monkeypatch) -> None:
        """Cache `SNAPSHOT` for the default point through a successful fetch."""

        async def succeeding_fetch(*_args, **_kwargs):
            return self.SNAPSHOT

        monkeypatch.setattr(adsb_service, "fetch_aircraft", succeeding_fetch)
        assert client.get(self._point()).headers["X-Cache"] == "MISS"

    @staticmethod
    def _core_times_out(monkeypatch) -> None:
        """Send settings reads to core, where they hit a real `httpx.ReadTimeout`."""

        async def read_timeout(_client, method, url, **_options):
            raise httpx.ReadTimeout("timed out", request=httpx.Request(method, url))

        monkeypatch.setattr(settings_client, "settings_are_remote", lambda: True)
        monkeypatch.setattr(httpx.AsyncClient, "request", read_timeout)

    @staticmethod
    def _refuse_upstream_calls(monkeypatch) -> None:
        async def unexpected_fetch(*_args, **_kwargs):
            raise AssertionError("no source is known, so the decoder must not be called")

        monkeypatch.setattr(adsb_service, "fetch_aircraft", unexpected_fetch)

    def test_serves_the_cached_snapshot_when_core_times_out(self, client, monkeypatch):
        self._prime(client, monkeypatch)
        self._core_times_out(monkeypatch)
        self._refuse_upstream_calls(monkeypatch)

        response = client.get(self._point())

        assert response.status_code == 200
        assert response.json() == self.SNAPSHOT
        assert response.headers["X-Cache"] == "NO-SETTINGS"

    def test_borrows_a_nearby_snapshot_for_a_panned_map(self, client, monkeypatch):
        self._prime(client, monkeypatch)
        self._core_times_out(monkeypatch)

        # 0.5 degrees of latitude is 30 nm, inside half the 100 nm radius.
        response = client.get(self._point(lat=52.0))

        assert response.json() == self.SNAPSHOT
        assert response.headers["X-Cache"] == "NO-SETTINGS"

    def test_a_snapshot_too_far_away_is_not_borrowed(self, client, monkeypatch):
        self._prime(client, monkeypatch)
        self._core_times_out(monkeypatch)

        # 2 degrees of latitude is 120 nm, past half the 100 nm radius.
        response = client.get(self._point(lat=53.5))

        assert_nothing_to_serve(response, "settings")

    def test_nothing_cached_answers_204_not_an_error(self, client, monkeypatch):
        self._core_times_out(monkeypatch)

        assert_nothing_to_serve(client.get(self._point()), "settings")

    def test_a_snapshot_past_the_stale_window_is_not_served(self, client, monkeypatch):
        self._prime(client, monkeypatch)
        self._core_times_out(monkeypatch)
        monkeypatch.setattr(settings, "adsb_stale_ms", -1000)

        assert_nothing_to_serve(client.get(self._point()), "settings")

    def test_a_failure_on_the_decoder_url_read_is_caught_too(self, client, monkeypatch):
        """The last settings read of the poll, after the receiver's position."""
        self._prime(client, monkeypatch)

        async def unavailable(_domain, _db, **_options):
            raise SettingsUnavailable("core settings API unreachable")

        monkeypatch.setattr(adsb_point, "resolve_offgrid_url", unavailable)
        self._refuse_upstream_calls(monkeypatch)

        assert client.get(self._point()).headers["X-Cache"] == "NO-SETTINGS"

    def test_a_failure_on_the_receiver_read_is_caught_too(self, client, monkeypatch):
        async def unavailable(_db):
            raise SettingsUnavailable("core settings API unreachable")

        monkeypatch.setattr(adsb_source, "receiver_location", unavailable)

        assert_nothing_to_serve(client.get(self._point()), "settings")

    def test_logs_one_warning_naming_the_failure(self, client, monkeypatch, caplog):
        self._core_times_out(monkeypatch)

        with caplog.at_level(logging.WARNING, logger=adsb_point.__name__):
            client.get(self._point())

        warnings = [record.getMessage() for record in caplog.records if record.name == adsb_point.__name__]
        assert len(warnings) == 1
        assert "served without settings" in warnings[0]

    def test_fetches_again_once_core_answers(self, client, monkeypatch):
        self._prime(client, monkeypatch)
        with monkeypatch.context() as outage:
            self._core_times_out(outage)
            assert client.get(self._point()).headers["X-Cache"] == "NO-SETTINGS"

        assert client.get(self._point()).headers["X-Cache"] == "HIT"
