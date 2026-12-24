"""Decode one MeshCore packet from its raw bytes."""

from __future__ import annotations

from dataclasses import dataclass

from sentinel_meshcore.packet.advert import AdvertPayload, parse_advert
from sentinel_meshcore.packet.channels import ChannelKeyring, ChannelPayload, parse_channel_payload
from sentinel_meshcore.packet.envelope import PacketEnvelope, parse_envelope
from sentinel_meshcore.packet.kinds import PayloadType
from sentinel_meshcore.packet.payloads import (
    AckPayload,
    AnonymousRequestPayload,
    ControlPayload,
    DirectPayload,
    MultipartPayload,
    RawPayload,
    TracePayload,
    parse_ack,
    parse_anonymous_request,
    parse_control,
    parse_direct,
    parse_multipart,
    parse_trace,
)

type Payload = (
    AdvertPayload
    | ChannelPayload
    | DirectPayload
    | AnonymousRequestPayload
    | AckPayload
    | TracePayload
    | MultipartPayload
    | ControlPayload
    | RawPayload
)


@dataclass(frozen=True)
class DecodedPacket:
    """A packet's envelope and what its payload says."""

    envelope: PacketEnvelope
    payload: Payload


def _parse_payload(envelope: PacketEnvelope, keyring: ChannelKeyring) -> Payload:
    # Later payload versions change the field sizes, so they can't be read with these layouts.
    if envelope.payload_version != 0:
        return RawPayload(envelope.payload.hex())
    match envelope.payload_type:
        case PayloadType.ADVERT:
            return parse_advert(envelope.payload)
        case PayloadType.GRP_TXT | PayloadType.GRP_DATA:
            return parse_channel_payload(
                envelope.payload, keyring, is_text=envelope.payload_type is PayloadType.GRP_TXT
            )
        case PayloadType.REQ | PayloadType.RESPONSE | PayloadType.TXT_MSG | PayloadType.PATH:
            return parse_direct(envelope.payload)
        case PayloadType.ANON_REQ:
            return parse_anonymous_request(envelope.payload)
        case PayloadType.ACK:
            return parse_ack(envelope.payload)
        case PayloadType.TRACE:
            return parse_trace(envelope.payload, envelope.path_bytes)
        case PayloadType.MULTIPART:
            return parse_multipart(envelope.payload)
        case PayloadType.CONTROL:
            return parse_control(envelope.payload)
        case _:
            return RawPayload(envelope.payload.hex())


def decode_packet(raw: bytes, keyring: ChannelKeyring) -> DecodedPacket:
    """Decode ``raw``, opening channel messages whose key is in ``keyring``.

    Raises:
        MalformedPacketError: when it isn't a valid MeshCore packet.
    """
    envelope = parse_envelope(raw)
    return DecodedPacket(envelope=envelope, payload=_parse_payload(envelope, keyring))
