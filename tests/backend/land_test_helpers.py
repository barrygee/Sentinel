"""Shared fixtures for tests of Land's APRS store.

Land stores packets decoded by an SDR only while it is off grid; online its
picture comes from APRS-IS. Tests about storing decoded packets put Land off
grid with :func:`land_offgrid` (or online with :func:`land_online`) rather
than writing the setting through the API, which would also wake the APRS
receiver and the APRS-IS feed.
"""

from __future__ import annotations

import pytest

from sentinel_land.services import aprs_store


@pytest.fixture()
def land_offgrid(monkeypatch):
    """Make Land's effective source mode off grid for the decode-event subscriber."""

    async def offgrid(domain, session):
        assert domain == "land"
        return "offgrid"

    monkeypatch.setattr(aprs_store, "resolve_effective_mode", offgrid)


@pytest.fixture()
def land_online(monkeypatch):
    """Make Land's effective source mode online for the decode-event subscriber.

    Off grid is the default, so a test about the online behaviour has to ask
    for it."""

    async def online(domain, session):
        assert domain == "land"
        return "online"

    monkeypatch.setattr(aprs_store, "resolve_effective_mode", online)
