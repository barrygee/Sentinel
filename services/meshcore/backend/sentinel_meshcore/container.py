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
from dataclasses import replace

from sqlalchemy.ext.asyncio import AsyncEngine

from sentinel_meshcore.config import BrokerConfig, MeshcoreConfig
from sentinel_meshcore.live.broadcaster import LiveBroadcaster
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.channels import ChannelKey, ChannelKeyring
from sentinel_meshcore.packet.decoder import decode_packet
from sentinel_meshcore.packet.reader import MalformedPacketError
from sentinel_meshcore.packet_log import PacketLog
from sentinel_meshcore.sources.mqtt import mqtt_source_id
from sentinel_meshcore.sources.supervisor import SourceSupervisor, WantedBroker
from sentinel_meshcore.status import SourceStatus
from sentinel_meshcore.store.broker_passwords import BrokerPasswords
from sentinel_meshcore.store.mesh_reader import MeshReader
from sentinel_meshcore.store.mesh_store import MeshStore, RecordedPacket
from sentinel_meshcore.store.tables import MeshNode
from sentinel_meshcore.topology.directory import KnownNode, NodeDirectory
from sentinel_meshcore.topology.links import LinkCounter
from sentinel_meshcore.views import NodeView, PacketView

logger = logging.getLogger(__name__)

PRUNE_INTERVAL_S = 10 * 60
_MS_PER_HOUR = 60 * 60 * 1000


def _keyring_for(config: MeshcoreConfig) -> ChannelKeyring:
    return ChannelKeyring(ChannelKey(entry.name, bytes.fromhex(entry.key_hex)) for entry in config.channel_keys)


def _known_node(node: MeshNode) -> KnownNode:
    return KnownNode(node.public_key, node.name, node.role, node.latitude, node.longitude, node.last_heard_ms)


class UnknownBrokerError(LookupError):
    """No configured broker has this id."""


class MeshcoreContainer:
    """The live map's state for one host: its configuration, its sources and its store."""

    def __init__(self, engine: AsyncEngine, config: MeshcoreConfig | None = None) -> None:
        self._store = MeshStore(engine)
        self._directory = NodeDirectory()
        self._link_counter = LinkCounter()
        # What the API reads from: the stored rows, the packets with their routes, and the live events.
        self.reader = MeshReader(engine)
        self.packet_log = PacketLog(self.reader, self._directory)
        self.live = LiveBroadcaster()
        self._passwords = BrokerPasswords(engine)
        self._sources = SourceSupervisor(self._wanted_brokers, self.ingest)
        self._listening = True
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

    def apply_config(self, config: MeshcoreConfig, *, listening: bool = True) -> None:
        """Adopt a new configuration; the running sources follow it.

        With ``listening`` False no source connects, whatever the configuration
        lists. What was heard is still kept and pruned as configured.
        """
        self._config = config
        self._config_error = None
        self._keyring = _keyring_for(config)
        self._retention_hours = config.retention_hours
        self._listening = listening
        self._sources.notice_change()

    def refuse_config(self, error: str) -> None:
        """Record that the host's configuration was invalid; nothing listens until it is fixed."""
        self._config = MeshcoreConfig()
        self._config_error = error
        self._keyring = _keyring_for(self._config)
        self._retention_hours = None
        self._sources.notice_change()

    async def save_broker_password(self, broker_id: str, password: str) -> None:
        """Save the password for a configured broker, for its present address; "" forgets it.

        Raises:
            UnknownBrokerError: when no broker has this id.
        """
        broker = next((broker for broker in self._config.brokers if broker.id == broker_id), None)
        if broker is None:
            raise UnknownBrokerError(broker_id)
        await self._passwords.save(broker, password)
        self._sources.notice_change()

    async def forget_removed_brokers(self) -> None:
        """Forget the passwords of brokers the configuration no longer has (not while it is refused)."""
        if self._config_error is None:
            await self._passwords.forget_except({broker.id for broker in self._config.brokers})

    async def create_tables(self) -> None:
        """Create the live map's tables in the host's database, and read the passwords and nodes kept there."""
        await self._store.create_tables()
        await self._passwords.load()
        await self._load_directory()

    async def start(self) -> None:
        """Start listening and the background pruning (call :meth:`create_tables` first)."""
        self.live.reopen()
        await self._sources.start()
        if self._prune_task is None:
            self._prune_task = asyncio.create_task(self._prune_periodically(), name="meshcore-prune")

    async def stop(self) -> None:
        """Stop listening and the background work, and end the live streams."""
        self.live.end_all()
        await self._sources.stop()
        if self._prune_task is None:
            return
        self._prune_task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await self._prune_task
        self._prune_task = None

    def wake(self) -> None:
        """Shutdown hook: cancel the sources and live streams, so no open connection holds the process up."""
        self.live.end_all()
        self._sources.cancel()

    async def ingest(self, observation: PacketObservation) -> RecordedPacket | None:
        """Decode, store and pass on a packet a source heard; None when it isn't a valid MeshCore packet."""
        try:
            decoded = decode_packet(observation.raw_bytes, self._keyring)
        except MalformedPacketError as exc:
            logger.debug("MeshCore: dropped a malformed packet from %s: %s", observation.source_id, exc)
            return None
        recorded = await self._store.record(observation, decoded)
        if recorded.node is not None:
            self._directory.put(_known_node(recorded.node))
            if self.live.has_listeners:
                self.live.send("node", NodeView.of(recorded.node).to_json())
        await self._follow_route(recorded)
        return recorded

    async def _follow_route(self, recorded: RecordedPacket) -> None:
        """Count the links a new hearing shows, and send it to the open maps."""
        if recorded.packet is None or recorded.observation is None:
            return
        logged = self.packet_log.describe(recorded.packet, [recorded.observation])
        links = self._link_counter.take_new(recorded.packet_hash, logged.hearings[0].route.certain_links)
        if links:
            await self._store.count_links(links, recorded.observation.received_at_ms)
        if self.live.has_listeners:
            self.live.send("packet", PacketView.of(logged).to_json())

    async def prune_expired(self) -> None:
        """Forget what is older than the retention setting (nothing, while that isn't known)."""
        if self._retention_hours is not None:
            await self._store.prune(int(time.time() * 1000), self._retention_hours * _MS_PER_HOUR)
            await self._load_directory()

    async def _load_directory(self) -> None:
        self._directory.replace_all(_known_node(node) for node in await self.reader.nodes())

    async def _prune_periodically(self) -> None:
        while True:
            try:
                await self.prune_expired()
            except Exception:
                logger.exception("MeshCore: pruning failed; trying again in %d s", PRUNE_INTERVAL_S)
            await asyncio.sleep(PRUNE_INTERVAL_S)

    def _wanted_brokers(self) -> list[WantedBroker]:
        """The brokers to be connected to now, each with its password."""
        if not self._listening:
            return []
        return [(broker, self._passwords.password_for(broker)) for broker in self._config.brokers if broker.enabled]

    def source_statuses(self) -> list[SourceStatus]:
        """Every configured source and its state, the companion first.

        The companion radio's adapter arrives in a later change, so a configured
        companion reads ``disabled`` until then.
        """
        statuses: list[SourceStatus] = []
        companion = self._config.companion
        if companion is not None:
            where = companion.serial_device if companion.transport == "serial" else companion.tcp_host
            statuses.append(
                SourceStatus(source_id="companion", kind="companion", label=f"Companion ({where})", state="disabled")
            )
        statuses.extend(self._broker_status(broker) for broker in self._config.brokers)
        return statuses

    def _broker_status(self, broker: BrokerConfig) -> SourceStatus:
        wanted = broker.enabled and self._listening
        running = self._sources.status_of(broker) if wanted else None
        status = running or SourceStatus(
            source_id=mqtt_source_id(broker.id),
            kind="mqtt",
            label=broker.label or broker.host,
            state="connecting" if wanted else "disabled",
        )
        return replace(status, password_set=bool(self._passwords.password_for(broker)))
