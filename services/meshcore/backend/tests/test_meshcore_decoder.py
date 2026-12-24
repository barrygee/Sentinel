"""The MeshCore packet decoder (``sentinel_meshcore.packet``).

What matters: packets split at the right bytes (checked against one heard on a
real mesh); a packet has one hash however it travelled; an advert is only
trusted when its signature covers it; channel text opens only with the right
key; and hostile bytes are refused with MalformedPacketError, never another error.
"""

from __future__ import annotations

import random

import meshcore_packets as build
import pytest

from sentinel_meshcore.packet.advert import AdvertPayload
from sentinel_meshcore.packet.channels import ChannelKey, ChannelKeyring, ChannelMessage, ChannelPayload
from sentinel_meshcore.packet.decoder import DecodedPacket, decode_packet
from sentinel_meshcore.packet.envelope import parse_envelope
from sentinel_meshcore.packet.kinds import NodeRole, PayloadType, RouteType
from sentinel_meshcore.packet.payloads import (
    AckPayload,
    AnonymousRequestPayload,
    ControlPayload,
    DirectPayload,
    MultipartPayload,
    RawPayload,
    TracePayload,
)
from sentinel_meshcore.packet.reader import MalformedPacketError
from sentinel_meshcore.packet.text import clean_text


def decode(raw: bytes, *operator_keys: ChannelKey) -> DecodedPacket:
    return decode_packet(raw, ChannelKeyring(operator_keys))


def decode_payload(payload_type: int, payload: bytes, *operator_keys: ChannelKey):
    return decode(build.packet(payload_type, payload), *operator_keys).payload


class TestEnvelope:
    def test_reads_a_packet_heard_on_a_real_mesh(self):
        decoded = decode(build.REAL_PACKET)
        envelope = decoded.envelope
        assert envelope.route_type is RouteType.TRANSPORT_FLOOD
        assert envelope.payload_type is PayloadType.PATH
        assert envelope.payload_version == 0
        assert envelope.transport_codes == (0x12BF, 0)
        assert envelope.hops == ("864ae3", "bbc37f", "39c4ba", "6edc9b", "e426c0", "737843")
        assert envelope.packet_hash == build.REAL_PACKET_HASH
        assert decoded.payload == DirectPayload(destination_hash="8f", source_hash="fc")

    @pytest.mark.parametrize(
        ("route", "has_codes", "is_flood"),
        [
            (RouteType.TRANSPORT_FLOOD, True, True),
            (RouteType.FLOOD, False, True),
            (RouteType.DIRECT, False, False),
            (RouteType.TRANSPORT_DIRECT, True, False),
        ],
    )
    def test_route_types(self, route, has_codes, is_flood):
        assert (route.has_transport_codes, route.is_flood) == (has_codes, is_flood)

    @pytest.mark.parametrize(
        ("hash_size", "path", "hops"),
        [
            (1, b"", ()),
            (1, b"\x0a\x0b", ("0a", "0b")),
            (2, b"\x0a\x0b\x0c\x0d", ("0a0b", "0c0d")),
        ],
    )
    def test_splits_the_path_by_hash_size(self, hash_size, path, hops):
        raw = build.packet(build.ACK, b"abcd", path=path, hash_size=hash_size)
        assert parse_envelope(raw).hops == hops

    def test_hash_ignores_the_way_travelled_but_not_the_kind_or_payload(self):
        def hash_of(raw: bytes) -> str:
            return parse_envelope(raw).packet_hash

        original = hash_of(build.packet(build.ACK, b"abcd"))
        assert hash_of(build.packet(build.ACK, b"abcd", route=build.DIRECT, path=b"\x01\x02")) == original
        assert hash_of(build.packet(build.ACK, b"abce")) != original
        assert hash_of(build.packet(build.RAW_CUSTOM, b"abcd")) != original

    def test_a_trace_is_hashed_with_its_path_length(self):
        # SHA-256 of type 9, a 16-bit path length of 1, then the payload.
        raw = build.packet(build.TRACE, bytes(9), path=b"\x04")
        assert parse_envelope(raw).packet_hash == "27932412ab11f03f"

    @pytest.mark.parametrize("path_length", [0xC0, 0x40 | 33, 0x80 | 22])
    def test_invalid_path_length_is_refused(self, path_length):
        with pytest.raises(MalformedPacketError, match="path length byte"):
            parse_envelope(bytes([build.ACK << 2 | build.FLOOD, path_length]) + bytes(120))

    def test_longest_path_and_payload_are_accepted(self):
        envelope = parse_envelope(build.packet(build.RAW_CUSTOM, bytes(184), path=bytes(64), hash_size=2))
        assert (len(envelope.hops), len(envelope.payload)) == (32, 184)

    @pytest.mark.parametrize("payload_length", [0, 185])
    def test_payload_out_of_range_is_refused(self, payload_length):
        with pytest.raises(MalformedPacketError, match="payload is"):
            parse_envelope(build.packet(build.RAW_CUSTOM, bytes(payload_length)))

    def test_packet_longer_than_a_radio_can_send_is_refused(self):
        with pytest.raises(MalformedPacketError, match="more than 255"):
            parse_envelope(bytes(256))

    def test_trace_with_wide_readings_is_refused(self):
        with pytest.raises(MalformedPacketError, match="one-byte readings"):
            parse_envelope(build.packet(build.TRACE, bytes(9), path=b"\x01\x02", hash_size=2))

    def test_every_truncation_of_a_real_packet_is_read_or_refused_cleanly(self):
        # The header, codes and path take 24 bytes, and a PATH payload needs four more.
        for length in range(28):
            with pytest.raises(MalformedPacketError):
                decode(build.REAL_PACKET[:length])
        assert decode(build.REAL_PACKET[:28]).payload == DirectPayload("8f", "fc")

    def test_random_bytes_never_raise_anything_else(self):
        generator = random.Random(20261224)
        refused = 0
        for _ in range(5_000):
            try:
                decode(generator.randbytes(generator.randrange(0, 260)))
            except MalformedPacketError:
                refused += 1
        assert 0 < refused < 5_000


class TestAdvert:
    def read(self, **options) -> AdvertPayload:
        return decode_payload(build.ADVERT, build.advert(**options))

    def test_reads_a_signed_advert(self):
        assert self.read(seed=3, timestamp=1_722_168_643) == AdvertPayload(
            public_key=build.public_key_hex(3),
            timestamp=1_722_168_643,
            signature_valid=True,
            role=NodeRole.REPEATER,
            latitude=54.5,
            longitude=-1.25,
            name="Hilltop",
        )

    def test_signature_by_another_node_is_not_valid(self):
        assert self.read(forged=True).signature_valid is False

    @pytest.mark.parametrize("position", [0, 32, 110], ids=["key", "timestamp", "app data"])
    def test_changing_anything_signed_breaks_the_signature(self, position):
        tampered = bytearray(build.advert())
        tampered[position] ^= 1
        assert decode_payload(build.ADVERT, bytes(tampered)).signature_valid is False

    def test_advert_without_app_data_is_a_nameless_node(self):
        advert = self.read(content=b"")
        assert advert.signature_valid is True
        assert (advert.role, advert.latitude, advert.longitude, advert.name) == (NodeRole.NONE, None, None, None)

    @pytest.mark.parametrize("features", [b"\x01\x02", b"\x01\x02\x03\x04"])
    def test_feature_fields_are_skipped(self, features):
        assert self.read(content=build.app_data(features=features)).name == "Hilltop"

    def test_role_not_assigned_yet_reads_as_none(self):
        assert self.read(content=build.app_data(role=9)).role is NodeRole.NONE

    @pytest.mark.parametrize("position", [(0, 0), (90.1, 0), (-90.1, 0), (10, 180.1), (10, -180.1)])
    def test_unusable_position_is_no_position(self, position):
        advert = self.read(content=build.app_data(position=position))
        assert (advert.latitude, advert.longitude) == (None, None)

    @pytest.mark.parametrize("position", [(90, 180), (-90, -180), (0, 5), (5, 0)])
    def test_position_at_the_edges_is_kept(self, position):
        advert = self.read(content=build.app_data(position=position))
        assert (advert.latitude, advert.longitude) == position

    def test_blank_name_is_no_name(self):
        assert self.read(content=build.app_data(name="  ")).name is None

    def test_app_data_beyond_the_signed_part_is_ignored(self):
        advert = decode_payload(build.ADVERT, build.advert(content=build.app_data(name="x" * 23)) + b"unsigned")
        assert (advert.signature_valid, advert.name) == (True, "x" * 23)

    @pytest.mark.parametrize("length", [31, 35, 99])
    def test_advert_cut_short_is_refused(self, length):
        with pytest.raises(MalformedPacketError):
            decode_payload(build.ADVERT, build.advert()[:length])

    def test_promised_position_that_is_missing_is_refused(self):
        with pytest.raises(MalformedPacketError, match="latitude"):
            self.read(content=b"\x12\x00")


class TestChannels:
    def test_public_channel_opens_without_any_key_set(self):
        payload = decode_payload(build.GRP_TXT, build.channel_text("Alice: hello: all"))
        assert payload == ChannelPayload(
            channel_hash="11",
            channel_name="Public",
            message=ChannelMessage("Public", 1_700_000_000, "Alice", "hello: all"),
        )

    def test_operators_key_opens_their_channel(self):
        sent = build.channel_text("Bob: hi", key=build.OPERATOR_KEY)
        assert decode_payload(build.GRP_TXT, sent).channel_name is None
        opened = decode_payload(build.GRP_TXT, sent, ChannelKey("Family", build.OPERATOR_KEY))
        assert (opened.channel_name, opened.message.text) == ("Family", "hi")

    def test_operators_name_for_the_public_key_wins(self):
        opened = decode_payload(build.GRP_TXT, build.channel_text("Bob: hi"), ChannelKey("Everyone", build.PUBLIC_KEY))
        assert opened.channel_name == "Everyone"

    def test_channel_sharing_a_hash_byte_is_told_apart_by_its_mac(self):
        sent = bytearray(build.channel_text("Mallory: hi", key=build.OPERATOR_KEY))
        sent[0] = 0x11  # the Public channel's hash
        assert decode_payload(build.GRP_TXT, bytes(sent)) == ChannelPayload("11", None, None)

    def test_text_without_a_sender(self):
        message = decode_payload(build.GRP_TXT, build.channel_text("just text")).message
        assert (message.sender_name, message.text) == (None, "just text")

    def test_empty_sender_name_is_no_sender(self):
        # clean_text strips the ends only, so ": x" keeps its separator.
        message = decode_payload(build.GRP_TXT, build.channel_text(": x")).message
        assert (message.sender_name, message.text) == (None, "x")

    def test_unknown_kind_of_text_is_opened_but_not_read(self):
        payload = decode_payload(build.GRP_TXT, build.channel_text("Alice: hi", flags=1 << 2))
        assert (payload.channel_name, payload.message) == ("Public", None)

    def test_retry_count_in_the_flags_does_not_matter(self):
        assert decode_payload(build.GRP_TXT, build.channel_text("Alice: hi", flags=3)).message.text == "hi"

    def test_channel_data_is_not_read_as_text(self):
        payload = decode_payload(build.GRP_DATA, build.channel_payload(b"\x01\x00\x02ab"))
        assert (payload.channel_name, payload.message) == ("Public", None)

    @pytest.mark.parametrize("ciphertext", [b"", b"x" * 15])
    def test_ciphertext_that_is_not_whole_blocks_is_not_opened(self, ciphertext):
        assert decode_payload(build.GRP_TXT, b"\x11\x00\x00" + ciphertext) == ChannelPayload("11", None, None)

    def test_cut_short_is_refused(self):
        with pytest.raises(MalformedPacketError, match="MAC"):
            decode_payload(build.GRP_TXT, b"\x11\x00")


class TestOtherPayloads:
    def test_anonymous_request_names_its_whole_sender(self):
        sender = bytes(range(32))
        payload = decode_payload(build.ANON_REQ, b"\x24" + sender + b"\x10\xb9" + bytes(16))
        assert payload == AnonymousRequestPayload("24", sender.hex())

    def test_ack_ignores_bytes_after_its_checksum(self):
        assert decode_payload(build.ACK, bytes.fromhex("0a80af3600ca")) == AckPayload("0a80af36")

    def test_trace_reads_its_route_and_the_snrs_so_far(self):
        # 2-byte hops (flag 1), and quarter-decibel SNRs in the path field.
        payload = bytes.fromhex("1d4e40a9") + bytes(4) + b"\x01" + bytes.fromhex("04f102f104f1")
        decoded = decode(build.packet(build.TRACE, payload, route=build.DIRECT, path=bytes([54, 256 - 11])))
        assert decoded.payload == TracePayload("1d4e40a9", ("04f1", "02f1", "04f1"), (13.5, -2.75))
        assert decoded.envelope.hops == ()

    @pytest.mark.parametrize(("flags", "hop_bytes"), [(0, 1), (1, 2), (2, 4), (3, 8)])
    def test_trace_hop_size_doubles_with_its_flag(self, flags, hop_bytes):
        hops = (b"\x0a" * hop_bytes, b"\x0b" * hop_bytes)
        payload = decode_payload(build.TRACE, bytes(8) + bytes([flags]) + b"".join(hops))
        assert payload.route_hops == tuple(hop.hex() for hop in hops)

    def test_trace_ending_inside_a_hop_is_refused(self):
        with pytest.raises(MalformedPacketError, match="part-way"):
            decode_payload(build.TRACE, bytes(8) + b"\x01" + b"abc")

    def test_multipart_acknowledgement(self):
        payload = decode_payload(build.MULTIPART, b"\x13" + bytes.fromhex("0a80af36"))
        assert payload == MultipartPayload(1, PayloadType.ACK, "0a80af36")

    def test_multipart_of_another_kind_has_no_checksum(self):
        assert decode_payload(build.MULTIPART, b"\x22") == MultipartPayload(2, PayloadType.TXT_MSG, None)

    def test_discovery_response_names_its_node(self):
        key = bytes(range(32))
        payload = decode_payload(build.CONTROL, b"\x92\xf4" + bytes(4) + key)
        assert payload == ControlPayload(subtype=9, node_public_key_prefix=key.hex(), snr=-3.0)

    def test_discovery_response_without_a_key(self):
        assert decode_payload(build.CONTROL, b"\x92\x04" + bytes(4)) == ControlPayload(9, None, 1.0)

    def test_other_control_packets_give_only_their_subtype(self):
        assert decode_payload(build.CONTROL, b"\x80\x04") == ControlPayload(subtype=8)

    def test_custom_payload_is_kept_raw(self):
        assert decode_payload(build.RAW_CUSTOM, b"\xca\xfe") == RawPayload("cafe")

    def test_newer_payload_version_is_kept_raw(self):
        raw = bytearray(build.packet(build.ADVERT, build.advert()))
        raw[0] |= 1 << 6
        decoded = decode(bytes(raw))
        assert decoded.envelope.payload_version == 1
        assert decoded.payload == RawPayload(build.advert().hex())


class TestCleanText:
    @pytest.mark.parametrize(
        ("encoded", "expected"),
        [
            (b"hello\0\0junk", "hello"),
            (b"line one\nline two\r", "line one\nline two"),
            (b"\x1b[31mred", "[31mred"),
            ("abc\u202edef".encode(), "abcdef"),  # right-to-left override
            ("\U0001f468\u200d\U0001f4bb".encode(), "\U0001f468\u200d\U0001f4bb"),  # joined emoji
            ("caf\u00e9".encode()[:-1], "caf\ufffd"),  # cut in the middle of a character
            (b"", ""),
        ],
    )
    def test_cleans(self, encoded, expected):
        assert clean_text(encoded) == expected
