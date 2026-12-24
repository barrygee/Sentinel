"""Reads the packet log messages MeshCore observers publish to MQTT.

The format is meshcoretomqtt's (https://github.com/Cisien/meshcoretomqtt), which
other observers copy: JSON on ``meshcore/<region>/<observer public key>/packets``,
with the packet as hex in ``raw`` and every number written as text. Anyone may
publish to a public broker, so nothing in a message is trusted.
"""

from __future__ import annotations

import math
import re
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from sentinel_meshcore.observation import PacketObservation

# A 255-byte packet is 510 hex digits; the rest of a message is a few hundred characters.
MAX_MESSAGE_BYTES = 8192
_PUBLIC_KEY_PATTERN = re.compile(r"^[0-9a-f]{64}$")


class _PacketMessage(BaseModel):
    """The fields used; observers add others (score, hash, path…), which are ignored."""

    model_config = ConfigDict(extra="ignore")

    raw: str = Field(min_length=2, max_length=510, pattern=r"^([0-9a-fA-F]{2})+$")
    direction: str = "rx"
    origin_id: str = ""
    snr: float | None = Field(default=None, alias="SNR")
    rssi: float | None = Field(default=None, alias="RSSI")

    @field_validator("snr", "rssi", mode="before")
    @classmethod
    def _number_or_none(cls, value: Any) -> float | None:
        """A signal reading that isn't a number is dropped without losing the packet."""
        try:
            number = float(value)
        except (TypeError, ValueError, OverflowError):
            return None
        return number if math.isfinite(number) else None


def _observer_key(topic: str, origin_id: str) -> str | None:
    """The observer's public key: from the topic, which brokers can police, else from the message."""
    for candidate in (*topic.split("/"), origin_id):
        key = candidate.lower()
        if _PUBLIC_KEY_PATTERN.fullmatch(key):
            return key
    return None


def read_packet_message(source_id: str, topic: str, payload: bytes, received_at_ms: int) -> PacketObservation | None:
    """The hearing a message reports, or None when it isn't a packet an observer received.

    The arrival time is used rather than the message's own ``timestamp``, which is
    the observer's local time without a zone. A packet the observer itself sent
    (``direction: tx``) was not heard, so it is left out.
    """
    if len(payload) > MAX_MESSAGE_BYTES:
        return None
    try:
        message = _PacketMessage.model_validate_json(payload)
    except ValidationError:
        return None
    observer_key = _observer_key(topic, message.origin_id)
    if observer_key is None or message.direction.lower() != "rx":
        return None
    return PacketObservation(
        source_id=source_id,
        observer_key=observer_key,
        received_at_ms=received_at_ms,
        raw_bytes=bytes.fromhex(message.raw),
        snr=message.snr,
        rssi=message.rssi,
    )
