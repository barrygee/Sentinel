"""Shared fixtures for Air's backend tests."""

from __future__ import annotations

import pytest

from sentinel_air.services import adsb as adsb_service


@pytest.fixture(autouse=True)
def no_real_feed_calls(monkeypatch):
    """Fail any test that would reach a real ADS-B receiver.

    Tests stub `_get_response` (or `fetch_aircraft`) themselves; anything that
    gets this far was going to the network.
    """

    async def refuse_real_call(client, url):
        raise AssertionError(f"test tried to call a real ADS-B receiver: {url}")

    monkeypatch.setattr(adsb_service, "_get_response", refuse_real_call)
