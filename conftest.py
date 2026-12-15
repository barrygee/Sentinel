"""Top-level pytest fixtures.

`client` gives every router test a FastAPI TestClient backed by an in-memory
SQLite database. The schema is created from the live ORM models, so any model
change is automatically reflected in tests. Each test gets a fresh database.
"""

from __future__ import annotations

from typing import AsyncGenerator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.config import settings

# Run against the code's defaults, not the developer's `.env`. backend/config.py
# loads the repo's `.env`, which on a live machine may hold deployment keys
# (credentials files, guard settings); read when the app is imported below, they
# would change how it behaves — and so the parity goldens — depending on whose
# checkout runs the suite. Real environment variables still
# apply, as in CI. Must run before anything below imports the app.
settings.__init__(_env_file=None)
# No request guard on the apps under test: TestClient's client address is
# `testclient`, not an IP, and every test would share one rate-limit budget.
# The guard's own tests turn it on for the app they build.
settings.guard_enabled = False

from backend import models  # noqa: E402,F401 — register ORM models with Base

# Each moved section's tables, so `db_setup` builds the whole schema.
import sentinel_air.models  # noqa: E402,F401
import sentinel_land.models  # noqa: E402,F401
import sentinel_sdr.models  # noqa: E402,F401
import sentinel_sdr_manager_local.models  # noqa: E402,F401
import sentinel_sdr_manager_remote.models  # noqa: E402,F401
import sentinel_sea.models  # noqa: E402,F401
import sentinel_space.models  # noqa: E402,F401
from backend.database import Base, get_db  # noqa: E402
from tests.in_process_app import app  # noqa: E402


@pytest.fixture()
def test_engine():
    """Per-test in-memory SQLite engine. StaticPool forces every connection to
    share the same underlying in-memory database, otherwise each new connection
    sees an empty schema."""
    return create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )


@pytest.fixture()
async def db_setup(test_engine):
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await test_engine.dispose()


@pytest.fixture(autouse=True)
def core_is_up(monkeypatch):
    """A service built by `create_service` waits for core before it starts.

    Tests that run a service's lifespan point it at a core URL nothing serves,
    so that wait would never end. Here core always answers; the tests of the
    wait itself (test_platform_sdk_service, test_platform_settings_client)
    patch it back.
    """

    async def answered(waiting_for: str) -> None:
        return None

    monkeypatch.setattr("backend.platform.sdk.wait_for_core", answered)


@pytest.fixture(autouse=True)
def no_remembered_sdr_manager_sessions():
    """SDR Manager session cookies are kept per process, so one test's sign-in
    would otherwise carry into the next and change which requests it makes."""
    from sentinel_sdr_manager_remote.services.sdr_manager_client import (
        forget_sdr_manager_sessions,
    )

    forget_sdr_manager_sessions()
    yield
    forget_sdr_manager_sessions()


@pytest.fixture(autouse=True)
def no_cached_core_settings():
    """The settings client caches core's answers and keeps one HTTP client per
    process, so one test's fake core (and event loop) would otherwise answer
    the next test's reads."""
    from backend.platform.settings_client import forget_cached_settings

    forget_cached_settings()
    yield
    forget_cached_settings()


@pytest.fixture(autouse=True)
def no_cached_sdr_host_snapshot():
    """The hub caches sdr-manager-remote's host snapshot for a few seconds, so
    one test's hosts would otherwise answer the next test's radio listing."""
    from sentinel_radio.radios import forget_hosts_snapshot

    forget_hosts_snapshot()
    yield
    forget_hosts_snapshot()


@pytest.fixture(autouse=True)
def isolate_sdr_data_files(tmp_path, monkeypatch):
    """Keep tests from clobbering the committed SDR seed files.

    Frequency CRUD and the config reconcile write the curated source-of-truth
    files (backend/data/sdr_frequencies.json and sdr_bandplan.json) back to disk
    via sdr_data.write_sdr_frequencies_file / write_sdr_bandplan_file — they read
    the module-level path globals at call time. Without isolation a test run
    would overwrite those seed files with whatever the in-memory test DB held
    (e.g. a single test frequency). Redirect both paths, and the bundled seeds
    read while they are missing, into a per-test tmp dir so each test starts
    from no file at all; monkeypatch reverts them afterwards.
    """
    from sentinel_sdr.services import sdr_data

    monkeypatch.setattr(sdr_data, "FREQUENCIES_FILE", tmp_path / "sdr_frequencies.json")
    monkeypatch.setattr(sdr_data, "BANDPLAN_FILE", tmp_path / "sdr_bandplan.json")
    monkeypatch.setattr(
        sdr_data, "FREQUENCIES_SEED_FILE", tmp_path / "sdr_frequencies.json"
    )
    monkeypatch.setattr(sdr_data, "BANDPLAN_SEED_FILE", tmp_path / "sdr_bandplan.json")


@pytest.fixture()
def client(test_engine, db_setup) -> TestClient:
    """FastAPI TestClient with `get_db` overridden to use the in-memory engine."""
    TestSession = sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False
    )

    async def _override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with TestSession() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    # NOTE: not using `with TestClient(app)` — that triggers the lifespan
    # context, which kicks off a 24h background cleanup task and creates the
    # real production DB schema. We don't need the lifespan for router tests.
    c = TestClient(app)
    try:
        yield c
    finally:
        c.close()
        app.dependency_overrides.clear()


@pytest.fixture
def sample_secret(monkeypatch) -> tuple[str, str]:
    """Register `sea.sampleSecret` as a secret setting that Sea owns.

    No section has a real secret at present; the tests of how secrets are kept
    out of the public API and read by their owner need one.
    """
    from dataclasses import replace

    from backend.platform import service_access
    from backend.services import app_config

    secret = ("sea", "sampleSecret")
    monkeypatch.setattr(app_config, "SECRET_SETTING_KEYS", frozenset({secret}))
    sea_access = replace(
        service_access.CALLER_ACCESS["sea"], secret_settings=frozenset({secret})
    )
    monkeypatch.setitem(service_access.CALLER_ACCESS, "sea", sea_access)
    return secret
