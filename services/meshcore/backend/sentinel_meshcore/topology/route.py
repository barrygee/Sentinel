"""Turns one hearing of a packet into the route it took, as far as anyone can tell.

Three kinds of route, by how the packet travels:

- a flooded packet's path is the repeaters it has been through, so its route runs
  from the sender, through them, to the observer;
- a direct packet's path is the repeaters still ahead of it (each removes itself
  as it passes the packet on), so its route runs from the next hop to the
  destination. How it got to the observer isn't in the packet;
- a trace carries its whole route and a reading for each hop done, so its route
  is the hops done, then the observer.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

from sentinel_meshcore.topology.chain import UNKNOWN_NODE, Candidate, ChosenNode, choose_nodes
from sentinel_meshcore.topology.directory import KnownNode, NodeDirectory

StopKind = Literal["sender", "hop", "observer", "destination"]
# "travelled": the packet went this way. "ahead": this is where it was told to go next.
RouteMeaning = Literal["travelled", "ahead"]

_PUBLIC_KEY_DIGITS = 64
# One byte fits one node in 256, so a node nobody has heard of may well be the one meant.
_VAGUE_PREFIX_DIGITS = 2


@dataclass(frozen=True)
class PacketEnds:
    """What a packet says of who sent it and who it is for."""

    # Whole keys, or their first byte.
    sender_key: str | None = None
    destination_key: str | None = None
    # What the sender of a channel message calls itself. Anyone can claim any name.
    sender_name: str | None = None


@dataclass(frozen=True)
class Hearing:
    """How one observer heard a packet: the parts of an observation that decide its route."""

    observer_key: str
    is_flood: bool
    hops: tuple[str, ...]
    # Set for a trace: the hops it has done, which its path field doesn't name.
    trace_hops: tuple[str, ...] | None = None


@dataclass(frozen=True)
class RouteStop:
    """One place on a route, and the node believed to be there."""

    kind: StopKind
    # What the packet called it: a key, the start of one, or (a channel message's sender) a name.
    named_as: str
    # Set when the key is certain or the best guess; the node itself only when it has advertised.
    public_key: str | None
    node: KnownNode | None
    ambiguous: bool = False
    candidates: tuple[KnownNode, ...] = ()

    def could_be(self, public_key: str) -> bool:
        """Whether this may be that node: it is chosen, or it is one of several that fit."""
        return self.public_key == public_key or any(node.public_key == public_key for node in self.candidates)


@dataclass(frozen=True)
class ResolvedRoute:
    """Where a packet went, and who it is between."""

    meaning: RouteMeaning
    # In travelling order. The sender is only here when the path starts from it.
    stops: tuple[RouteStop, ...]
    sender: RouteStop | None
    destination: RouteStop | None
    observer: RouteStop

    @property
    def certain_links(self) -> list[tuple[str, str]]:
        """The (from, to) keys of neighbours known for sure to have heard one another."""
        if self.meaning != "travelled":
            return []
        return [
            (sender.node.public_key, receiver.node.public_key)
            for sender, receiver in zip(self.stops, self.stops[1:], strict=False)
            if sender.node is not None
            and receiver.node is not None
            and sender.node is not receiver.node
            and not (sender.ambiguous or receiver.ambiguous)
        ]


@dataclass(frozen=True)
class _Place:
    """A stop before its node is chosen."""

    kind: StopKind
    named_as: str
    candidates: Sequence[Candidate]
    # The candidates only share a name the sender claimed, so even one alone isn't certain.
    by_claimed_name: bool = False

    def with_choice(self, chosen: ChosenNode) -> RouteStop:
        whole_key = self.named_as if len(self.named_as) == _PUBLIC_KEY_DIGITS and not self.by_claimed_name else None
        return RouteStop(
            kind=self.kind,
            named_as=self.named_as,
            public_key=chosen.node.public_key if chosen.node else whole_key,
            node=chosen.node,
            ambiguous=chosen.ambiguous or (self.by_claimed_name and bool(self.candidates)),
            candidates=chosen.candidates or ((chosen.node,) if self.by_claimed_name and chosen.node else ()),
        )


class RouteResolver:
    """Resolves routes against the nodes known now, so a path gains names as its nodes advert."""

    def __init__(self, directory: NodeDirectory) -> None:
        self._directory = directory

    def resolve(self, ends: PacketEnds, hearing: Hearing) -> ResolvedRoute:
        """Work out the route of a packet from what it says and one hearing of it."""
        sender = self._sender_place(ends)
        destination = self._key_place("destination", ends.destination_key) if ends.destination_key else None
        observer = self._key_place("observer", hearing.observer_key)
        done = hearing.trace_hops if hearing.trace_hops is not None else hearing.hops
        hops = [self._prefix_place("hop", hop) for hop in done]

        if hearing.trace_hops is not None or hearing.is_flood:
            starts_at_sender = [sender] if sender is not None and hearing.trace_hops is None else []
            stops = self._choose([*starts_at_sender, *hops, observer])
            return ResolvedRoute(
                meaning="travelled",
                stops=stops,
                sender=stops[0] if starts_at_sender else self._alone(sender),
                destination=self._alone(destination),
                observer=stops[-1],
            )

        # The observer heard whoever is about to reach the first hop, so it is near the start of the chain.
        [observer_stop, *ahead] = self._choose([observer, *hops, *([destination] if destination is not None else [])])
        return ResolvedRoute(
            meaning="ahead",
            stops=tuple(ahead),
            sender=self._alone(sender),
            destination=ahead[-1] if destination is not None else None,
            observer=observer_stop,
        )

    def _sender_place(self, ends: PacketEnds) -> _Place | None:
        if ends.sender_key:
            return self._key_place("sender", ends.sender_key)
        if ends.sender_name:
            return _Place("sender", ends.sender_name, self._directory.with_name(ends.sender_name), by_claimed_name=True)
        return None

    def _key_place(self, kind: StopKind, key: str) -> _Place:
        if len(key) == _PUBLIC_KEY_DIGITS:
            node = self._directory.get(key)
            return _Place(kind, key, [node] if node is not None else [])
        return self._prefix_place(kind, key)

    def _prefix_place(self, kind: StopKind, prefix: str) -> _Place:
        """A stop named by the start of its key."""
        known_nodes = self._directory.with_prefix(prefix, relays_only=kind == "hop")
        unknown = [UNKNOWN_NODE] if len(prefix) <= _VAGUE_PREFIX_DIGITS else []
        return _Place(kind, prefix, [*known_nodes, *unknown])

    @staticmethod
    def _choose(places: Sequence[_Place]) -> tuple[RouteStop, ...]:
        chosen = choose_nodes([place.candidates for place in places])
        return tuple(place.with_choice(choice) for place, choice in zip(places, chosen, strict=True))

    @classmethod
    def _alone(cls, place: _Place | None) -> RouteStop | None:
        """Resolve a place whose neighbours aren't known."""
        return cls._choose([place])[0] if place is not None else None
