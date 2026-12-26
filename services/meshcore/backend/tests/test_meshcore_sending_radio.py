"""Sending through the companion radio's connection (``CompanionSource.send``), against a pretend radio.

What matters: the radio is given exactly the message, once, in the firmware's own
frames; a refusal, silence and a lost connection are told apart; and a delivery
is reported for the right message.
"""

from __future__ import annotations

import asyncio
import hashlib
import struct

import meshcore_companion_radio as frames
import pytest
from meshcore_companion_radio import CHANNEL_SECRET, PretendRadio

from sentinel_meshcore.config import CompanionConfig
from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.radio_reports import ReportedRadio
from sentinel_meshcore.sending.airtime import RadioSettings
from sentinel_meshcore.sending.outgoing import (
    ChannelTarget,
    OutcomeUnknownError,
    OutgoingMessage,
    RadioContact,
    RadioRefusedError,
    ReadyRadio,
)
from sentinel_meshcore.sending.scopes import scope_key
from sentinel_meshcore.sources import companion as companion_module
from sentinel_meshcore.sources import radio_link, reconnecting
from sentinel_meshcore.sources.companion import CompanionSource

SENT_AT = 1_700_000_000
ALICE_KEY, DAN_KEY = "cc" * 32, "dd" * 32
ALICE, DAN = RadioContact(ALICE_KEY, "Alice"), RadioContact(DAN_KEY, "Dan")
CHANNEL = ChannelTarget(1, ChannelKey("#test", CHANNEL_SECRET))


class QuietListener:
    """Takes everything, and remembers what was delivered and learnt."""

    def __init__(self) -> None:
        self.nodes = []
        self.radio = None
        self.delivered: list[int] = []
        self.refuse_deliveries = False

    async def ingest(self, _observation):
        return None

    async def learn_nodes(self, nodes):
        self.nodes.extend(nodes)

    async def learn_radio(self, radio):
        self.radio = radio

    def learn_channels(self, _channels):
        return None

    async def take_message(self, _message):
        return None

    async def message_delivered(self, message_id):
        self.delivered.append(message_id)
        if self.refuse_deliveries:
            raise RuntimeError("database is locked")


@pytest.fixture()
async def radio():
    radio = PretendRadio()
    radio.contacts = [
        frames.contact_frame(),
        frames.contact_frame(ALICE_KEY, "Alice", node_type=1),
        frames.contact_frame(DAN_KEY, "Dan", node_type=1),
    ]
    radio.answers = {
        frames.SEND_CHANNEL: lambda _command: [frames.OK],
        frames.SEND_DIRECT: lambda _command: [frames.taken_frame()],
        frames.RESET_PATH: lambda _command: [frames.OK],
        frames.SET_SCOPE: lambda _command: [frames.OK],
        frames.SET_LOCATION: lambda _command: [frames.OK],
    }
    yield radio
    await radio.stop()


@pytest.fixture()
def listener():
    return QuietListener()


@pytest.fixture()
async def source(radio, listener, monkeypatch):
    monkeypatch.setattr(reconnecting, "BACKOFF_S", (0.01,))
    monkeypatch.setattr(radio_link, "ANSWER_LIMIT_S", 0.3)
    config = CompanionConfig.model_validate(
        {"transport": "tcp", "tcpHost": "127.0.0.1", "tcpPort": await radio.start(), "readMessages": False}
    )
    source = CompanionSource(config, "", listener)
    source.start()
    await until(lambda: source.ready_radio() is not None)
    yield source
    await source.stop()


async def until(condition) -> None:
    async with asyncio.timeout(5):
        while not condition():
            await asyncio.sleep(0.005)


def message(
    message_id: int = 1, target=ALICE, text: str = "héllo", timestamp: int = SENT_AT, scope: str = ""
) -> OutgoingMessage:
    return OutgoingMessage(message_id, target, text, timestamp, scope)


def sent_commands(radio: PretendRadio) -> list[bytes]:
    return [
        command
        for command in radio.commands
        if command[0] in (frames.SEND_DIRECT, frames.SEND_CHANNEL, frames.RESET_PATH)
    ]


async def test_describes_the_radio_and_whom_it_can_write_to(source):
    # Not the repeater in its contacts: repeaters don't chat.
    assert source.ready_radio() == ReadyRadio(
        frames.OWN_KEY, "Base", RadioSettings(869.525, 250, 11, 5), (CHANNEL,), (ALICE, DAN)
    )


async def test_a_contact_without_a_name(radio, listener, source):
    radio.contacts = [frames.contact_frame(ALICE_KEY, "", node_type=1)]
    radio.drop()
    await until(lambda: radio.connections == 2 and source.ready_radio() is not None)
    assert source.ready_radio().contacts == (RadioContact(ALICE_KEY, None),)


async def test_sends_a_channel_message_once(radio, source):
    await source.send(message(target=CHANNEL))
    assert sent_commands(radio) == [b"\x03\x00\x01" + struct.pack("<I", SENT_AT) + "héllo".encode()]


async def test_sends_a_direct_message_once(radio, source):
    await source.send(message())
    assert sent_commands(radio) == [b"\x02\x00\x00" + struct.pack("<I", SENT_AT) + b"\xcc" * 6 + "héllo".encode()]


async def test_a_channel_that_is_no_longer_in_its_place_gets_nothing(radio, source):
    moved = ChannelTarget(1, ChannelKey("#test", b"\x01" * 16))
    with pytest.raises(RadioRefusedError, match="changed"):
        await source.send(message(target=moved))
    assert sent_commands(radio) == []


@pytest.mark.parametrize(("target", "command"), [(CHANNEL, frames.SEND_CHANNEL), (ALICE, frames.SEND_DIRECT)])
async def test_the_radio_can_refuse(radio, source, target, command):
    radio.answers[command] = lambda _command: [frames.ERROR]
    with pytest.raises(RadioRefusedError, match="refused"):
        await source.send(message(target=target))


async def test_no_answer_leaves_the_outcome_unknown(radio, source):
    radio.answers[frames.SEND_DIRECT] = lambda _command: []
    with pytest.raises(OutcomeUnknownError, match="may or may not"):
        await source.send(message())


class TestDelivery:
    async def test_is_reported_once_for_the_message_confirmed(self, radio, source, listener):
        codes = iter([b"\x01" * 4, b"\x02" * 4])
        radio.answers[frames.SEND_DIRECT] = lambda _command: [frames.taken_frame(next(codes))]
        await source.send(message(1, ALICE))
        await source.send(message(2, DAN))
        for code in (b"\x09" * 4, b"\x02" * 4, b"\x02" * 4, b"\x01" * 4):
            radio.push(frames.delivered_frame(code))
        await until(lambda: len(listener.delivered) == 2)
        assert listener.delivered == [2, 1]

    async def test_a_confirmation_right_behind_the_answer_is_not_missed(self, radio, source, listener):
        radio.answers[frames.SEND_DIRECT] = lambda _command: [frames.taken_frame(), frames.delivered_frame()]
        await source.send(message(7))
        await until(lambda: listener.delivered == [7])

    async def test_a_code_of_zeros_expects_no_confirmation(self, radio, source, listener):
        radio.answers[frames.SEND_DIRECT] = lambda _command: [frames.taken_frame(bytes(4))]
        await source.send(message())
        assert source._awaited == {}

    async def test_only_so_many_are_looked_out_for(self, radio, source, monkeypatch):
        monkeypatch.setattr(companion_module, "MAX_AWAITED_CONFIRMATIONS", 2)
        codes = iter(bytes([number]) * 4 for number in (1, 2, 3))
        radio.answers[frames.SEND_DIRECT] = lambda _command: [frames.taken_frame(next(codes))]
        for message_id in (1, 2, 3):
            await source.send(message(message_id))
        assert [waiting.message_id for waiting in source._awaited.values()] == [2, 3]

    async def test_one_that_cannot_be_stored_does_not_end_the_connection(self, radio, source, listener):
        listener.refuse_deliveries = True
        await source.send(message())
        radio.push(frames.delivered_frame())
        await until(lambda: listener.delivered == [1])
        await source.send(message(2, CHANNEL))
        assert radio.connections == 1


class TestRoute:
    """A direct message that was never confirmed may have gone down a dead route."""

    async def test_is_forgotten_after_an_old_message_went_unconfirmed(self, radio, source):
        await source.send(message(1))
        await source.send(message(2, timestamp=SENT_AT + companion_module.CONFIRMATION_LIMIT_S))
        assert [command[0] for command in sent_commands(radio)] == [
            frames.SEND_DIRECT,
            frames.RESET_PATH,
            frames.SEND_DIRECT,
        ]
        assert sent_commands(radio)[1][1:] == bytes.fromhex(ALICE_KEY)

    async def test_is_kept_while_a_confirmation_may_still_come(self, radio, source):
        await source.send(message(1))
        await source.send(message(2, timestamp=SENT_AT + companion_module.CONFIRMATION_LIMIT_S - 1))
        assert frames.RESET_PATH not in [command[0] for command in sent_commands(radio)]

    async def test_is_kept_for_other_contacts_and_after_a_confirmation(self, radio, source, listener):
        await source.send(message(1))
        await source.send(message(2, DAN, timestamp=SENT_AT + 60))
        radio.push(frames.delivered_frame())
        await until(lambda: listener.delivered)
        await source.send(message(3, DAN, timestamp=SENT_AT + 61))
        assert frames.RESET_PATH not in [command[0] for command in sent_commands(radio)]


class TestConnection:
    async def test_nothing_is_sent_without_one(self, radio, source):
        await source.stop()
        assert source.ready_radio() is None
        with pytest.raises(RadioRefusedError, match="connected"):
            await source.send(message())

    async def test_a_message_still_waiting_when_it_is_lost_was_not_sent(self, radio, source):
        # The first occupies the radio, which never answers; the second waits behind it.
        radio.answers[frames.SEND_DIRECT] = lambda _command: []
        sending = [asyncio.create_task(source.send(message(number))) for number in (1, 2)]
        await until(lambda: len(sent_commands(radio)) == 1)
        await source.stop()
        first, second = await asyncio.gather(*sending, return_exceptions=True)
        assert isinstance(first, OutcomeUnknownError)
        assert isinstance(second, RadioRefusedError)
        assert len(sent_commands(radio)) == 1

    async def test_a_message_that_waited_too_long_is_not_sent(self, radio, source, monkeypatch):
        monkeypatch.setattr(companion_module, "SEND_WAIT_LIMIT_S", -1)
        with pytest.raises(RadioRefusedError, match="busy"):
            await source.send(message())
        assert sent_commands(radio) == []

    async def test_a_message_given_up_on_before_its_turn_is_not_sent(self, radio, source):
        radio.answers[frames.SEND_CHANNEL] = lambda _command: []
        first = asyncio.create_task(source.send(message(1, CHANNEL)))
        await until(lambda: len(sent_commands(radio)) == 1)
        given_up = asyncio.create_task(source.send(message(2)))
        await asyncio.sleep(0)
        given_up.cancel()
        await asyncio.gather(first, given_up, return_exceptions=True)
        await source.send(message(3, DAN))
        assert [command[0] for command in sent_commands(radio)] == [frames.SEND_CHANNEL, frames.SEND_DIRECT]
        assert sent_commands(radio)[1][7:13] == b"\xdd" * 6

    @pytest.mark.parametrize("answer", [frames.taken_frame(), frames.ERROR])
    async def test_one_given_up_on_while_it_goes_harms_nothing(self, radio, source, answer):
        radio.answers[frames.SEND_DIRECT] = lambda _command: []
        given_up = asyncio.create_task(source.send(message(1)))
        await until(lambda: len(sent_commands(radio)) == 1)
        given_up.cancel()
        await asyncio.gather(given_up, return_exceptions=True)
        radio.push(answer)
        await source.send(message(2, CHANNEL))
        assert radio.connections == 1

    async def test_stopping_as_one_given_up_on_goes(self, radio, source):
        radio.answers[frames.SEND_DIRECT] = lambda _command: []
        given_up = asyncio.create_task(source.send(message(1)))
        await until(lambda: len(sent_commands(radio)) == 1)
        given_up.cancel()
        await asyncio.gather(given_up, return_exceptions=True)
        await source.stop()
        assert source.ready_radio() is None


class TestNewContacts:
    async def test_are_read_when_the_radio_hears_someone_new(self, radio, source, monkeypatch):
        monkeypatch.setattr(companion_module, "CONTACTS_REFRESH_S", 0)
        erin = RadioContact("ee" * 32, "Erin")
        radio.contacts.append(frames.contact_frame(erin.public_key, "Erin", node_type=1))
        radio.push(frames.advert_notice_frame(erin.public_key))
        await until(lambda: erin in source.ready_radio().contacts)

    @pytest.mark.parametrize(("heard", "refresh_s"), [(ALICE_KEY, 0), ("ee" * 32, 60)])
    async def test_are_not_read_for_a_known_one_or_again_at_once(self, radio, source, monkeypatch, heard, refresh_s):
        monkeypatch.setattr(companion_module, "CONTACTS_REFRESH_S", refresh_s)
        radio.push(frames.advert_notice_frame(heard))
        await source.send(message(target=CHANNEL))  # it comes after the notice in the queue
        assert [command[0] for command in radio.commands].count(frames.GET_CONTACTS) == 1


OWN_SCOPE = b"\x36\x00" + bytes(16)
# The key the firmware makes of the public region "#northeast".
NORTHEAST = b"\x36\x00" + hashlib.sha256(b"#northeast").digest()[:16]


def scopes_and_messages(radio: PretendRadio) -> list[bytes]:
    """Each scope the radio was given, and in between just the code of each message."""
    kept = (frames.SET_SCOPE, frames.SEND_CHANNEL, frames.SEND_DIRECT)
    return [
        command if command[0] == frames.SET_SCOPE else command[:1] for command in radio.commands if command[0] in kept
    ]


class TestScope:
    """The radio has one scope for all it sends, so a message's is given just before it and taken back after."""

    async def test_is_given_for_its_message_and_taken_back(self, radio, source):
        await source.send(message(1, CHANNEL, scope="northeast"))
        await until(lambda: len(scopes_and_messages(radio)) == 3)
        assert scopes_and_messages(radio) == [NORTHEAST, b"\x03", OWN_SCOPE]
        await source.send(message(2))
        assert scopes_and_messages(radio)[3:] == [b"\x02"]

    async def test_one_left_by_an_earlier_connection_is_cleared_once(self, radio, source):
        await source.send(message(1))
        await source.send(message(2, CHANNEL))
        assert scopes_and_messages(radio) == [OWN_SCOPE, b"\x02", b"\x03"]
        radio.drop()
        await until(lambda: radio.connections == 2 and source.ready_radio() is not None)
        await source.send(message(3))
        assert scopes_and_messages(radio)[3:] == [OWN_SCOPE, b"\x02"]

    async def test_is_taken_back_when_the_message_was_refused(self, radio, source):
        radio.answers[frames.SEND_CHANNEL] = lambda _command: [frames.ERROR]
        with pytest.raises(RadioRefusedError, match="refused"):
            await source.send(message(1, CHANNEL, scope="northeast"))
        await until(lambda: scopes_and_messages(radio) == [NORTHEAST, b"\x03", OWN_SCOPE])

    async def test_one_not_taken_back_is_cleared_before_the_next_message(self, radio, source):
        refusals = iter([frames.OK, frames.ERROR, frames.OK])
        radio.answers[frames.SET_SCOPE] = lambda _command: [next(refusals)]
        await source.send(message(1, CHANNEL, scope="northeast"))
        await source.send(message(2))
        assert scopes_and_messages(radio) == [NORTHEAST, b"\x03", OWN_SCOPE, OWN_SCOPE, b"\x02"]

    async def test_old_firmware_sends_without_one_but_not_with_one(self, radio, source):
        radio.answers[frames.SET_SCOPE] = lambda _command: [frames.ERROR]
        with pytest.raises(RadioRefusedError, match="firmware"):
            await source.send(message(1, CHANNEL, scope="northeast"))
        assert sent_commands(radio) == []
        await source.send(message(2))
        await source.send(message(3))
        assert scopes_and_messages(radio) == [NORTHEAST, OWN_SCOPE, b"\x02", b"\x02"]

    @pytest.mark.parametrize("scope", ["northeast", ""])
    async def test_a_message_is_not_sent_while_its_scope_is_uncertain(self, radio, source, scope):
        radio.answers[frames.SET_SCOPE] = lambda _command: []
        with pytest.raises(RadioRefusedError, match="wasn’t transmitted"):
            await source.send(message(target=CHANNEL, scope=scope))
        assert sent_commands(radio) == []


class TestLocation:
    async def test_is_given_to_the_radio_and_shown_at_once(self, radio, source, listener):
        await source.set_location(54.978312, -1.617812)
        assert radio.commands[-1][:9] == b"\x0e" + struct.pack("<ii", 54_978_312, -1_617_812)
        assert listener.radio.location == (54.978312, -1.617812)
        own_node = listener.nodes[-1]
        assert (own_node.public_key, own_node.latitude, own_node.longitude) == (frames.OWN_KEY, 54.978312, -1.617812)
        assert sent_commands(radio) == []

    async def test_zeros_leave_the_radio_without_one(self, source, listener):
        await source.set_location(0.0, 0.0)
        assert listener.radio.location is None
        assert (listener.nodes[-1].latitude, listener.nodes[-1].longitude) == (None, None)

    @pytest.mark.parametrize(
        ("answer", "failure", "reason"),
        [([frames.ERROR], RadioRefusedError, "refused the location"), ([], OutcomeUnknownError, "may or may not")],
    )
    async def test_stays_as_it_was_when_the_radio_does_not_agree(
        self, radio, source, listener, answer, failure, reason
    ):
        radio.answers[frames.SET_LOCATION] = lambda _command: answer
        with pytest.raises(failure, match=reason):
            await source.set_location(1.0, 2.0)
        assert listener.radio.location == (55.95, -3.19)

    async def test_a_lost_connection_is_not_reported_as_a_message(self, radio, source):
        radio.answers[frames.SET_LOCATION] = lambda _command: []
        change = asyncio.create_task(source.set_location(1.0, 2.0))
        await until(lambda: radio.commands[-1][0] == frames.SET_LOCATION)
        await source.stop()
        with pytest.raises(OutcomeUnknownError, match="its location may or may not"):
            await change

    async def test_needs_a_connection(self, source):
        await source.stop()
        with pytest.raises(RadioRefusedError, match="connected"):
            await source.set_location(1.0, 2.0)

    async def test_says_whether_the_radio_shares_it(self, source, listener):
        assert listener.radio.shares_location is False
        source._radio.self_info["adv_loc_policy"] = 1
        await source.set_location(1.0, 2.0)
        assert listener.radio.shares_location is True

    async def test_is_told_on_connecting_with_what_the_radio_is(self, source, listener):
        assert listener.radio == ReportedRadio(
            public_key=frames.OWN_KEY, name="Base", transport="tcp", location=(55.95, -3.19), shares_location=False
        )


class TestDefaultScope:
    async def reconnect(self, radio, source, answer: bytes) -> None:
        radio.answers[frames.GET_DEFAULT_SCOPE] = lambda _command: [answer]
        connections = radio.connections
        radio.drop()
        await until(lambda: radio.connections > connections and source.ready_radio() is not None)

    async def test_older_firmware_has_none_to_set(self, source):
        assert source.ready_radio().default_scope is None

    @pytest.mark.parametrize(("kept", "expected"), [("#wales", "wales"), ("wales", "wales"), ("", "")])
    async def test_is_read_on_connecting(self, radio, source, kept, expected):
        await self.reconnect(radio, source, frames.default_scope_frame(kept))
        assert source.ready_radio().default_scope == expected

    async def test_is_given_to_the_radio_and_shown_at_once(self, radio, source):
        radio.answers[frames.SET_DEFAULT_SCOPE] = lambda _command: [frames.OK]
        await source.set_default_scope("wales")
        assert radio.commands[-1] == b"\x3f" + b"#wales".ljust(31, b"\0") + scope_key("wales")
        assert source.ready_radio().default_scope == "wales"
        await source.set_default_scope("")
        assert radio.commands[-1] == b"\x3f"
        assert source.ready_radio().default_scope == ""
        assert sent_commands(radio) == []

    @pytest.mark.parametrize(
        ("answer", "failure", "reason"),
        [([frames.ERROR], RadioRefusedError, "refused the default scope"), ([], OutcomeUnknownError, "may or may not")],
    )
    async def test_stays_as_it_was_when_the_radio_does_not_agree(self, radio, source, answer, failure, reason):
        await self.reconnect(radio, source, frames.default_scope_frame("#kent"))
        radio.answers[frames.SET_DEFAULT_SCOPE] = lambda _command: answer
        with pytest.raises(failure, match=reason):
            await source.set_default_scope("wales")
        assert source.ready_radio().default_scope == "kent"
