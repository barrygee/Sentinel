"""Land section lifecycle: its own tables, the daily APRS cleanup loop, the APRS-IS feed and the off-grid APRS receiver."""

import asyncio
import contextlib
import logging
import time

from backend.modules.manifest import section_manifest
from backend.platform.lifecycle import ModuleLifecycle

from sentinel_land.database import create_land_tables
from sentinel_land.services import aprs_receiver, aprs_store
from sentinel_land.services.aprs_is import feed as aprs_is_feed
from sentinel_land.services.aprs_kiss import feed as aprs_kiss_feed

logger = logging.getLogger(__name__)

_cleanup_task: asyncio.Task[None] | None = None
_receiver_retry_task: asyncio.Task[None] | None = None


# Between cleanups, and before retrying one that failed. A failed run is
# retried soon rather than a day later: when Land runs in its own container
# (P6.2) its first run can fall while core — which holds the retention
# setting — is still starting.
CLEANUP_INTERVAL_S = 24 * 60 * 60
CLEANUP_RETRY_S = 60

# Before retrying a startup receiver reconcile that failed: Land's start can
# fall while core (which holds the settings) or the radio hub is still starting,
# or before the broker allows Land's subjects.
RECEIVER_RETRY_S = 60


async def _daily_cleanup_loop() -> None:
    """Run APRS-station cleanup once at startup, then every 24h (a minute after a failure)."""
    while True:
        try:
            await aprs_store.cleanup_expired(int(time.time() * 1000))
        except Exception:
            logger.exception("APRS station cleanup failed; retrying in %d s", CLEANUP_RETRY_S)
            await asyncio.sleep(CLEANUP_RETRY_S)
            continue
        await asyncio.sleep(CLEANUP_INTERVAL_S)


async def _reconcile_receiver_until_done() -> None:
    """Run the startup receiver reconcile, retrying every `RECEIVER_RETRY_S` until it succeeds once."""
    if await aprs_receiver.reconcile_now():
        return
    logger.info("Land: retrying the APRS receiver reconcile every %d s until it succeeds", RECEIVER_RETRY_S)
    while True:
        await asyncio.sleep(RECEIVER_RETRY_S)
        if await aprs_receiver.reconcile_now():
            return


async def _start() -> None:
    global _cleanup_task, _receiver_retry_task
    _cleanup_task = asyncio.create_task(_daily_cleanup_loop())
    # Online: the APRS-IS feed (it stays idle off grid, disabled or without a location).
    await aprs_is_feed.start()
    # Off grid: a KISS TNC on the network, when one is set (idle otherwise).
    await aprs_kiss_feed.start()
    # Off grid with a designated radio, start decoding now rather than when the
    # Land page is first opened; online, release a radio still decoding. In the
    # background: it waits on the radio hub, and Land must finish starting (and
    # answer its health check) whether or not the hub answers.
    _receiver_retry_task = asyncio.create_task(_reconcile_receiver_until_done(), name="land-aprs-receiver-reconcile")


async def _cancel(task: asyncio.Task[None] | None) -> None:
    """Cancel and await ``task`` so uvicorn's graceful shutdown doesn't hang on it."""
    if task is None:
        return
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task


async def _stop() -> None:
    global _cleanup_task, _receiver_retry_task
    await _cancel(_receiver_retry_task)
    await _cancel(_cleanup_task)
    _cleanup_task = _receiver_retry_task = None
    await aprs_is_feed.stop()
    await aprs_kiss_feed.stop()


# Core never creates Land's tables; Land does, in whatever database its process uses.
def _wake() -> None:
    """Shutdown hook: cancel both feeds' supervisors so uvicorn's shutdown isn't held up."""
    aprs_is_feed.wake()
    aprs_kiss_feed.wake()


lifecycle = ModuleLifecycle(name="land", prepare=create_land_tables, start=_start, stop=_stop, wake=_wake)

manifest = section_manifest("land", display_name="LAND", nav_order=40, routes=["/api/land/"])
