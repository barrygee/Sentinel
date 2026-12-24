"""One hearing of one packet, the common currency of every source."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class PacketObservation:
    """A packet as one observer heard it. Many observers can hear the same packet."""

    # The source it came through: "companion" or "mqtt:<broker id>".
    source_id: str
    # The public key of the radio that heard it, in lower-case hex.
    observer_key: str
    received_at_ms: int
    raw_bytes: bytes
    snr: float | None = None
    rssi: float | None = None
