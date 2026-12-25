"""The nodes known by their adverts, looked up the way packets name them."""

from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from functools import cached_property

# Only these pass other nodes' packets on, so only these can be a hop.
RELAY_ROLES = frozenset({"repeater", "room"})
# How many nodes one prefix may mean. An honest one-byte prefix in a big mesh means a handful;
# the cap bounds the work when someone makes up nodes that all share a prefix.
MAX_CANDIDATES = 16
# Prefix lookups remembered between adverts; the same few repeaters are on most paths.
_MAX_REMEMBERED_LOOKUPS = 10_000


@dataclass(frozen=True)
class KnownNode:
    """A node that has announced itself."""

    public_key: str
    name: str | None
    role: str
    latitude: float | None
    longitude: float | None
    last_heard_ms: int

    @cached_property
    def unit_vector(self) -> tuple[float, float, float] | None:
        """Its position as a point on a unit sphere, for quick distances; None when it gave none."""
        if self.latitude is None or self.longitude is None:
            return None
        latitude, longitude = math.radians(self.latitude), math.radians(self.longitude)
        return (
            math.cos(latitude) * math.cos(longitude),
            math.cos(latitude) * math.sin(longitude),
            math.sin(latitude),
        )


class NodeDirectory:
    """Every known node, in memory: each packet heard needs several lookups."""

    def __init__(self) -> None:
        self._by_key: dict[str, KnownNode] = {}
        self._by_first_byte: defaultdict[str, dict[str, KnownNode]] = defaultdict(dict)
        self._by_name: defaultdict[str, dict[str, KnownNode]] = defaultdict(dict)
        self._remembered_lookups: dict[tuple[str, bool], tuple[KnownNode, ...]] = {}

    def replace_all(self, nodes: Iterable[KnownNode]) -> None:
        """Hold exactly ``nodes``."""
        self._by_key.clear()
        self._by_first_byte.clear()
        self._by_name.clear()
        self._remembered_lookups.clear()
        for node in nodes:
            self.put(node)

    def put(self, node: KnownNode) -> None:
        """Add a node, or replace what was known about it."""
        self._remembered_lookups.clear()
        previous = self._by_key.get(node.public_key)
        if previous is not None and previous.name:
            namesakes = self._by_name[previous.name]
            del namesakes[node.public_key]
            if not namesakes:
                del self._by_name[previous.name]
        self._by_key[node.public_key] = node
        self._by_first_byte[node.public_key[:2]][node.public_key] = node
        if node.name:
            self._by_name[node.name][node.public_key] = node

    def get(self, public_key: str) -> KnownNode | None:
        """The node with this whole key."""
        return self._by_key.get(public_key)

    def with_prefix(self, prefix: str, *, relays_only: bool) -> tuple[KnownNode, ...]:
        """The nodes whose key starts with ``prefix`` (hex, one byte or more), latest heard first."""
        lookup = (prefix, relays_only)
        found = self._remembered_lookups.get(lookup)
        if found is None:
            found = _latest_heard(
                node
                for node in self._by_first_byte.get(prefix[:2], {}).values()
                if node.public_key.startswith(prefix) and (not relays_only or node.role in RELAY_ROLES)
            )
            if len(self._remembered_lookups) >= _MAX_REMEMBERED_LOOKUPS:
                self._remembered_lookups.clear()
            self._remembered_lookups[lookup] = found
        return found

    def with_name(self, name: str) -> tuple[KnownNode, ...]:
        """The nodes calling themselves ``name``, latest heard first."""
        return _latest_heard(self._by_name.get(name, {}).values())


def _latest_heard(nodes: Iterable[KnownNode]) -> tuple[KnownNode, ...]:
    return tuple(sorted(nodes, key=lambda node: node.last_heard_ms, reverse=True)[:MAX_CANDIDATES])
