"""Keeps the running sources in step with the configuration."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol

from sentinel_meshcore.config import SourceConfig
from sentinel_meshcore.status import SourceStatus

logger = logging.getLogger(__name__)

# One APPLY can save a source and then its password; wait for both before connecting.
SETTLE_S = 0.5

# A source to listen to, with the password (or Bluetooth PIN) to use.
WantedSource = tuple[SourceConfig, str]


class RunnableSource(Protocol):
    """What the supervisor needs of a source."""

    def start(self) -> None: ...

    async def stop(self) -> None: ...

    def cancel(self) -> None: ...

    def status(self) -> SourceStatus: ...


@dataclass(frozen=True)
class _RunningSource:
    # What it was started with: anything else wanted means starting it again.
    wanted: WantedSource
    source: RunnableSource


class SourceSupervisor:
    """Starts, restarts and stops sources so that they match what is wanted.

    A source whose settings didn't change keeps its connection.
    """

    def __init__(
        self,
        wanted_sources: Callable[[], list[WantedSource]],
        make_source: Callable[[SourceConfig, str], RunnableSource],
    ) -> None:
        self._wanted_sources = wanted_sources
        self._make_source = make_source
        self._running: dict[str, _RunningSource] = {}
        self._changed = asyncio.Event()
        self._task: asyncio.Task[None] | None = None

    async def start(self) -> None:
        """Start following the configuration (idempotent)."""
        if self._task is None:
            # Made here because an event belongs to the loop that first waits on it.
            self._changed = asyncio.Event()
            await self.reconcile()
            self._task = asyncio.create_task(self._follow_changes(), name="meshcore-sources")

    async def stop(self) -> None:
        """Stop every source."""
        task, self._task = self._task, None
        if task is not None:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
        await self._stop_sources(list(self._running))

    def cancel(self) -> None:
        """Ask everything to stop without waiting, for a shutdown already under way."""
        if self._task is not None:
            self._task.cancel()
        for running in self._running.values():
            running.source.cancel()

    def notice_change(self) -> None:
        """The configuration or a password changed."""
        self._changed.set()

    def status_of(self, config: SourceConfig) -> SourceStatus | None:
        """The state of the source running for exactly this configuration, or None when there is none."""
        source = self.source_for(config)
        return source.status() if source is not None else None

    def source_for(self, config: SourceConfig) -> RunnableSource | None:
        """The source running for exactly this configuration, or None when there is none."""
        running = self._running.get(config.source_id)
        return running.source if running is not None and running.wanted[0] == config else None

    async def reconcile(self) -> None:
        """Bring the running sources in line with the wanted ones."""
        wanted_by_id = {config.source_id: (config, password) for config, password in self._wanted_sources()}
        await self._stop_sources(
            [source_id for source_id, running in self._running.items() if wanted_by_id.get(source_id) != running.wanted]
        )
        for source_id, wanted in wanted_by_id.items():
            if source_id not in self._running:
                source = self._make_source(*wanted)
                self._running[source_id] = _RunningSource(wanted, source)
                source.start()

    async def _stop_sources(self, source_ids: list[str]) -> None:
        stopping = [self._running.pop(source_id) for source_id in source_ids]
        await asyncio.gather(*(running.source.stop() for running in stopping))

    async def _follow_changes(self) -> None:
        while True:
            await self._changed.wait()
            await asyncio.sleep(SETTLE_S)
            self._changed.clear()
            try:
                await self.reconcile()
            except Exception:
                logger.exception("MeshCore: could not update the sources")
