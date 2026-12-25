"""How each packet source is doing, in the words every host shows the operator."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

# The same states Sentinel's KISS TNC feed reports, so the COMMS screens read alike.
SourceState = Literal["disabled", "invalid-config", "connecting", "live", "reconnecting"]
SourceKind = Literal["companion", "mqtt"]


@dataclass(frozen=True)
class SourceStatus:
    """One source's state, as the status endpoint reports it."""

    source_id: str
    kind: SourceKind
    label: str
    state: SourceState
    error: str | None = None
    # Valid MeshCore packets since the source was started, and when the last one arrived.
    packets: int = 0
    last_packet_at_ms: int | None = None
    # When a dropped connection is tried again.
    next_attempt_at_ms: int | None = None
    # Whether it has a saved password (a companion radio: its Bluetooth PIN), which is never reported itself.
    password_set: bool = False
