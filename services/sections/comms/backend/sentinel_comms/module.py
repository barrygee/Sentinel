"""Comms section lifecycle: its own tables, the daily APRS cleanup loop, the KISS TNC feed, the APRS receiver and the MeshCore live map."""

import asyncio
import contextlib
import logging
import time

from backend.modules.manifest import section_manifest
from backend.platform.lifecycle import ModuleLifecycle

from sentinel_comms.database import create_comms_tables
from sentinel_comms.services import aprs_receiver, aprs_store, mesh
from sentinel_comms.services.aprs_kiss import feed as aprs_kiss_feed

logger = logging.getLogger(__name__)

_cleanup_task: asyncio.Task[None] | None = None
_receiver_retry_task: asyncio.Task[None] | None = None


# Between cleanups, and before retrying one that failed. A failed run is
# retried soon rather than a day later: when Comms runs in its own container
# (P6.2) its first run can fall while core — which holds the retention
# setting — is still starting.
CLEANUP_INTERVAL_S = 24 * 60 * 60
CLEANUP_RETRY_S = 60

# Before retrying a startup receiver reconcile that failed: Comms's start can
# fall while core (which holds the settings) or the radio hub is still starting,
# or before the broker allows Comms's subjects.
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
    logger.info("Comms: retrying the APRS receiver reconcile every %d s until it succeeds", RECEIVER_RETRY_S)
    while True:
        await asyncio.sleep(RECEIVER_RETRY_S)
        if await aprs_receiver.reconcile_now():
            return


async def _start() -> None:
    global _cleanup_task, _receiver_retry_task
    _cleanup_task = asyncio.create_task(_daily_cleanup_loop())
    # A KISS TNC on the network, when one is set (idle otherwise).
    await aprs_kiss_feed.start()
    # The MeshCore live map's sources, from the comms.mesh* settings. A failed read
    # leaves it with none; the next settings change reads them again.
    try:
        await mesh.reload_settings()
    except Exception:
        logger.warning("Comms: could not read the MeshCore settings", exc_info=True)
    await mesh.container.start()
    # With a designated radio, start decoding now rather than when the Comms page
    # is first opened. In the background: it waits on the radio hub, and Comms
    # must finish starting (and answer its health check) whether or not the hub
    # answers.
    _receiver_retry_task = asyncio.create_task(_reconcile_receiver_until_done(), name="comms-aprs-receiver-reconcile")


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
    await aprs_kiss_feed.stop()
    await mesh.container.stop()


async def _prepare() -> None:
    """Create Comms's tables and the MeshCore live map's."""
    await create_comms_tables()
    await mesh.container.create_tables()


def _wake() -> None:
    """Shutdown hook: let go of the network connections Comms holds open."""
    aprs_kiss_feed.wake()
    mesh.container.wake()


# Core never creates Comms's tables; Comms does, in whatever database its process uses.
lifecycle = ModuleLifecycle(name="comms", prepare=_prepare, start=_start, stop=_stop, wake=_wake)

manifest = section_manifest("comms", display_name="COMMS", nav_order=40, routes=["/api/comms/"])
