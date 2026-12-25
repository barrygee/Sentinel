"""Reading observers' MQTT packet messages (``sentinel_meshcore.sources.mqtt_message``).

What matters: anyone may publish to a public broker, so only a well-formed
report of a packet an observer *received* gets through; a bad signal reading
costs the reading and not the packet; and the observer is the one the topic
names, which brokers can police, before the one the message claims.
"""

from __future__ import annotations

import json

import pytest

from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.sources.mqtt_message import MAX_MESSAGE_BYTES, read_packet_message

TOPIC_KEY = "ab" * 32
MESSAGE_KEY = "cd" * 32
TOPIC = f"meshcore/EU/{TOPIC_KEY}/packets"


def read(topic: str = TOPIC, **fields) -> PacketObservation | None:
    return read_packet_message("mqtt:lan", topic, json.dumps({"raw": "20BF12", **fields}).encode(), 1234)


def test_reads_a_packet_with_its_signal_written_as_text():
    observation = read(direction="rx", SNR="-9.25", RSSI="-98", timestamp="2020-01-01T00:00:00", score="ignored")
    assert observation == PacketObservation("mqtt:lan", TOPIC_KEY, 1234, bytes.fromhex("20bf12"), snr=-9.25, rssi=-98.0)


class TestObserver:
    def test_the_topic_wins_over_what_the_message_claims(self):
        observation = read(origin_id=MESSAGE_KEY)
        assert observation is not None and observation.observer_key == TOPIC_KEY

    def test_the_message_names_it_when_the_topic_does_not(self):
        observation = read("meshcore/packets", origin_id=MESSAGE_KEY)
        assert observation is not None and observation.observer_key == MESSAGE_KEY

    def test_keys_are_lower_cased_so_one_observer_is_one_observer(self):
        observation = read(f"meshcore/EU/{TOPIC_KEY.upper()}/packets")
        assert observation is not None and observation.observer_key == TOPIC_KEY

    @pytest.mark.parametrize("origin_id", ["", "ab" * 31, "zz" * 32])
    def test_no_valid_key_anywhere_drops_the_message(self, origin_id):
        assert read("meshcore/EU/shed/packets", origin_id=origin_id) is None


class TestDirection:
    @pytest.mark.parametrize("direction", ["rx", "RX"])
    def test_received_packets_are_kept(self, direction):
        assert read(direction=direction) is not None

    def test_a_message_without_one_counts_as_received(self):
        assert read() is not None

    @pytest.mark.parametrize("direction", ["tx", "", "other"])
    def test_anything_else_was_not_heard(self, direction):
        assert read(direction=direction) is None


class TestSignal:
    @pytest.mark.parametrize("reading", ["Unknown", "", None, "nan", "inf", [], 10**400])
    def test_an_unusable_reading_is_dropped_without_losing_the_packet(self, reading):
        observation = read(SNR=reading, RSSI=-90)
        assert observation is not None
        assert (observation.snr, observation.rssi) == (None, -90.0)


class TestRefusedMessages:
    @pytest.mark.parametrize("raw", ["", "2", "20b", "zz", "20 bf", "00" * 256, None, 20])
    def test_raw_that_is_not_a_packet_in_hex(self, raw):
        assert read(raw=raw) is None

    def test_the_longest_packet_is_kept(self):
        observation = read(raw="00" * 255)
        assert observation is not None and len(observation.raw_bytes) == 255

    @pytest.mark.parametrize("payload", [b"", b"not json", b"[]", b"{}", b"\xff\xfe"])
    def test_a_payload_that_is_not_a_packet_message(self, payload):
        assert read_packet_message("mqtt:lan", TOPIC, payload, 1) is None

    def test_the_size_limit_is_exact(self):
        message = json.dumps({"raw": "20bf"}).encode()
        largest = message.ljust(MAX_MESSAGE_BYTES)
        assert read_packet_message("mqtt:lan", TOPIC, largest, 1) is not None
        assert read_packet_message("mqtt:lan", TOPIC, largest + b" ", 1) is None
