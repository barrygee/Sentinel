"""Reads what the live map has stored. Nothing here writes."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import AsyncIterator, Sequence
from dataclasses import dataclass

from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from sentinel_meshcore.store.tables import MeshLink, MeshMessage, MeshNode, MeshObservation, MeshPacket

# A path names a hop by the first 1, 2 or 3 bytes of its key.
_HOP_PREFIX_DIGITS = (2, 4, 6)


@dataclass(frozen=True)
class PacketCriteria:
    """Which packets to look for. Every criterion set must hold; keys are whole public keys."""

    payload_types: tuple[str, ...] = ()
    since_ms: int | None = None
    sender_key: str | None = None
    # The name a channel message's sender claims: the sender's own node's name, or one typed in.
    sender_name: str | None = None
    receiver_key: str | None = None
    via_key: str | None = None
    observer_key: str | None = None


@dataclass(frozen=True)
class PacketWithObservations:
    """A packet and everyone who heard it, the first to hear it first."""

    packet: MeshPacket
    observations: Sequence[MeshObservation]


def _named_by(key: str) -> tuple[str, str]:
    """The ways a packet's payload can name the node with ``key``: whole, or by its first byte."""
    return key, key[:2]


def _heard_by(observer_key: str) -> ColumnElement[bool]:
    return MeshPacket.packet_hash.in_(
        select(MeshObservation.packet_hash).where(MeshObservation.observer_key == observer_key)
    )


def _conditions(criteria: PacketCriteria) -> list[ColumnElement[bool]]:
    """The criteria as SQL.

    Names in packets are short, so for ``sender_key``, ``receiver_key`` and
    ``via_key`` this also lets other nodes' packets through: the caller resolves
    each route to tell.
    """
    conditions: list[ColumnElement[bool]] = []
    if criteria.payload_types:
        conditions.append(MeshPacket.payload_type.in_(criteria.payload_types))
    if criteria.since_ms is not None:
        conditions.append(MeshPacket.last_heard_ms >= criteria.since_ms)
    from_sender = []
    if criteria.sender_key is not None:
        from_sender.append(MeshPacket.source_key.in_(_named_by(criteria.sender_key)))
    if criteria.sender_name is not None:
        from_sender.append(
            MeshPacket.packet_hash.in_(
                select(MeshMessage.packet_hash).where(
                    MeshMessage.sender_name == criteria.sender_name, MeshMessage.packet_hash.is_not(None)
                )
            )
        )
    if from_sender:
        conditions.append(or_(*from_sender))
    if criteria.receiver_key is not None:
        conditions.append(
            or_(MeshPacket.destination_key.in_(_named_by(criteria.receiver_key)), _heard_by(criteria.receiver_key))
        )
    if criteria.observer_key is not None:
        conditions.append(_heard_by(criteria.observer_key))
    if criteria.via_key is not None:
        path = "," + MeshObservation.path + ","
        through = select(MeshObservation.packet_hash).where(
            or_(*(path.contains(f",{criteria.via_key[:digits]},") for digits in _HOP_PREFIX_DIGITS))
        )
        # A trace's hops are in its payload, not its path.
        conditions.append(or_(MeshPacket.packet_hash.in_(through), MeshPacket.payload_type == "trace"))
    return conditions


class MeshReader:
    """Read-only questions to the live map's tables."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def nodes(self) -> list[MeshNode]:
        """Every known node, latest heard first."""
        async with self._sessions() as session:
            return list(await session.scalars(select(MeshNode).order_by(MeshNode.last_heard_ms.desc())))

    async def last_linked_ms(self) -> dict[str, int]:
        """When each node last passed on or received a packet over a certain link, by key."""
        latest: dict[str, int] = {}
        async with self._sessions() as session:
            for key_column in (MeshLink.from_public_key, MeshLink.to_public_key):
                rows = await session.execute(select(key_column, func.max(MeshLink.last_heard_ms)).group_by(key_column))
                for public_key, heard_ms in rows:
                    latest[public_key] = max(latest.get(public_key, 0), heard_ms)
        return latest

    async def links(self, since_ms: int | None, limit: int) -> list[MeshLink]:
        """The links heard since ``since_ms``, busiest first."""
        query = select(MeshLink).order_by(MeshLink.packet_count.desc(), MeshLink.last_heard_ms.desc()).limit(limit)
        if since_ms is not None:
            query = query.where(MeshLink.last_heard_ms >= since_ms)
        async with self._sessions() as session:
            return list(await session.scalars(query))

    async def messages(self, channel_name: str | None, since_ms: int | None, limit: int) -> list[MeshMessage]:
        """Readable messages, newest first."""
        query = select(MeshMessage).order_by(MeshMessage.recorded_at_ms.desc(), MeshMessage.id.desc()).limit(limit)
        if channel_name is not None:
            query = query.where(MeshMessage.channel_name == channel_name)
        if since_ms is not None:
            query = query.where(MeshMessage.recorded_at_ms >= since_ms)
        async with self._sessions() as session:
            return list(await session.scalars(query))

    async def sent_since(self, since_ms: int) -> list[MeshMessage]:
        """The messages sent from here since then, oldest first, with any that may have been sent."""
        query = (
            select(MeshMessage)
            .where(
                MeshMessage.direction == "out", MeshMessage.status != "failed", MeshMessage.recorded_at_ms >= since_ms
            )
            .order_by(MeshMessage.recorded_at_ms, MeshMessage.id)
        )
        async with self._sessions() as session:
            return list(await session.scalars(query))

    async def packet(self, packet_hash: str) -> PacketWithObservations | None:
        """One packet by its hash."""
        async with self._sessions() as session:
            packet = await session.get(MeshPacket, packet_hash)
            if packet is None:
                return None
            observations = await session.scalars(
                select(MeshObservation)
                .where(MeshObservation.packet_hash == packet_hash)
                .order_by(MeshObservation.received_at_ms, MeshObservation.id)
            )
            return PacketWithObservations(packet, list(observations))

    async def packets(self, criteria: PacketCriteria, page_size: int) -> AsyncIterator[list[PacketWithObservations]]:
        """Pages of the packets that may meet ``criteria``, latest heard first."""
        query = (
            select(MeshPacket)
            .where(*_conditions(criteria))
            .order_by(MeshPacket.last_heard_ms.desc(), MeshPacket.packet_hash)
            .limit(page_size)
        )
        # One session, so one view of the database: packets arriving meanwhile don't shift the pages.
        async with self._sessions() as session:
            offset = 0
            while packets := list(await session.scalars(query.offset(offset))):
                observations_by_packet: defaultdict[str, list[MeshObservation]] = defaultdict(list)
                for observation in await session.scalars(
                    select(MeshObservation)
                    .where(MeshObservation.packet_hash.in_([packet.packet_hash for packet in packets]))
                    .order_by(MeshObservation.received_at_ms, MeshObservation.id)
                ):
                    observations_by_packet[observation.packet_hash].append(observation)
                yield [PacketWithObservations(packet, observations_by_packet[packet.packet_hash]) for packet in packets]
                if len(packets) < page_size:
                    return
                offset += page_size
