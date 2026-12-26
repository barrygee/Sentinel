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
from collections.abc import Sequence
from dataclasses import replace

from sqlalchemy.ext.asyncio import AsyncEngine

from sentinel_meshcore.config import BrokerConfig, CompanionConfig, MeshcoreConfig, SourceConfig
from sentinel_meshcore.live.broadcaster import LiveBroadcaster
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.channels import ChannelKey, ChannelKeyring, split_sender
from sentinel_meshcore.packet.decoder import decode_packet
from sentinel_meshcore.packet.reader import MalformedPacketError
from sentinel_meshcore.packet_log import PacketLog
from sentinel_meshcore.radio_reports import ReportedMessage, ReportedRadio
from sentinel_meshcore.reported_node import ReportedNode
from sentinel_meshcore.sending.login import SendingLogin
from sentinel_meshcore.sending.message_sender import MessageSender
from sentinel_meshcore.sending.scopes import ChannelScopes
from sentinel_meshcore.sources.companion import CompanionSource
from sentinel_meshcore.sources.mqtt import MqttBrokerSource
from sentinel_meshcore.sources.supervisor import RunnableSource, SourceSupervisor, WantedSource
from sentinel_meshcore.status import SourceStatus
from sentinel_meshcore.store.known_radios import KnownRadios
from sentinel_meshcore.store.mesh_reader import MeshReader
from sentinel_meshcore.store.mesh_store import MeshStore, ReadableMessage, RecordedPacket
from sentinel_meshcore.store.source_passwords import SourcePasswords
from sentinel_meshcore.store.tables import MeshNode
from sentinel_meshcore.topology.directory import KnownNode, NodeDirectory
from sentinel_meshcore.topology.links import LinkCounter
from sentinel_meshcore.views import NodeView, PacketView

logger = logging.getLogger(__name__)

PRUNE_INTERVAL_S = 10 * 60
MIN_PRUNE_INTERVAL_S = 30
_MS_PER_MINUTE = 60 * 1000


def _keyring_for(config: MeshcoreConfig, radio_channels: Sequence[ChannelKey]) -> ChannelKeyring:
    return ChannelKeyring(
        (ChannelKey(entry.name, bytes.fromhex(entry.key_hex)) for entry in config.channel_keys), radio_channels
    )


def _known_node(node: MeshNode) -> KnownNode:
    return KnownNode(node.public_key, node.name, node.role, node.latitude, node.longitude, node.last_heard_ms)


class UnknownBrokerError(LookupError):
    """No configured broker has this id."""


class NoBluetoothRadioError(LookupError):
    """The configuration has no Bluetooth companion radio."""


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
        self._passwords = SourcePasswords(engine)
        self._known_radios = KnownRadios(engine)
        self._sources = SourceSupervisor(self._wanted_sources, self._make_source)
        # Sends the operator's messages, and holds the login that needs.
        self.sender = MessageSender(
            SendingLogin(engine),
            ChannelScopes(engine),
            self._known_radios,
            self._store,
            self.reader,
            self._companion_source,
            self._channel_label,
        )
        self._listening = True
        self._prune_task: asyncio.Task[None] | None = None
        self._config = config or MeshcoreConfig()
        self._config_error: str | None = None
        # The companion radio's channels, for as long as that radio is configured. Never stored.
        self._radio_channels: tuple[ChannelKey, ...] = ()
        self._keyring = _keyring_for(self._config, self._radio_channels)
        # How long to keep packets, or None while the operator's choice isn't known: pruning
        # by the default then could delete history they asked to keep.
        self._retention_minutes = config.retention_minutes if config else None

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
        if config.companion != self._config.companion:
            self._radio_channels = ()
        self._config = config
        self._config_error = None
        self._keyring = _keyring_for(config, self._radio_channels)
        self._retention_minutes = config.retention_minutes
        self._listening = listening
        self._sources.notice_change()

    def refuse_config(self, error: str) -> None:
        """Record that the host's configuration was invalid; nothing listens until it is fixed."""
        self._config = MeshcoreConfig()
        self._config_error = error
        self._radio_channels = ()
        self._keyring = _keyring_for(self._config, self._radio_channels)
        self._retention_minutes = None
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

    async def save_radio_pin(self, pin: str) -> None:
        """Save the Bluetooth companion radio's PIN, for the radio now configured; "" forgets it.

        Raises:
            NoBluetoothRadioError: when no Bluetooth companion is configured.
        """
        companion = self._config.companion
        if companion is None or companion.transport != "ble":
            raise NoBluetoothRadioError
        await self._passwords.save(companion, pin)
        self._sources.notice_change()

    async def forget_removed_sources(self) -> None:
        """Forget the passwords of sources the configuration no longer has (not while it is refused)."""
        if self._config_error is None:
            await self._passwords.forget_except({source.password_id for source in self._config.sources})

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

    async def learn_nodes(self, nodes: Sequence[ReportedNode]) -> None:
        """Take the nodes the companion radio knows, itself among them."""
        for node in await self._store.record_reported_nodes(nodes, int(time.time() * 1000)):
            self._directory.put(_known_node(node))
            if self.live.has_listeners:
                self.live.send("node", NodeView.of(node).to_json())
                # Lets the open maps read as we go: hundreds at once would look like a stalled one.
                await asyncio.sleep(0)

    async def learn_radio(self, radio: ReportedRadio) -> None:
        """Remember the companion radio, for when it is away."""
        await self._known_radios.record(radio, int(time.time() * 1000))

    def learn_channels(self, channels: Sequence[ChannelKey]) -> None:
        """Read the companion radio's channels too, until another radio is configured."""
        self._radio_channels = tuple(channels)
        self._keyring = _keyring_for(self._config, self._radio_channels)

    async def take_message(self, message: ReportedMessage) -> None:
        """Store a message the companion radio decoded, unless we read it from its packet."""
        if message.channel is not None:
            sender_name, text = split_sender(message.text)
            readable = ReadableMessage(
                text=text,
                sender_timestamp=message.sender_timestamp,
                sender_name=sender_name,
                channel_name=self._channel_label(message.channel),
            )
        else:
            peer = self._node_with_prefix(message.peer_key_prefix)
            author = self._node_with_prefix(message.author_key_prefix) if message.author_key_prefix else peer
            readable = ReadableMessage(
                text=message.text,
                sender_timestamp=message.sender_timestamp,
                sender_name=author.name if author else None,
                peer_public_key=peer.public_key if peer else message.peer_key_prefix,
            )
        await self._store.record_message(readable, int(time.time() * 1000))

    async def message_delivered(self, message_id: int) -> None:
        """Record that a direct message sent from here arrived."""
        await self._store.confirm_delivery(message_id)

    def _channel_label(self, channel: ChannelKey) -> str:
        """What a channel is called here: the operator's name for its key wins over the radio's."""
        return self._keyring.name_of(channel.key) or channel.name

    def _companion_source(self) -> CompanionSource | None:
        """The companion radio's connection, or None when there is none."""
        companion = self._config.companion
        source = self._sources.source_for(companion) if companion is not None else None
        return source if isinstance(source, CompanionSource) else None

    def _node_with_prefix(self, key_prefix: str | None) -> KnownNode | None:
        """The one node whose key starts so, or None when there is none or it could be several."""
        if not key_prefix:
            return None
        nodes = self._directory.with_prefix(key_prefix, relays_only=False)
        return nodes[0] if len(nodes) == 1 else None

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
        if self._retention_minutes is not None:
            await self._store.prune(int(time.time() * 1000), self._retention_minutes * _MS_PER_MINUTE)
            await self._load_directory()

    async def _load_directory(self) -> None:
        self._directory.replace_all(_known_node(node) for node in await self.reader.nodes())

    async def _prune_periodically(self) -> None:
        while True:
            try:
                await self.prune_expired()
            except Exception:
                logger.exception("MeshCore: pruning failed; trying again in %d s", self._prune_interval_s())
            await asyncio.sleep(self._prune_interval_s())

    def _prune_interval_s(self) -> float:
        """Often enough that a short history is gone soon after its time."""
        if self._retention_minutes is None:
            return PRUNE_INTERVAL_S
        return min(PRUNE_INTERVAL_S, max(MIN_PRUNE_INTERVAL_S, self._retention_minutes * 60 / 10))

    def _wanted_sources(self) -> list[WantedSource]:
        """The sources to be connected to now, each with its password."""
        if not self._listening:
            return []
        return [(source, self._passwords.password_for(source)) for source in self._config.sources if source.enabled]

    def _make_source(self, config: SourceConfig, password: str) -> RunnableSource:
        if isinstance(config, CompanionConfig):
            return CompanionSource(config, password, self)
        return MqttBrokerSource(config, password, self.ingest)

    def source_statuses(self) -> list[SourceStatus]:
        """Every configured source and its state, the companion first."""
        return [self._status_of(source) for source in self._config.sources]

    def _status_of(self, source: SourceConfig) -> SourceStatus:
        wanted = source.enabled and self._listening
        running = self._sources.status_of(source) if wanted else None
        status = running or SourceStatus(
            source_id=source.source_id,
            kind="mqtt" if isinstance(source, BrokerConfig) else "companion",
            label=source.display_name,
            state="connecting" if wanted else "disabled",
        )
        return replace(status, password_set=bool(self._passwords.password_for(source)))
