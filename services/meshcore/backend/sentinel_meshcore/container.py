"""Wires the MeshCore live map's parts together for one host.

A host makes one :class:`MeshcoreContainer`, hands it the current
:class:`~sentinel_meshcore.config.MeshcoreConfig`, and calls :meth:`apply_config`
whenever the operator changes it. The router reads everything it serves from
here, so the same container works under Sentinel or standalone. The host also
supplies the database engine, and runs :meth:`create_tables`, :meth:`start` and
:meth:`stop` with its own lifecycle.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import time

from sqlalchemy.ext.asyncio import AsyncEngine

from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.channels import ChannelKey, ChannelKeyring
from sentinel_meshcore.packet.decoder import decode_packet
from sentinel_meshcore.packet.reader import MalformedPacketError
from sentinel_meshcore.status import SourceStatus
from sentinel_meshcore.store.mesh_store import MeshStore, RecordedPacket

logger = logging.getLogger(__name__)

PRUNE_INTERVAL_S = 10 * 60
_MS_PER_HOUR = 60 * 60 * 1000


def _keyring_for(config: MeshcoreConfig) -> ChannelKeyring:
    return ChannelKeyring(ChannelKey(entry.name, bytes.fromhex(entry.key_hex)) for entry in config.channel_keys)


class MeshcoreContainer:
    """The live map's state for one host: its configuration, its sources and its store."""

    def __init__(self, engine: AsyncEngine, config: MeshcoreConfig | None = None) -> None:
        self._store = MeshStore(engine)
        self._prune_task: asyncio.Task[None] | None = None
        self._config = config or MeshcoreConfig()
        self._config_error: str | None = None
        self._keyring = _keyring_for(self._config)
        # How long to keep packets, or None while the operator's choice isn't known: pruning
        # by the default then could delete history they asked to keep.
        self._retention_hours = config.retention_hours if config else None

    @property
    def config(self) -> MeshcoreConfig:
        """The configuration in force."""
        return self._config

    @property
    def config_error(self) -> str | None:
        """Why the host's last configuration was refused, or None when it was accepted."""
        return self._config_error

    def apply_config(self, config: MeshcoreConfig) -> None:
        """Adopt a new configuration (sources follow it once they exist)."""
        self._config = config
        self._config_error = None
        self._keyring = _keyring_for(config)
        self._retention_hours = config.retention_hours

    def refuse_config(self, error: str) -> None:
        """Record that the host's configuration was invalid; nothing listens until it is fixed."""
        self._config = MeshcoreConfig()
        self._config_error = error
        self._keyring = _keyring_for(self._config)
        self._retention_hours = None

    async def create_tables(self) -> None:
        """Create the live map's tables in the host's database."""
        await self._store.create_tables()

    async def start(self) -> None:
        """Start the background pruning (call :meth:`create_tables` first)."""
        if self._prune_task is None:
            self._prune_task = asyncio.create_task(self._prune_periodically(), name="meshcore-prune")

    async def stop(self) -> None:
        """Stop the background work."""
        if self._prune_task is None:
            return
        self._prune_task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await self._prune_task
        self._prune_task = None

    async def ingest(self, observation: PacketObservation) -> RecordedPacket | None:
        """Decode and store a packet a source heard; None when it isn't a valid MeshCore packet."""
        try:
            decoded = decode_packet(observation.raw_bytes, self._keyring)
        except MalformedPacketError as exc:
            logger.debug("MeshCore: dropped a malformed packet from %s: %s", observation.source_id, exc)
            return None
        return await self._store.record(observation, decoded)

    async def prune_expired(self) -> None:
        """Forget what is older than the retention setting (nothing, while that isn't known)."""
        if self._retention_hours is not None:
            await self._store.prune(int(time.time() * 1000), self._retention_hours * _MS_PER_HOUR)

    async def _prune_periodically(self) -> None:
        while True:
            try:
                await self.prune_expired()
            except Exception:
                logger.exception("MeshCore: pruning failed; trying again in %d s", PRUNE_INTERVAL_S)
            await asyncio.sleep(PRUNE_INTERVAL_S)

    def source_statuses(self) -> list[SourceStatus]:
        """Every configured source and its state, the companion first.

        No source connects yet: the radio and MQTT adapters arrive in later
        changes, so a configured source reads ``disabled`` until then.
        """
        statuses: list[SourceStatus] = []
        companion = self._config.companion
        if companion is not None:
            where = companion.serial_device if companion.transport == "serial" else companion.tcp_host
            statuses.append(
                SourceStatus(source_id="companion", kind="companion", label=f"Companion ({where})", state="disabled")
            )
        for broker in self._config.brokers:
            statuses.append(
                SourceStatus(
                    source_id=f"mqtt:{broker.id}",
                    kind="mqtt",
                    label=broker.label or broker.host,
                    state="disabled",
                )
            )
        return statuses
