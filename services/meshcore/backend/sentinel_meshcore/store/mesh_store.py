"""Files what the sources hear: packets, who heard them, nodes, channels and messages."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Iterable
from dataclasses import asdict, dataclass, field

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.advert import AdvertPayload
from sentinel_meshcore.packet.channels import ChannelPayload
from sentinel_meshcore.packet.decoder import DecodedPacket, Payload
from sentinel_meshcore.packet.payloads import AnonymousRequestPayload, DirectPayload
from sentinel_meshcore.store.tables import (
    MeshBase,
    MeshChannel,
    MeshLink,
    MeshMessage,
    MeshNode,
    MeshObservation,
    MeshPacket,
)

# Far above a busy regional mesh, so these only guard the disk against a flood.
MAX_PACKETS = 200_000
MAX_NODES = 20_000
MAX_LINKS = 100_000
# Repeaters advert only every several hours, some once a day or less. Forgetting them
# with the packets would empty the map and leave paths without names.
NODE_RETENTION_MS = 14 * 24 * 60 * 60 * 1000


@dataclass(frozen=True)
class RecordedPacket:
    """What recording one observation changed."""

    packet_hash: str
    is_new_packet: bool
    # False when this very hearing was already stored, e.g. it came through a second broker.
    is_new_observation: bool
    # The rows as stored, for whoever passes the hearing on. The observation is None when it
    # isn't new, and the node is set only when the packet is an advert that added or changed one.
    packet: MeshPacket | None = field(default=None, compare=False, repr=False)
    observation: MeshObservation | None = field(default=None, compare=False, repr=False)
    node: MeshNode | None = field(default=None, compare=False, repr=False)


def _packet_ends(payload: Payload) -> tuple[str | None, str | None]:
    """The sender and destination a payload names, as whole keys or their first byte."""
    match payload:
        case AdvertPayload():
            return payload.public_key, None
        case AnonymousRequestPayload():
            return payload.source_public_key, payload.destination_hash
        case DirectPayload():
            return payload.source_hash, payload.destination_hash
        case _:
            return None, None


class MeshStore:
    """The live map's memory, in whatever database its host hands it."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._engine = engine
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)
        # Several sources can hear one packet at once; recording reads before it writes.
        self._write_lock = asyncio.Lock()

    async def create_tables(self) -> None:
        """Create the tables that don't exist yet."""
        async with self._engine.begin() as connection:
            await connection.run_sync(MeshBase.metadata.create_all)

    async def record(self, observation: PacketObservation, decoded: DecodedPacket) -> RecordedPacket:
        """Store one hearing of a packet, and what the packet says when it is new."""
        async with self._write_lock, self._sessions.begin() as session:
            packet_hash = decoded.envelope.packet_hash
            packet = await session.get(MeshPacket, packet_hash)
            is_new_packet = packet is None
            node = None
            new_observation = None
            if packet is None:
                packet = self._new_packet(observation, decoded)
                session.add(packet)
                node = await self._record_contents(session, observation, decoded)
            is_new_observation = is_new_packet or not await self._is_recorded(session, observation, decoded)
            if is_new_observation:
                new_observation = self._new_observation(observation, decoded)
                session.add(new_observation)
                packet.observation_count += 1
                # Sources can deliver out of order.
                packet.first_heard_ms = min(packet.first_heard_ms, observation.received_at_ms)
                packet.last_heard_ms = max(packet.last_heard_ms, observation.received_at_ms)
            return RecordedPacket(packet_hash, is_new_packet, is_new_observation, packet, new_observation, node)

    async def count_links(self, links: Iterable[tuple[str, str]], heard_at_ms: int) -> None:
        """Count one packet towards each (from, to) pair of nodes it passed between."""
        async with self._write_lock, self._sessions.begin() as session:
            for from_public_key, to_public_key in links:
                link = await session.get(MeshLink, (from_public_key, to_public_key))
                if link is None:
                    link = MeshLink(
                        from_public_key=from_public_key,
                        to_public_key=to_public_key,
                        packet_count=0,
                        first_heard_ms=heard_at_ms,
                        last_heard_ms=heard_at_ms,
                    )
                    session.add(link)
                link.packet_count += 1
                link.last_heard_ms = max(link.last_heard_ms, heard_at_ms)

    async def prune(self, now_ms: int, retention_ms: int) -> int:
        """Forget what was last heard longer than ``retention_ms`` ago, and return how many packets went.

        Nodes are kept for at least :data:`NODE_RETENTION_MS`. Both are also
        capped, oldest out first.
        """
        cutoff_ms = now_ms - retention_ms
        node_cutoff_ms = now_ms - max(retention_ms, NODE_RETENTION_MS)
        async with self._write_lock, self._sessions.begin() as session:
            packets_before = await self._count_packets(session)
            await session.execute(delete(MeshPacket).where(MeshPacket.last_heard_ms < cutoff_ms))
            await session.execute(
                delete(MeshPacket).where(
                    MeshPacket.packet_hash.in_(
                        select(MeshPacket.packet_hash).order_by(MeshPacket.last_heard_ms.desc()).offset(MAX_PACKETS)
                    )
                )
            )
            await session.execute(
                delete(MeshObservation).where(MeshObservation.packet_hash.not_in(select(MeshPacket.packet_hash)))
            )
            await session.execute(delete(MeshMessage).where(MeshMessage.recorded_at_ms < cutoff_ms))
            await session.execute(delete(MeshChannel).where(MeshChannel.last_heard_ms < cutoff_ms))
            await session.execute(delete(MeshLink).where(MeshLink.last_heard_ms < cutoff_ms))
            oldest_kept_link_ms = await session.scalar(
                select(MeshLink.last_heard_ms).order_by(MeshLink.last_heard_ms.desc()).offset(MAX_LINKS - 1).limit(1)
            )
            if oldest_kept_link_ms is not None:
                await session.execute(delete(MeshLink).where(MeshLink.last_heard_ms < oldest_kept_link_ms))
            await session.execute(delete(MeshNode).where(MeshNode.last_heard_ms < node_cutoff_ms))
            await session.execute(
                delete(MeshNode).where(
                    MeshNode.public_key.in_(
                        select(MeshNode.public_key).order_by(MeshNode.last_heard_ms.desc()).offset(MAX_NODES)
                    )
                )
            )
            return packets_before - await self._count_packets(session)

    @staticmethod
    async def _count_packets(session: AsyncSession) -> int:
        return (await session.execute(select(func.count()).select_from(MeshPacket))).scalar_one()

    @staticmethod
    async def _is_recorded(session: AsyncSession, observation: PacketObservation, decoded: DecodedPacket) -> bool:
        """Whether this observer is already stored as hearing this packet over this path."""
        found = await session.execute(
            select(MeshObservation.id).where(
                MeshObservation.packet_hash == decoded.envelope.packet_hash,
                MeshObservation.observer_key == observation.observer_key,
                MeshObservation.path == ",".join(decoded.envelope.hops),
            )
        )
        return found.scalar_one_or_none() is not None

    @staticmethod
    def _new_packet(observation: PacketObservation, decoded: DecodedPacket) -> MeshPacket:
        source_key, destination_key = _packet_ends(decoded.payload)
        channel_name = decoded.payload.channel_name if isinstance(decoded.payload, ChannelPayload) else None
        return MeshPacket(
            packet_hash=decoded.envelope.packet_hash,
            payload_type=decoded.envelope.payload_type.name.lower(),
            source_key=source_key,
            destination_key=destination_key,
            channel_name=channel_name,
            details=json.dumps(asdict(decoded.payload)),
            observation_count=0,
            first_heard_ms=observation.received_at_ms,
            last_heard_ms=observation.received_at_ms,
        )

    @staticmethod
    def _new_observation(observation: PacketObservation, decoded: DecodedPacket) -> MeshObservation:
        return MeshObservation(
            packet_hash=decoded.envelope.packet_hash,
            observer_key=observation.observer_key,
            source_id=observation.source_id,
            route_type=decoded.envelope.route_type.name.lower(),
            path=",".join(decoded.envelope.hops),
            snr=observation.snr,
            rssi=observation.rssi,
            raw_hex=observation.raw_bytes.hex(),
            received_at_ms=observation.received_at_ms,
        )

    async def _record_contents(
        self, session: AsyncSession, observation: PacketObservation, decoded: DecodedPacket
    ) -> MeshNode | None:
        """Store what a new packet tells us beyond itself; the node, when it added or changed one."""
        payload = decoded.payload
        if isinstance(payload, AdvertPayload):
            return await self._record_node(session, payload, observation.received_at_ms)
        elif isinstance(payload, ChannelPayload):
            await self._record_channel(session, payload, observation.received_at_ms)
            if payload.message is not None:
                session.add(
                    MeshMessage(
                        direction="in",
                        status="received",
                        packet_hash=decoded.envelope.packet_hash,
                        channel_name=payload.message.channel_name,
                        sender_name=payload.message.sender_name,
                        text=payload.message.text,
                        sender_timestamp=payload.message.timestamp,
                        recorded_at_ms=observation.received_at_ms,
                    )
                )
        return None

    @staticmethod
    async def _record_node(session: AsyncSession, advert: AdvertPayload, heard_at_ms: int) -> MeshNode | None:
        """Add or update the node behind an advert, unless the advert is forged or a replay (then None)."""
        if not advert.signature_valid:
            return None
        node = await session.get(MeshNode, advert.public_key)
        if node is None:
            node = MeshNode(public_key=advert.public_key, first_heard_ms=heard_at_ms, last_heard_ms=heard_at_ms)
            session.add(node)
        elif advert.timestamp < node.advert_timestamp:
            # An old advert sent again, as the firmware also judges it. It doesn't count as
            # heard either, so a node whose clock went back is forgotten and then starts afresh.
            return None
        node.name = advert.name
        node.role = advert.role.name.lower()
        node.latitude = advert.latitude
        node.longitude = advert.longitude
        node.advert_timestamp = advert.timestamp
        node.last_heard_ms = max(node.last_heard_ms, heard_at_ms)
        return node

    @staticmethod
    async def _record_channel(session: AsyncSession, payload: ChannelPayload, heard_at_ms: int) -> None:
        """Count a packet towards its channel."""
        name = payload.channel_name or ""
        channel = await session.get(MeshChannel, (payload.channel_hash, name))
        if channel is None:
            channel = MeshChannel(
                channel_hash=payload.channel_hash,
                name=name,
                packet_count=0,
                first_heard_ms=heard_at_ms,
                last_heard_ms=heard_at_ms,
            )
            session.add(channel)
        channel.packet_count += 1
        channel.last_heard_ms = max(channel.last_heard_ms, heard_at_ms)
