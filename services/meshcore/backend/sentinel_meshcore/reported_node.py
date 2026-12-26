"""A node a companion radio told us about, rather than one whose advert we heard."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ReportedNode:
    """A node the radio knows: itself, or one of its contacts (whose adverts it checked)."""

    public_key: str
    name: str | None
    role: str
    latitude: float | None
    longitude: float | None
    # The advert it is from, in Unix seconds by the node's own clock; 0 for the radio itself.
    advert_timestamp: int
    last_heard_ms: int
