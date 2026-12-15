"""Tests for reading stored TLEs and downloading them from a URL the operator typed.

`read_stored_tle` answers from the database alone: a satellite with no usable
TLE is an error, never a reason to reach for the network (ADR 0011).
"""

from __future__ import annotations

import httpx
import pytest
from backend.cache import now_ms
from backend.config import settings
from backend.platform.outbound_http import OutboundUrlRefused, UpstreamResponseTooLarge
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from sentinel_space.models import TleCache
from sentinel_space.services import tle as tle_service

# Two SGP4-valid TLEs. NOAA 20 is the satellite under test; the ISS entry is
# filler that lets a stubbed list hold more than one satellite.
NOAA_20_NORAD = "43013"
NOAA_20_TLE = (
    "NOAA 20\n"
    "1 43013U 17073A   24001.50000000  .00000073  00000-0  52843-4 0  9993\n"
    "2 43013  98.7234 100.0000 0001000  90.0000 270.0000 14.19554400320000\n"
)
ISS_TLE = (
    "ISS (ZARYA)\n"
    "1 25544U 98067A   24001.50000000  .00002182  00000-0  40000-4 0  9999\n"
    "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49012567429433\n"
)

FEED_URL = "http://192.168.1.50/tle/active.txt"


@pytest.fixture()
async def db(test_engine, db_setup) -> AsyncSession:
    """Async session on the shared in-memory test engine."""
    session_factory = sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)
    async with session_factory() as session:
        yield session


# ── read_stored_tle ──────────────────────────────────────────────────────────


@pytest.fixture()
def no_network(monkeypatch):
    """Fail the test if anything opens an HTTP client."""

    def refuse(**kwargs):
        raise AssertionError("reading a stored TLE must not open a connection")

    monkeypatch.setattr(tle_service.httpx, "AsyncClient", refuse)


@pytest.mark.usefixtures("no_network")
class TestReadStoredTle:
    async def _store(self, db: AsyncSession, *, source: str, expires_at: int) -> None:
        db.add(
            TleCache(
                cache_key=NOAA_20_NORAD,
                payload=NOAA_20_TLE,
                fetched_at=now_ms(),
                expires_at=expires_at,
                source=source,
            )
        )
        await db.commit()

    @pytest.mark.parametrize("source", ["manual", "url"])
    async def test_a_tle_in_date_is_returned_as_stored(self, db, source):
        await self._store(db, source=source, expires_at=now_ms() + 3_600_000)

        assert await tle_service.read_stored_tle(NOAA_20_NORAD, db) == NOAA_20_TLE

    async def test_an_expired_tle_is_an_error(self, db):
        await self._store(db, source="url", expires_at=now_ms() - 1)

        with pytest.raises(RuntimeError, match=f"satellite {NOAA_20_NORAD} has expired"):
            await tle_service.read_stored_tle(NOAA_20_NORAD, db)

    async def test_a_satellite_with_no_tle_is_not_found(self, db):
        with pytest.raises(RuntimeError, match=f"Satellite {NOAA_20_NORAD} not found"):
            await tle_service.read_stored_tle(NOAA_20_NORAD, db)


# ── fetch_tle_from_url ───────────────────────────────────────────────────────


class TestFetchTleFromUrl:
    async def test_fetch_tle_from_url_stores_what_the_feed_returned(self, db, monkeypatch):
        calls: list[tuple[str, float]] = []

        async def feed(url: str, timeout_s: float) -> str:
            calls.append((url, timeout_s))
            return (NOAA_20_TLE + ISS_TLE).strip()

        monkeypatch.setattr(tle_service, "_fetch_feed_text", feed)

        counts = await tle_service.fetch_tle_from_url(FEED_URL, "weather", "feed_group", db)

        assert counts == {"inserted": 2, "updated": 0}
        assert calls == [(FEED_URL, 15.0)]

        stored = await db.get(TleCache, 1)
        assert stored.source == "url"
        assert stored.expires_at - stored.fetched_at == settings.tle_manual_ttl_ms

    async def test_fetch_tle_from_url_propagates_a_refusal(self, db, monkeypatch):
        async def refused(url: str, timeout_s: float) -> str:
            raise OutboundUrlRefused("only http and https URLs can be used")

        monkeypatch.setattr(tle_service, "_fetch_feed_text", refused)

        with pytest.raises(OutboundUrlRefused):
            await tle_service.fetch_tle_from_url("ftp://x/", None, "active", db)


# ── _fetch_feed_text: the real HTTP path against a mock transport ────────────

PUBLIC_FEED_URL = "http://203.0.113.10/tle/active.txt"  # TEST-NET-3: allowed, never looked up


def _serve(monkeypatch, handler) -> dict:
    """Route the service's httpx clients to `handler`; return the kwargs each client was built with."""
    real_client = httpx.AsyncClient
    built_with: dict = {}

    def client_factory(**kwargs):
        built_with.update(kwargs)
        return real_client(transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(tle_service.httpx, "AsyncClient", client_factory)
    return built_with


class TestFetchFeedText:
    async def test_returns_the_stripped_body(self, monkeypatch):
        requested: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            requested.append(str(request.url))
            return httpx.Response(200, text="\n" + NOAA_20_TLE + "\n\n")

        built_with = _serve(monkeypatch, handler)

        text = await tle_service._fetch_feed_text(PUBLIC_FEED_URL, timeout_s=7.0)

        assert text == NOAA_20_TLE.strip()
        assert requested == [PUBLIC_FEED_URL]
        assert built_with == {"timeout": 7.0, "follow_redirects": False}

    async def test_refused_destination_sends_no_request(self, monkeypatch):
        requested: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            requested.append(str(request.url))
            return httpx.Response(200, text=NOAA_20_TLE)

        _serve(monkeypatch, handler)

        with pytest.raises(OutboundUrlRefused):
            await tle_service._fetch_feed_text("http://169.254.169.254/latest/meta-data/", timeout_s=5.0)
        assert requested == []

    async def test_error_status_raises(self, monkeypatch):
        _serve(monkeypatch, lambda request: httpx.Response(404, text="Not Found"))

        with pytest.raises(httpx.HTTPStatusError):
            await tle_service._fetch_feed_text(PUBLIC_FEED_URL, timeout_s=5.0)

    async def test_redirect_is_not_followed(self, monkeypatch):
        requested: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            requested.append(str(request.url))
            return httpx.Response(302, headers={"location": "http://127.0.0.1:8000/internal/registry"})

        _serve(monkeypatch, handler)

        with pytest.raises(httpx.HTTPStatusError):
            await tle_service._fetch_feed_text(PUBLIC_FEED_URL, timeout_s=5.0)
        # Only the original URL was requested; the redirect target never was.
        assert requested == [PUBLIC_FEED_URL]

    async def test_oversize_body_raises(self, monkeypatch):
        monkeypatch.setattr(tle_service, "TLE_RESPONSE_MAX_BYTES", 20)
        _serve(monkeypatch, lambda request: httpx.Response(200, text=NOAA_20_TLE))

        with pytest.raises(UpstreamResponseTooLarge):
            await tle_service._fetch_feed_text(PUBLIC_FEED_URL, timeout_s=5.0)

    def test_cap_is_well_above_a_list_of_every_active_satellite(self):
        # Such a list is ~2 MB; the cap must not cut a real feed short.
        assert tle_service.TLE_RESPONSE_MAX_BYTES == 16 * 1024 * 1024
