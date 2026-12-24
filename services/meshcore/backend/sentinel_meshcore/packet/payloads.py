"""The remaining payloads: direct (encrypted) traffic, acknowledgements, traces and control."""

from __future__ import annotations

from dataclasses import dataclass

from sentinel_meshcore.packet.kinds import PayloadType
from sentinel_meshcore.packet.reader import ByteReader, MalformedPacketError

SNR_SCALE = 4  # SNR travels as a signed byte in quarter decibels
_DISCOVER_RESPONSE = 0x9


@dataclass(frozen=True)
class DirectPayload:
    """A REQ, RESPONSE, TXT_MSG or PATH between two nodes. Its body stays encrypted.

    The nodes are named only by the first byte of their public keys.
    """

    destination_hash: str
    source_hash: str


@dataclass(frozen=True)
class AnonymousRequestPayload:
    """A request from a node its destination may not know, so it carries the sender's whole key."""

    destination_hash: str
    source_public_key: str


@dataclass(frozen=True)
class AckPayload:
    """An acknowledgement of the message with this checksum."""

    checksum: str


@dataclass(frozen=True)
class TracePayload:
    """A route test: the hops it was told to take, and the SNR at each one reached so far."""

    tag: str
    route_hops: tuple[str, ...]
    hop_snrs: tuple[float, ...]


@dataclass(frozen=True)
class MultipartPayload:
    """One part of a longer sequence; ``ack_checksum`` is set when the parts are acknowledgements."""

    remaining_parts: int
    part_type: PayloadType
    ack_checksum: str | None


@dataclass(frozen=True)
class ControlPayload:
    """A control packet; the answer to a discovery request also names its node and SNR."""

    subtype: int
    node_public_key_prefix: str | None = None
    snr: float | None = None


@dataclass(frozen=True)
class RawPayload:
    """A payload this version can't read: custom, reserved, or from newer firmware."""

    content: str


def parse_direct(payload: bytes) -> DirectPayload:
    """Read who an encrypted packet is between."""
    reader = ByteReader(payload)
    parsed = DirectPayload(
        destination_hash=reader.take(1, "destination hash").hex(), source_hash=reader.take(1, "source hash").hex()
    )
    reader.take(2, "MAC")
    return parsed


def parse_anonymous_request(payload: bytes) -> AnonymousRequestPayload:
    """Read who an anonymous request is from and to."""
    reader = ByteReader(payload)
    parsed = AnonymousRequestPayload(
        destination_hash=reader.take(1, "destination hash").hex(),
        source_public_key=reader.take(32, "sender public key").hex(),
    )
    reader.take(2, "MAC")
    return parsed


def parse_ack(payload: bytes) -> AckPayload:
    """Read an acknowledgement (newer firmware appends bytes after the checksum)."""
    return AckPayload(checksum=ByteReader(payload).take(4, "ACK checksum").hex())


def parse_trace(payload: bytes, path_bytes: bytes) -> TracePayload:
    """Read a trace: its route is in the payload, and the SNRs so far are in the path field."""
    reader = ByteReader(payload)
    tag = reader.take(4, "trace tag").hex()
    reader.take(4, "trace auth code")
    # Unlike a path's, a trace's hop size is a power of two: 1, 2, 4 or 8 bytes.
    hop_bytes = 1 << (reader.take_unsigned(1, "trace flags") & 0x03)
    if reader.remaining % hop_bytes:
        raise MalformedPacketError("trace route ends part-way through a hop")
    route_hops = tuple(reader.take(hop_bytes, "trace hop").hex() for _ in range(reader.remaining // hop_bytes))
    snr_reader = ByteReader(path_bytes)
    hop_snrs = tuple(snr_reader.take_signed(1, "trace SNR") / SNR_SCALE for _ in range(len(path_bytes)))
    return TracePayload(tag=tag, route_hops=route_hops, hop_snrs=hop_snrs)


def parse_multipart(payload: bytes) -> MultipartPayload:
    """Read one part of a sequence."""
    reader = ByteReader(payload)
    first_byte = reader.take_unsigned(1, "multipart header")
    part_type = PayloadType(first_byte & 0x0F)
    ack_checksum = reader.take(4, "ACK checksum").hex() if part_type is PayloadType.ACK else None
    return MultipartPayload(remaining_parts=first_byte >> 4, part_type=part_type, ack_checksum=ack_checksum)


def parse_control(payload: bytes) -> ControlPayload:
    """Read a control packet's subtype, and the node behind a discovery response."""
    reader = ByteReader(payload)
    subtype = reader.take_unsigned(1, "control flags") >> 4
    if subtype != _DISCOVER_RESPONSE:
        return ControlPayload(subtype=subtype)
    snr = reader.take_signed(1, "discovery SNR") / SNR_SCALE
    reader.take(4, "discovery tag")
    # Sent as the whole key or as its first 8 bytes.
    return ControlPayload(subtype=subtype, node_public_key_prefix=reader.take_rest()[:32].hex() or None, snr=snr)
