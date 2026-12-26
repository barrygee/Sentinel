"""The companion radio's connection (``sentinel_meshcore.sources.companion``), against a pretend radio.

What matters: it learns the radio's nodes, channels and messages, and hands on
each packet heard; it never asks the radio to transmit; messages are left on the
radio when the operator says so; and a radio that drops, goes silent or refuses
an answer doesn't end it.
"""

from __future__ import annotations

import asyncio

import meshcore_companion_radio as radio_frames
import pytest
from meshcore_companion_radio import CHANNEL_SECRET, CONTACT_KEY, OWN_KEY, PretendRadio
from meshcore_packets import REAL_PACKET

from sentinel_meshcore.config import CompanionConfig
from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.radio_reports import ReportedMessage
from sentinel_meshcore.sources import companion as companion_module
from sentinel_meshcore.sources import reconnecting
from sentinel_meshcore.sources.bluetooth import BluetoothUnavailableError
from sentinel_meshcore.sources.companion import CompanionSource, RadioLostError
from sentinel_meshcore.sources.radio_link import RadioUnavailableError

SENT_AT = 1_700_000_000
# Everything that only asks the radio about itself.
QUERIES = {
    radio_frames.APP_START,
    radio_frames.GET_CONTACTS,
    radio_frames.GET_MESSAGE,
    radio_frames.DEVICE_QUERY,
    radio_frames.GET_CHANNEL,
    radio_frames.GET_DEFAULT_SCOPE,
}


class RecordingListener:
    """Keeps everything the source hands on."""

    def __init__(self) -> None:
        self.packets, self.nodes, self.messages = [], [], []
        self.channels: list[ChannelKey] | None = None
        self.refuse_messages = False

    async def ingest(self, observation):
        self.packets.append(observation)
        return "recorded"

    async def learn_nodes(self, nodes):
        self.nodes = list(nodes)

    async def learn_radio(self, radio):
        self.radio = radio

    def learn_channels(self, channels):
        self.channels = list(channels)

    async def take_message(self, message):
        self.messages.append(message)
        if self.refuse_messages:
            raise RuntimeError("database is locked")


@pytest.fixture()
async def radio():
    radio = PretendRadio()
    yield radio
    await radio.stop()


@pytest.fixture()
def listener():
    return RecordingListener()


@pytest.fixture()
async def connect(radio, listener, monkeypatch):
    """Start a source on the pretend radio and wait until it is live; it is stopped afterwards."""
    monkeypatch.setattr(reconnecting, "BACKOFF_S", (0.01,))
    sources: list[CompanionSource] = []

    async def start(**fields) -> CompanionSource:
        config = {"transport": "tcp", "tcpHost": "127.0.0.1", "tcpPort": await radio.start(), **fields}
        source = CompanionSource(CompanionConfig.model_validate(config), "", listener)
        sources.append(source)
        source.start()
        await until(lambda: source.status().state == "live")
        return source

    yield start
    for source in sources:
        await source.stop()


async def until(condition) -> None:
    async with asyncio.timeout(5):
        while not condition():
            await asyncio.sleep(0.005)


class TestWhatTheRadioKnows:
    async def test_learns_the_radio_itself_and_its_contacts(self, connect, listener):
        await connect()
        own, contact = listener.nodes
        assert (own.public_key, own.name, own.role) == (OWN_KEY, "Base", "companion")
        assert (own.latitude, own.longitude, own.advert_timestamp) == (55.95, -3.19, 0)
        assert (contact.public_key, contact.name, contact.role) == (CONTACT_KEY, "Hill", "repeater")
        assert (contact.latitude, contact.advert_timestamp, contact.last_heard_ms) == (56.0, 1_000, SENT_AT * 1000)

    async def test_a_radio_with_no_position_and_an_unknown_kind_of_contact(self, radio, connect, listener):
        radio.latitude = 91
        radio.contacts = [radio_frames.contact_frame(name="", node_type=9)]
        await connect()
        own, contact = listener.nodes
        assert (own.latitude, own.longitude) == (None, None)
        assert (contact.name, contact.role) == (None, "none")

    async def test_a_refused_contact_list_still_gives_the_radio(self, radio, connect, listener):
        radio.contacts = None
        await connect()
        assert [node.public_key for node in listener.nodes] == [OWN_KEY]

    async def test_learns_the_channels_in_use_only(self, radio, connect, listener):
        radio.channels = {
            0: None,
            1: ("#test", CHANNEL_SECRET),
            2: ("no key", bytes(16)),
            3: ("", CHANNEL_SECRET),
            4: ("beyond the last", CHANNEL_SECRET),
        }
        await connect()
        assert listener.channels == [ChannelKey("#test", CHANNEL_SECRET)]

    async def test_asks_for_the_usual_channels_when_the_radio_does_not_say_how_many(self, radio, connect):
        radio.max_channels = None
        await connect()
        asked = [command[1] for command in radio.commands if command[0] == radio_frames.GET_CHANNEL]
        assert asked == list(range(companion_module.DEFAULT_CHANNEL_COUNT))

    async def test_never_asks_the_radio_to_transmit(self, radio, connect, listener):
        radio.waiting = [radio_frames.direct_message_frame("hi")]
        await connect()
        radio.hear(REAL_PACKET)
        await until(lambda: listener.packets and listener.messages)
        assert {command[0] for command in radio.commands} <= QUERIES


class TestPackets:
    async def test_hands_on_each_packet_heard(self, radio, connect, listener):
        source = await connect()
        radio.hear(REAL_PACKET)
        await until(lambda: source.status().packets == 1)
        heard = listener.packets[0]
        assert (heard.raw_bytes, heard.source_id, heard.observer_key) == (REAL_PACKET, "companion", OWN_KEY)
        assert (heard.snr, heard.rssi) == (6.25, -91)

    async def test_an_empty_report_is_not_a_packet(self, connect, listener):
        source = await connect()
        await source._take_heard_packet({"snr": 1.0})
        assert listener.packets == []


class TestMessages:
    async def test_reads_the_messages_waiting_and_ones_that_arrive_later(self, radio, connect, listener):
        radio.waiting = [radio_frames.channel_message_frame("Bob: hello")]
        await connect()
        await until(lambda: len(listener.messages) == 1)
        radio.waiting = [
            radio_frames.direct_message_frame("just you"),
            radio_frames.direct_message_frame("in the room", text_type=2, signature=b"\xcc" * 4),
        ]
        radio.push(radio_frames.MESSAGES_WAITING)
        await until(lambda: len(listener.messages) == 3)
        peer = CONTACT_KEY[:12]
        assert listener.messages == [
            ReportedMessage("Bob: hello", SENT_AT, channel=ChannelKey("#test", CHANNEL_SECRET)),
            ReportedMessage("just you", SENT_AT, peer_key_prefix=peer),
            ReportedMessage("in the room", SENT_AT, peer_key_prefix=peer, author_key_prefix="cccccccc"),
        ]

    async def test_passes_over_what_is_not_text_and_channels_it_does_not_hold(self, radio, connect, listener):
        radio.waiting = [
            radio_frames.direct_message_frame("a command's answer", text_type=1),
            radio_frames.channel_message_frame("Bob: where?", channel_index=3),
            radio_frames.direct_message_frame("read me"),
        ]
        await connect()
        await until(lambda: bool(listener.messages))
        assert [message.text for message in listener.messages] == ["read me"]

    async def test_leaves_them_on_the_radio_when_told_to(self, radio, connect, listener):
        radio.waiting = [radio_frames.direct_message_frame("for the phone")]
        await connect(readMessages=False)
        radio.push(radio_frames.MESSAGES_WAITING)
        radio.hear(REAL_PACKET)
        await until(lambda: bool(listener.packets))
        assert listener.messages == []
        assert radio_frames.GET_MESSAGE not in {command[0] for command in radio.commands}

    async def test_one_that_cannot_be_stored_does_not_end_the_connection(self, radio, connect, listener):
        listener.refuse_messages = True
        radio.waiting = [radio_frames.direct_message_frame("one"), radio_frames.direct_message_frame("two")]
        source = await connect()
        await until(lambda: len(listener.messages) == 2)
        assert source.status().state == "live"

    async def test_stops_reading_a_radio_that_never_runs_out(self, radio, connect, listener, monkeypatch):
        monkeypatch.setattr(companion_module, "MAX_MESSAGES_READ", 3)
        radio.answers[radio_frames.GET_MESSAGE] = lambda _command: [radio_frames.direct_message_frame("again")]
        await connect()
        radio.hear(REAL_PACKET)
        await until(lambda: bool(listener.packets))
        assert len(listener.messages) == 3


class TestKeepingConnected:
    async def test_connects_again_after_a_drop(self, radio, connect):
        source = await connect()
        radio.drop()
        await until(lambda: radio.connections == 2 and source.status().state == "live")

    async def test_checks_on_a_silent_radio_and_stays_while_it_answers(self, radio, connect, monkeypatch):
        source = await connect()
        monkeypatch.setattr(companion_module, "SILENCE_LIMIT_S", 0.02)
        radio.commands.clear()
        radio.push(radio_frames.MESSAGES_WAITING)  # Wakes it from the long wait already begun.
        await until(lambda: [command[0] for command in radio.commands].count(radio_frames.DEVICE_QUERY) >= 2)
        assert (source.status().state, radio.connections) == ("live", 1)

    async def test_gives_up_on_a_radio_that_stops_answering(self, radio, connect, monkeypatch):
        source = await connect()
        monkeypatch.setattr(companion_module, "SILENCE_LIMIT_S", 0.02)
        radio.answers[radio_frames.DEVICE_QUERY] = lambda _command: [radio_frames.ERROR]
        reasons = []
        describe = source._describe_failure
        monkeypatch.setattr(source, "_describe_failure", lambda failure: reasons.append(describe(failure)) or "")
        radio.push(radio_frames.MESSAGES_WAITING)
        await until(lambda: bool(reasons))
        assert reasons[0] == "the radio stopped answering"

    async def test_drops_packets_rather_than_filling_memory_but_never_the_disconnection(self, monkeypatch):
        from meshcore import EventType
        from meshcore.events import Event

        monkeypatch.setattr(companion_module, "MAX_WAITING_EVENTS", 1)
        callbacks = {}

        class Subscribable:
            def subscribe(self, event_type, callback):
                callbacks[event_type] = callback

        events = CompanionSource._collect_events(Subscribable())
        for event_type in (EventType.RX_LOG_DATA, EventType.RX_LOG_DATA, EventType.DISCONNECTED):
            callbacks[event_type](Event(event_type, {}))
        assert [events.get_nowait().type for _ in range(events.qsize())] == [
            EventType.RX_LOG_DATA,
            EventType.DISCONNECTED,
        ]


class TestReasons:
    def source(self, **fields) -> CompanionSource:
        config = {"transport": "tcp", "tcpHost": "radio.local", **fields}
        return CompanionSource(CompanionConfig.model_validate(config), "", RecordingListener())

    @pytest.mark.parametrize(
        ("failure", "reason"),
        [
            (None, "connection closed"),
            (BluetoothUnavailableError("Bluetooth is off"), "Bluetooth is off"),
            (RadioUnavailableError("not there"), "not there"),
            (RadioLostError("gone"), "gone"),
            (TimeoutError(), "the radio did not answer"),
        ],
    )
    def test_says_what_went_wrong(self, failure, reason):
        assert self.source()._describe_failure(failure) == reason

    def test_explains_bluetooth_failures_only_over_bluetooth(self, monkeypatch):
        monkeypatch.setattr(companion_module, "describe_bluetooth_failure", lambda failure: f"known {failure}")
        bluetooth = self.source(transport="ble", bleAddress="AA:BB:CC:DD:EE:FF")
        assert bluetooth._describe_failure(OSError("x")) == "known x"
        assert self.source()._describe_failure(OSError("x")) == "x"
        monkeypatch.setattr(companion_module, "describe_bluetooth_failure", lambda _failure: None)
        assert bluetooth._describe_failure(OSError("x")) == "x"
