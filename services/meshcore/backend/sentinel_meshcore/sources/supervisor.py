"""Keeps the running sources in step with the configuration."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import Callable

from sentinel_meshcore.config import BrokerConfig
from sentinel_meshcore.sources.mqtt import Ingest, MqttBrokerSource, mqtt_source_id
from sentinel_meshcore.status import SourceStatus

logger = logging.getLogger(__name__)

# One APPLY can save a broker and then its password; wait for both before connecting.
SETTLE_S = 0.5

# A broker to listen to, with the password to use.
WantedBroker = tuple[BrokerConfig, str]


class SourceSupervisor:
    """Starts, restarts and stops sources so that they match what is wanted.

    A source whose settings didn't change keeps its connection.
    """

    def __init__(
        self,
        wanted_brokers: Callable[[], list[WantedBroker]],
        ingest: Ingest,
        *,
        make_source: Callable[[BrokerConfig, str, Ingest], MqttBrokerSource] = MqttBrokerSource,
    ) -> None:
        self._wanted_brokers = wanted_brokers
        self._ingest = ingest
        self._make_source = make_source
        self._running: dict[str, MqttBrokerSource] = {}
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
        for source in self._running.values():
            source.cancel()

    def notice_change(self) -> None:
        """The configuration or a password changed."""
        self._changed.set()

    def status_of(self, broker: BrokerConfig) -> SourceStatus | None:
        """The state of the source running for exactly this broker, or None when there is none."""
        source = self._running.get(mqtt_source_id(broker.id))
        return source.status() if source is not None and source.broker == broker else None

    async def reconcile(self) -> None:
        """Bring the running sources in line with the wanted ones."""
        wanted = {mqtt_source_id(broker.id): (broker, password) for broker, password in self._wanted_brokers()}
        outdated = [
            source_id
            for source_id, source in self._running.items()
            if wanted.get(source_id) != (source.broker, source.password)
        ]
        await self._stop_sources(outdated)
        for source_id, (broker, password) in wanted.items():
            if source_id not in self._running:
                source = self._make_source(broker, password, self._ingest)
                self._running[source_id] = source
                source.start()

    async def _stop_sources(self, source_ids: list[str]) -> None:
        sources = [self._running.pop(source_id) for source_id in source_ids]
        await asyncio.gather(*(source.stop() for source in sources))

    async def _follow_changes(self) -> None:
        while True:
            await self._changed.wait()
            await asyncio.sleep(SETTLE_S)
            self._changed.clear()
            try:
                await self.reconcile()
            except Exception:
                logger.exception("MeshCore: could not update the sources")
