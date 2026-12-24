"""Adverts: how a node announces its key, name, role and position."""

from __future__ import annotations

from dataclasses import dataclass

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

from sentinel_meshcore.packet.kinds import NodeRole
from sentinel_meshcore.packet.reader import ByteReader
from sentinel_meshcore.packet.text import clean_text

PUBLIC_KEY_BYTES = 32
SIGNATURE_BYTES = 64
# The signature covers no more app data than this, so nothing past it can be trusted.
MAX_APP_DATA_BYTES = 32
COORDINATE_SCALE = 1_000_000

_HAS_LOCATION = 0x10
_HAS_FEATURE_1 = 0x20
_HAS_FEATURE_2 = 0x40
_HAS_NAME = 0x80


@dataclass(frozen=True)
class AdvertPayload:
    """A node's announcement. Only believe it when ``signature_valid``."""

    public_key: str
    # Unix seconds by the node's own clock, which is often wrong.
    timestamp: int
    signature_valid: bool
    role: NodeRole
    latitude: float | None
    longitude: float | None
    name: str | None


def _is_signed_by(public_key: bytes, signature: bytes, message: bytes) -> bool:
    """Whether ``signature`` is ``public_key``'s Ed25519 signature of ``message``."""
    try:
        Ed25519PublicKey.from_public_bytes(public_key).verify(signature, message)
    except (InvalidSignature, ValueError):
        return False
    return True


def _usable_position(latitude: float, longitude: float) -> tuple[float, float] | tuple[None, None]:
    """The position, or no position when it is off the globe or 0,0 (a radio with no fix set)."""
    if abs(latitude) > 90 or abs(longitude) > 180 or (latitude == 0 and longitude == 0):
        return None, None
    return latitude, longitude


def parse_advert(payload: bytes) -> AdvertPayload:
    """Read an advert and check its signature.

    Raises:
        MalformedPacketError: when a field it promises is missing.
    """
    reader = ByteReader(payload)
    public_key = reader.take(PUBLIC_KEY_BYTES, "advert public key")
    timestamp_bytes = reader.take(4, "advert timestamp")
    signature = reader.take(SIGNATURE_BYTES, "advert signature")
    app_data = reader.take_rest()[:MAX_APP_DATA_BYTES]

    role = NodeRole.NONE
    latitude: float | None = None
    longitude: float | None = None
    name = None
    if app_data:
        app_reader = ByteReader(app_data)
        flags = app_reader.take_unsigned(1, "advert flags")
        role_number = flags & 0x0F
        role = NodeRole(role_number) if role_number in NodeRole else NodeRole.NONE
        if flags & _HAS_LOCATION:
            latitude, longitude = _usable_position(
                app_reader.take_signed(4, "advert latitude") / COORDINATE_SCALE,
                app_reader.take_signed(4, "advert longitude") / COORDINATE_SCALE,
            )
        # Two 16-bit fields reserved for later firmware: skipped to reach the name.
        for feature_flag in (_HAS_FEATURE_1, _HAS_FEATURE_2):
            if flags & feature_flag:
                app_reader.take(2, "advert feature")
        if flags & _HAS_NAME:
            name = clean_text(app_reader.take_rest()) or None

    return AdvertPayload(
        public_key=public_key.hex(),
        timestamp=int.from_bytes(timestamp_bytes, "little"),
        signature_valid=_is_signed_by(public_key, signature, public_key + timestamp_bytes + app_data),
        role=role,
        latitude=latitude,
        longitude=longitude,
        name=name,
    )
