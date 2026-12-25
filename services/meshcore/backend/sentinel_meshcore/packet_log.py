"""The packet log: stored packets with their routes worked out, and the search over them."""

from __future__ import annotations

import contextlib
import json
from dataclasses import dataclass, replace
from typing import Any

from sentinel_meshcore.packet.kinds import PayloadType, RouteType
from sentinel_meshcore.store.mesh_reader import MeshReader, PacketCriteria, PacketWithObservations
from sentinel_meshcore.store.tables import MeshObservation, MeshPacket
from sentinel_meshcore.topology.directory import NodeDirectory
from sentinel_meshcore.topology.route import Hearing, PacketEnds, ResolvedRoute, RouteResolver

_PAGE_SIZE = 200
# How many stored packets one search looks through before it answers with what it has found.
MAX_SCANNED = 5_000
_ADVERT = PayloadType.ADVERT.name.lower()
_TRACE = PayloadType.TRACE.name.lower()


@dataclass(frozen=True)
class RoutedHearing:
    """One observer's hearing of a packet, and the route it shows."""

    observation: MeshObservation
    route: ResolvedRoute


@dataclass(frozen=True)
class LoggedPacket:
    """A packet, what it says, and the hearings asked for (at least one)."""

    packet: MeshPacket
    details: dict[str, Any]
    hearings: tuple[RoutedHearing, ...]


@dataclass(frozen=True)
class PacketSearchResult:
    """The packets found, and whether older ones may match too."""

    packets: list[LoggedPacket]
    has_more: bool


def _meets(route: ResolvedRoute, criteria: PacketCriteria) -> bool:
    """Whether a route agrees with the criteria that short names left open.

    A node counts when it is chosen or among an ambiguous stop's candidates, so a
    filter never hides a packet that may well be the one wanted.
    """
    sender, via_key, receiver_key = route.sender, criteria.via_key, criteria.receiver_key
    if criteria.sender_key is not None or criteria.sender_name is not None:
        if sender is None:
            return False
        is_named = sender.named_as == criteria.sender_name
        if not is_named and not (criteria.sender_key is not None and sender.could_be(criteria.sender_key)):
            return False
    if via_key is not None and not any(stop.kind == "hop" and stop.could_be(via_key) for stop in route.stops):
        return False
    if receiver_key is not None and route.observer.public_key != receiver_key:
        return route.destination is not None and route.destination.could_be(receiver_key)
    return True


class PacketLog:
    """Reads packets out of the store with their routes, resolved against the nodes known now."""

    def __init__(self, reader: MeshReader, directory: NodeDirectory) -> None:
        self._reader = reader
        self._directory = directory
        self._resolver = RouteResolver(directory)

    def describe(self, packet: MeshPacket, observations: list[MeshObservation]) -> LoggedPacket:
        """Work out the route each of ``observations`` shows."""
        details = json.loads(packet.details)
        ends = self._ends(packet, details)
        trace_hops = tuple(details["route_hops"][: len(details["hop_snrs"])]) if "route_hops" in details else None
        return LoggedPacket(
            packet,
            details,
            tuple(
                RoutedHearing(observation, self._resolver.resolve(ends, self._hearing(observation, trace_hops)))
                for observation in observations
            ),
        )

    async def find(self, packet_hash: str) -> LoggedPacket | None:
        """One packet with every hearing of it."""
        found = await self._reader.packet(packet_hash)
        return self.describe(found.packet, list(found.observations)) if found is not None else None

    async def search(self, criteria: PacketCriteria, limit: int) -> PacketSearchResult:
        """The latest ``limit`` packets meeting ``criteria``, each with the first hearing that does."""
        if criteria.sender_key is not None and criteria.sender_name is None:
            # Channel messages name their sender in words, not by key.
            sender = self._directory.get(criteria.sender_key)
            if sender is not None and sender.name:
                criteria = replace(criteria, sender_name=sender.name)
        matches: list[LoggedPacket] = []
        scanned = 0
        async with contextlib.aclosing(self._reader.packets(criteria, _PAGE_SIZE)) as pages:
            async for page in pages:
                for stored in page:
                    match = self._first_match(stored, criteria)
                    if match is None:
                        continue
                    if len(matches) == limit:
                        return PacketSearchResult(matches, has_more=True)
                    matches.append(match)
                scanned += len(page)
                if scanned >= MAX_SCANNED:
                    return PacketSearchResult(matches, has_more=True)
        return PacketSearchResult(matches, has_more=False)

    def _first_match(self, stored: PacketWithObservations, criteria: PacketCriteria) -> LoggedPacket | None:
        for observation in stored.observations:
            if criteria.observer_key not in (None, observation.observer_key):
                continue
            logged = self.describe(stored.packet, [observation])
            if _meets(logged.hearings[0].route, criteria):
                return logged
        return None

    @staticmethod
    def _ends(packet: MeshPacket, details: dict[str, Any]) -> PacketEnds:
        message = details.get("message") or {}
        # A forged advert names a node that didn't send it.
        is_forged = packet.payload_type == _ADVERT and not details.get("signature_valid", False)
        return PacketEnds(
            sender_key=None if is_forged else packet.source_key,
            destination_key=packet.destination_key,
            sender_name=message.get("sender_name"),
        )

    @staticmethod
    def _hearing(observation: MeshObservation, trace_hops: tuple[str, ...] | None) -> Hearing:
        return Hearing(
            observer_key=observation.observer_key,
            is_flood=RouteType[observation.route_type.upper()].is_flood,
            hops=tuple(observation.path.split(",")) if observation.path else (),
            trace_hops=trace_hops,
        )
