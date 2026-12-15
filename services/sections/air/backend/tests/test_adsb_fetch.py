"""Tests for the HTTP call to the ADS-B decoder: what is asked for, and how failures surface."""

from __future__ import annotations

import httpx
import pytest
from backend.config import settings
from backend.services.upstream_rate_limit import MinimumIntervalRateLimiter, UpstreamThrottledError

from sentinel_air.services import adsb as adsb_service

# Taken at import, before conftest's autouse fixture replaces it.
REAL_GET_RESPONSE = adsb_service._get_response

REAL_ASYNC_CLIENT = httpx.AsyncClient

SNAPSHOT = {
    "now": 1.5,
    "aircraft": [{"hex": "near", "lat": 54.0, "lon": -1.5}, {"hex": "far", "lat": 10.0, "lon": 10.0}],
}


@pytest.fixture()
def decoder(monkeypatch):
    """Route decoder calls to `decoder.answer`, recording each request."""

    class FakeDecoder:
        def __init__(self) -> None:
            self.requests: list[httpx.Request] = []
            self.answer = lambda request: httpx.Response(200, json=SNAPSHOT)

        def handle(self, request: httpx.Request) -> httpx.Response:
            self.requests.append(request)
            return self.answer(request)

    fake_decoder = FakeDecoder()
    monkeypatch.setattr(adsb_service, "_get_response", REAL_GET_RESPONSE)
    monkeypatch.setattr(
        adsb_service.httpx,
        "AsyncClient",
        lambda **options: REAL_ASYNC_CLIENT(transport=httpx.MockTransport(fake_decoder.handle), **options),
    )
    # A minute between calls and no waiting: a second call to a host is refused.
    monkeypatch.setattr(adsb_service, "_adsb_rate_limiter", MinimumIntervalRateLimiter(60))
    monkeypatch.setattr(settings, "adsb_rate_limit_max_wait_ms", 0)
    return fake_decoder


async def test_reads_the_aircraft_file_and_keeps_those_in_the_area(decoder):
    result = await adsb_service.fetch_aircraft(54.0, -1.5, 50, "http://decoder.example/data")

    assert result == {"ac": [SNAPSHOT["aircraft"][0]], "total": 1, "now": 1500, "msg": "readsb"}
    (request,) = decoder.requests
    assert str(request.url) == "http://decoder.example/data/aircraft.json"
    assert request.headers["User-Agent"] == "SENTINEL/1.0"
    assert request.headers["Accept"] == "application/json"


@pytest.mark.parametrize("status", [404, 429, 500])
async def test_an_error_status_is_raised(decoder, status):
    decoder.answer = lambda request: httpx.Response(status)

    with pytest.raises(httpx.HTTPStatusError) as raised:
        await adsb_service.fetch_aircraft(54.0, -1.5, 50, "http://decoder.example/data")

    assert raised.value.response.status_code == status


async def test_an_unreachable_decoder_is_raised(decoder):
    def refuse(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    decoder.answer = refuse

    with pytest.raises(httpx.ConnectError):
        await adsb_service.fetch_aircraft(54.0, -1.5, 50, "http://decoder.example/data")


async def test_one_host_is_spaced_whatever_the_path(decoder):
    await adsb_service.fetch_aircraft(54.0, -1.5, 50, "http://decoder.example/data")

    with pytest.raises(UpstreamThrottledError):
        await adsb_service.fetch_aircraft(54.0, -1.5, 50, "http://decoder.example/other/aircraft.json")

    assert len(decoder.requests) == 1


async def test_another_host_is_not_held_back(decoder):
    await adsb_service.fetch_aircraft(54.0, -1.5, 50, "http://decoder.example/data")
    await adsb_service.fetch_aircraft(54.0, -1.5, 50, "http://second.example/data")

    assert [request.url.host for request in decoder.requests] == ["decoder.example", "second.example"]
