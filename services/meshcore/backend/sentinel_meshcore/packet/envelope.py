"""The outside of a MeshCore packet: header, transport codes, path and payload bytes."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass

from sentinel_meshcore.packet.kinds import PayloadType, RouteType
from sentinel_meshcore.packet.reader import ByteReader, MalformedPacketError

# The firmware's own limits (MeshCore.h).
MAX_PACKET_BYTES = 255
MAX_PATH_BYTES = 64
MAX_PAYLOAD_BYTES = 184
PACKET_HASH_BYTES = 8


@dataclass(frozen=True)
class PacketEnvelope:
    """A packet split into its parts, before its payload is read."""

    route_type: RouteType
    payload_type: PayloadType
    payload_version: int
    transport_codes: tuple[int, int] | None
    # Bytes per hop in the path (1-3): repeaters name themselves by the start of their public key.
    hash_size: int
    # The path field as sent. For a TRACE it holds SNR readings, not hops.
    path_bytes: bytes
    payload: bytes

    @property
    def hops(self) -> tuple[str, ...]:
        """The path's repeaters as public-key prefixes (hex), in order; empty for a TRACE."""
        if self.payload_type is PayloadType.TRACE:
            return ()
        return tuple(
            self.path_bytes[start : start + self.hash_size].hex()
            for start in range(0, len(self.path_bytes), self.hash_size)
        )

    @property
    def packet_hash(self) -> str:
        """The packet's identity (16 hex digits), the same wherever on its way it is heard.

        It covers the payload only, so every observer of one packet gets the same
        value. A TRACE also covers its path length, as in the firmware, so it
        gets a new hash at each hop.
        """
        digest = hashlib.sha256(bytes([self.payload_type]))
        if self.payload_type is PayloadType.TRACE:
            digest.update(len(self.path_bytes).to_bytes(2, "little"))
        digest.update(self.payload)
        return digest.digest()[:PACKET_HASH_BYTES].hex()


def parse_envelope(raw: bytes) -> PacketEnvelope:
    """Split ``raw`` into its parts.

    Raises:
        MalformedPacketError: when it is too long, cut short, or its path is invalid.
    """
    if len(raw) > MAX_PACKET_BYTES:
        raise MalformedPacketError(f"packet is {len(raw)} bytes, more than {MAX_PACKET_BYTES}")
    reader = ByteReader(raw)
    header = reader.take_unsigned(1, "header")
    route_type = RouteType(header & 0x03)
    payload_type = PayloadType((header >> 2) & 0x0F)

    transport_codes = None
    if route_type.has_transport_codes:
        transport_codes = (reader.take_unsigned(2, "transport code"), reader.take_unsigned(2, "transport code"))

    # One byte holds both the hop count (low 6 bits) and the bytes per hop, less one (top 2 bits).
    path_length = reader.take_unsigned(1, "path length")
    hop_count, hash_size = path_length & 0x3F, (path_length >> 6) + 1
    if hash_size > 3 or hop_count * hash_size > MAX_PATH_BYTES:
        raise MalformedPacketError(f"invalid path length byte 0x{path_length:02x}")
    if payload_type is PayloadType.TRACE and hash_size != 1:
        raise MalformedPacketError("a trace's path holds one-byte readings")
    path_bytes = reader.take(hop_count * hash_size, "path")

    payload = reader.take_rest()
    if not payload or len(payload) > MAX_PAYLOAD_BYTES:
        raise MalformedPacketError(f"payload is {len(payload)} bytes, not 1 to {MAX_PAYLOAD_BYTES}")
    return PacketEnvelope(
        route_type=route_type,
        payload_type=payload_type,
        payload_version=header >> 6,
        transport_codes=transport_codes,
        hash_size=hash_size,
        path_bytes=path_bytes,
        payload=payload,
    )
