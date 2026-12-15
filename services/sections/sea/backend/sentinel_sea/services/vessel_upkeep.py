"""Looks after the vessel store while Sea runs: warm start, expiry and snapshots.

The AIS decoder feeds :mod:`sentinel_sea.services.ais_store` whenever it hears a
ship. Nothing in that path drops ships that have gone quiet or saves the
picture, so this module does both on a slow tick, browser or not, and restores
the last picture at startup.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging

from backend.cache import now_ms
from backend.config import settings

from sentinel_sea.services import ais_store

logger = logging.getLogger(__name__)


class VesselUpkeep:
    """The background tick that expires and snapshots the process-wide vessel store."""

    def __init__(self) -> None:
        self._tick_task: asyncio.Task[None] | None = None
        self._last_persist_at = 0

    async def start(self) -> None:
        """Restore the last snapshot and start the tick. A failed restore only costs the warm start."""
        try:
            restored = await ais_store.store.load_snapshot(now_ms())
            if restored:
                logger.info("Sea: restored %d vessels from the last snapshot", restored)
        except Exception:
            logger.exception("Sea: could not restore the vessel snapshot")
        if self._tick_task is None:
            self._tick_task = asyncio.create_task(self._tick_loop(), name="sea-vessel-upkeep")

    async def stop(self) -> None:
        """Stop the tick and save the final picture."""
        if self._tick_task is not None:
            self._tick_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._tick_task
            self._tick_task = None
        await self._persist(force=True)

    async def run_once(self) -> None:
        """Drop expired vessels, then snapshot the store if one is due."""
        current = now_ms()
        # Swept here, once a tick, rather than on every message.
        ais_store.store.prune(current)
        if current - self._last_persist_at >= settings.sea_ais_snapshot_persist_ms:
            self._last_persist_at = current
            await self._persist()

    async def _tick_loop(self) -> None:
        while True:
            try:
                await self.run_once()
            except Exception:
                logger.exception("Sea: vessel upkeep tick failed")
            await asyncio.sleep(settings.sea_ais_tick_ms / 1000)

    async def _persist(self, *, force: bool = False) -> None:
        try:
            await ais_store.store.persist_snapshot(force=force)
        except Exception:
            logger.exception("Sea: could not save the vessel snapshot")


# Process-wide, started and stopped by Sea's lifecycle.
upkeep = VesselUpkeep()
