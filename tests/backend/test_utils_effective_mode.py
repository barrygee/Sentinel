"""
tests/backend/test_utils_effective_mode.py

Tests for backend/utils.py::resolve_effective_mode — the source-selection
precedence for domains whose sources are not URLs.

Land is the case in point: its online source is APRS-IS and its off-grid source
is a local SDR decoder, so there is no URL pair to resolve, but
the *choice* must be made exactly as `resolve_domain_urls` makes it. If the two
ever disagreed, Sentinel would hold a dongle while reading stations from the
internet, or read locally while decoding nothing.
"""

import pytest
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from backend.db_helpers import upsert_setting
from backend.utils import resolve_effective_mode


@pytest.fixture
async def db(test_engine, db_setup):
    factory = sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False
    )
    async with factory() as session:
        yield session


class TestResolveEffectiveMode:
    async def test_defaults_to_offgrid_when_nothing_is_set(self, db):
        # Sentinel is off grid first: with nothing stored it must not reach
        # for an internet feed.
        assert await resolve_effective_mode("land", db) == "offgrid"

    @pytest.mark.parametrize("mode", ["online", "offgrid"])
    async def test_follows_the_global_connectivity_mode(self, db, mode):
        await upsert_setting(db, "app", "connectivityMode", mode)
        assert await resolve_effective_mode("land", db) == mode

    @pytest.mark.parametrize("override", ["online", "offgrid"])
    async def test_a_domain_override_beats_the_global_mode(self, db, override):
        # The whole point of the per-domain override: one domain can be pinned
        # while the rest follow the app-wide setting.
        await upsert_setting(
            db,
            "app",
            "connectivityMode",
            "online" if override == "offgrid" else "offgrid",
        )
        await upsert_setting(db, "land", "sourceOverride", override)
        assert await resolve_effective_mode("land", db) == override

    async def test_auto_override_defers_to_the_global_mode(self, db):
        await upsert_setting(db, "app", "connectivityMode", "offgrid")
        await upsert_setting(db, "land", "sourceOverride", "auto")
        assert await resolve_effective_mode("land", db) == "offgrid"

    async def test_an_unrecognised_override_defers_to_the_global_mode(self, db):
        await upsert_setting(db, "app", "connectivityMode", "offgrid")
        await upsert_setting(db, "land", "sourceOverride", "nonsense")
        assert await resolve_effective_mode("land", db) == "offgrid"

    async def test_an_unrecognised_global_mode_falls_back_to_offgrid(self, db):
        # Anything that is not exactly "online" or "offgrid" reads as unset,
        # so it lands on the off-grid default rather than being trusted.
        await upsert_setting(db, "app", "connectivityMode", "nonsense")
        assert await resolve_effective_mode("land", db) == "offgrid"

    async def test_an_empty_global_mode_falls_back_to_offgrid(self, db):
        await upsert_setting(db, "app", "connectivityMode", "")
        assert await resolve_effective_mode("land", db) == "offgrid"

    async def test_another_domains_override_is_ignored(self, db):
        # Only the named domain's override counts; reading a sibling's would
        # couple two domains that are meant to be independent.
        # Air is pinned online, the opposite of the default, so reading it
        # by mistake would show.
        await upsert_setting(db, "air", "sourceOverride", "online")
        assert await resolve_effective_mode("land", db) == "offgrid"

    async def test_resolves_per_domain_independently(self, db):
        await upsert_setting(db, "app", "connectivityMode", "online")
        await upsert_setting(db, "land", "sourceOverride", "offgrid")
        assert await resolve_effective_mode("land", db) == "offgrid"
        assert await resolve_effective_mode("air", db) == "online"


class TestDerivingFromOneRead:
    """effective_mode_of / domain_urls_of answer from a map read once (P6.4):
    in a section's own container every read is a round trip to core."""

    def test_effective_mode_prefers_the_sections_override(self):
        from backend.utils import effective_mode_of

        settings_map = {
            "land.sourceOverride": "offgrid",
            "app.connectivityMode": "online",
        }

        assert effective_mode_of("land", settings_map) == "offgrid"

    def test_effective_mode_falls_back_to_the_app_mode_then_offgrid(self):
        from backend.utils import effective_mode_of

        assert effective_mode_of("land", {"app.connectivityMode": "online"}) == "online"
        assert effective_mode_of("land", {}) == "offgrid"

    def test_effective_mode_ignores_another_sections_override(self):
        from backend.utils import effective_mode_of

        assert effective_mode_of("land", {"air.sourceOverride": "online"}) == "offgrid"

    def test_urls_follow_the_mode(self):
        from backend.utils import domain_urls_of

        settings_map = {
            "land.onlineUrl": "wss://online.test/stream",
            "land.offgridSource": {"url": "http://box.test/aprs"},
        }

        assert domain_urls_of(
            "land", {**settings_map, "land.sourceOverride": "online"}
        ) == (
            "wss://online.test/stream",
            "http://box.test/aprs",
        )
        # Off grid (also the mode when nothing is set) never falls back to the
        # online source.
        assert domain_urls_of("land", settings_map) == (
            "http://box.test/aprs",
            None,
        )

    def test_urls_use_the_defaults_when_unset(self):
        from backend.utils import domain_urls_of

        assert domain_urls_of(
            "land", {"land.sourceOverride": "online"}, online_default="wss://default.test"
        ) == (
            "wss://default.test",
            None,
        )
        # With no mode stored at all, the off-grid default is the one used.
        assert domain_urls_of(
            "land",
            {},
            online_default="wss://default.test",
            offgrid_default="http://d.test",
        ) == (
            "http://d.test",
            None,
        )

    async def test_the_map_is_one_namespace_plus_the_app_mode(self, db):
        from backend.db_helpers import upsert_setting
        from backend.utils import domain_settings_map

        await upsert_setting(db, "land", "enabled", True)
        await upsert_setting(db, "app", "connectivityMode", "offgrid")
        await upsert_setting(db, "app", "location", {"latitude": 1, "longitude": 2})
        await upsert_setting(db, "air", "sourceOverride", "online")

        assert await domain_settings_map("land", db) == {
            "land.enabled": True,
            "app.connectivityMode": "offgrid",
        }
