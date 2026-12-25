"""Known nodes for the topology tests, laid out along a line of latitude."""

from __future__ import annotations

from sentinel_meshcore.topology.directory import KnownNode, NodeDirectory

# At the equator one degree of longitude is about 111 km.
KM_PER_DEGREE = 111.19


def whole_key(prefix: str) -> str:
    """A 64-digit public key starting with ``prefix``."""
    return prefix.ljust(64, "0")


def node_at(
    prefix: str, km_east: float | None = 0.0, role: str = "repeater", name: str | None = None, heard_ms: int = 0
) -> KnownNode:
    """A node ``km_east`` of the origin, or without a position when that is None."""
    longitude = None if km_east is None else km_east / KM_PER_DEGREE
    return KnownNode(whole_key(prefix), name, role, None if km_east is None else 0.0, longitude, heard_ms)


def directory_of(*nodes: KnownNode) -> NodeDirectory:
    directory = NodeDirectory()
    directory.replace_all(nodes)
    return directory
