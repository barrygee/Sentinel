"""The operator's own companion radio, read for as long as it is wanted, and asked to send their messages.

Only :meth:`CompanionSource.send` makes the radio transmit. Every other command
asks the radio itself for something.
"""

from __future__ import annotations

import asyncio
import logging
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any

from sentinel_meshcore.config import CompanionConfig
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.advert import usable_position
from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.packet.kinds import NodeRole
from sentinel_meshcore.packet.text import clean_text
from sentinel_meshcore.radio_reports import RadioListener, ReportedMessage
from sentinel_meshcore.reported_node import ReportedNode
from sentinel_meshcore.sending.airtime import RadioSettings
from sentinel_meshcore.sending.outgoing import (
    ChannelTarget,
    OutcomeUnknownError,
    OutgoingMessage,
    RadioContact,
    RadioRefusedError,
    ReadyRadio,
)
from sentinel_meshcore.sources.bluetooth import BluetoothUnavailableError, describe_bluetooth_failure
from sentinel_meshcore.sources.radio_link import ANSWER_LIMIT_S, RadioUnavailableError, open_radio
from sentinel_meshcore.sources.reconnecting import ReconnectingSource, describe_connection_failure, now_ms

if TYPE_CHECKING:
    from meshcore import MeshCore
    from meshcore.events import Event

logger = logging.getLogger(__name__)

# How long the radio may be silent before it is asked whether it is still there.
SILENCE_LIMIT_S = 60.0
# Packets held while the store catches up; more are dropped rather than filling memory.
MAX_WAITING_EVENTS = 1000
# Channels asked for when the radio doesn't say how many it has, and the most ever asked for.
DEFAULT_CHANNEL_COUNT = 8
MAX_CHANNEL_COUNT = 64
# More than any radio holds; this only ends a radio that never says it has no more.
MAX_MESSAGES_READ = 1000
# Longest a message waits for the radio to be free. Later than this the operator has given up on it.
SEND_WAIT_LIMIT_S = 20.0
# Direct messages whose confirmation is still looked out for.
MAX_AWAITED_CONFIRMATIONS = 100
# A direct message not confirmed in this long probably didn't arrive.
CONFIRMATION_LIMIT_S = 30
# The shortest time between reading the contacts again because the radio heard someone new.
CONTACTS_REFRESH_S = 60.0

_NO_ANSWER = "The companion radio didn’t answer, so the message may or may not have been transmitted."
_PLAIN_TEXT = 0
_ROOM_POST = 2


@dataclass
class _SendRequest:
    """A message waiting for the radio; ``sent`` ends when the radio has taken it, or with why it hasn't."""

    message: OutgoingMessage
    sent: asyncio.Future[None]
    give_up_at: float = field(default_factory=lambda: time.monotonic() + SEND_WAIT_LIMIT_S)


class RadioLostError(Exception):
    """The connection to the radio ended."""


def _role_name(node_type: int) -> str:
    try:
        return NodeRole(node_type).name.lower()
    except ValueError:
        return NodeRole.NONE.name.lower()


def _reported_node(
    public_key: str, name: str, node_type: int, position: tuple[float, float], advert_timestamp: int, last_heard_ms: int
) -> ReportedNode:
    latitude, longitude = usable_position(*position)
    return ReportedNode(
        public_key=public_key,
        name=clean_text(name.encode()) or None,
        role=_role_name(node_type),
        latitude=latitude,
        longitude=longitude,
        advert_timestamp=advert_timestamp,
        last_heard_ms=last_heard_ms,
    )


class CompanionSource(ReconnectingSource):
    """Keeps the companion radio connected and hands on everything it reports."""

    kind = "companion"

    def __init__(
        self,
        config: CompanionConfig,
        pin: str,
        listener: RadioListener,
        *,
        connect: Callable[[CompanionConfig, str], Awaitable[MeshCore]] = open_radio,
    ) -> None:
        super().__init__(config.source_id, config.display_name, listener.ingest)
        self._config = config
        self._pin = pin
        self._listener = listener
        self._connect = connect
        self._public_key = ""
        self._channels: dict[int, ChannelKey] = {}
        self._contacts: dict[str, RadioContact] = {}
        self._contacts_read_at = 0.0  # time.monotonic()
        # The connected radio, and what waits to be done with it. The radio answers one command
        # at a time, so everything goes through this one queue.
        self._radio: MeshCore | None = None
        self._waiting: asyncio.Queue[Event | _SendRequest] = asyncio.Queue()
        # The confirmation code the radio expects for a direct message → the message and who it was for.
        self._awaited: dict[str, OutgoingMessage] = {}

    async def _listen(self) -> None:
        """Connect, read what the radio knows, and hand on what it hears until the connection ends."""
        radio = await self._connect(self._config, self._pin)
        try:
            # From here on, so nothing heard while its contacts are read is missed.
            self._waiting = self._collect_events(radio)
            self._public_key = radio.self_info["public_key"]
            await self._read_nodes(radio)
            await self._read_channels(radio)
            self._radio = radio
            self._note_live()
            await self._read_messages(radio)
            while True:
                await self._take_next(radio)
        finally:
            self._radio = None
            self._awaited.clear()
            self._refuse_waiting()
            await radio.disconnect()

    def ready_radio(self) -> ReadyRadio | None:
        """Who the radio is and whom it can write to, or None while it isn't connected."""
        if self._radio is None:
            return None
        this_radio = self._radio.self_info
        return ReadyRadio(
            name=this_radio["name"],
            settings=RadioSettings(
                frequency_mhz=this_radio["radio_freq"],
                bandwidth_khz=this_radio["radio_bw"],
                spreading_factor=this_radio["radio_sf"],
                coding_rate=this_radio["radio_cr"],
            ),
            channels=tuple(ChannelTarget(index, channel) for index, channel in self._channels.items()),
            contacts=tuple(self._contacts.values()),
        )

    async def send(self, message: OutgoingMessage) -> None:
        """Have the radio transmit a message, once. Returns when the radio has taken it.

        Raises:
            RadioRefusedError: when it wasn't sent.
            OutcomeUnknownError: when the radio didn't say.
        """
        if self._radio is None:
            raise RadioRefusedError("The companion radio isn’t connected.")
        request = _SendRequest(message, asyncio.get_running_loop().create_future())
        self._waiting.put_nowait(request)
        await request.sent

    def _refuse_waiting(self) -> None:
        """The connection ended: nothing still waiting was sent."""
        while not self._waiting.empty():
            waiting = self._waiting.get_nowait()
            if isinstance(waiting, _SendRequest) and not waiting.sent.done():
                waiting.sent.set_exception(RadioRefusedError("The connection to the companion radio was lost."))

    async def _take_send_request(self, radio: MeshCore, request: _SendRequest) -> None:
        if request.sent.done():
            return
        if time.monotonic() > request.give_up_at:
            request.sent.set_exception(RadioRefusedError("The companion radio was busy. Try again."))
            return
        try:
            await self._transmit(radio, request.message)
        except (RadioRefusedError, OutcomeUnknownError) as exc:
            failure: Exception | None = exc
        except BaseException:
            # Stopped, or something unforeseen, with the command perhaps already given.
            if not request.sent.done():
                request.sent.set_exception(OutcomeUnknownError(_NO_ANSWER))
            raise
        else:
            failure = None
        if request.sent.done():
            return
        if failure is None:
            request.sent.set_result(None)
        else:
            request.sent.set_exception(failure)

    async def _transmit(self, radio: MeshCore, message: OutgoingMessage) -> None:
        target = message.target
        if isinstance(target, ChannelTarget):
            if self._channels.get(target.index) != target.channel:
                raise RadioRefusedError("The channel has changed on the companion radio.")
            answer = await radio.commands.send_chan_msg(target.index, message.text, message.timestamp)
        else:
            confirmation_due = message.timestamp - CONFIRMATION_LIMIT_S
            if any(
                earlier.target == target and earlier.timestamp <= confirmation_due for earlier in self._awaited.values()
            ):
                # An earlier message to them was never confirmed, so the route the radio knows may
                # be dead. Forgetting it sends this one by every route.
                await radio.commands.reset_path(target.public_key)
            answer = await radio.commands.send_msg(target.public_key, message.text, message.timestamp)
        if answer.is_error():
            if "error_code" in answer.payload:
                raise RadioRefusedError("The companion radio refused the message.")
            raise OutcomeUnknownError(_NO_ANSWER)
        confirmation = answer.payload.get("expected_ack")
        if isinstance(target, RadioContact) and confirmation and any(confirmation):
            while len(self._awaited) >= MAX_AWAITED_CONFIRMATIONS:
                self._awaited.pop(next(iter(self._awaited)))
            self._awaited[confirmation.hex()] = message

    async def _take_confirmation(self, code: str | None) -> None:
        """A node confirmed a direct message; it also proves the route to it works."""
        message = self._awaited.get(code or "")
        if message is None:
            return
        self._awaited = {code: earlier for code, earlier in self._awaited.items() if earlier.target != message.target}
        try:
            await self._listener.message_delivered(message.message_id)
        except Exception:
            logger.exception("MeshCore: could not record that a message was delivered")

    @staticmethod
    def _collect_events(radio: MeshCore) -> asyncio.Queue[Event | _SendRequest]:
        from meshcore import EventType

        events: asyncio.Queue[Event | _SendRequest] = asyncio.Queue()

        def collect(event: Event) -> None:
            if event.type == EventType.DISCONNECTED or events.qsize() < MAX_WAITING_EVENTS:
                events.put_nowait(event)

        for event_type in (
            EventType.RX_LOG_DATA,
            EventType.MESSAGES_WAITING,
            EventType.ACK,
            EventType.ADVERTISEMENT,
            EventType.DISCONNECTED,
        ):
            radio.subscribe(event_type, collect)
        return events

    async def _take_next(self, radio: MeshCore) -> None:
        """Handle the next message to send or thing the radio says, or check on it when it has been silent."""
        from meshcore import EventType

        try:
            event = await asyncio.wait_for(self._waiting.get(), SILENCE_LIMIT_S)
        except TimeoutError:
            answer = await radio.commands.send_device_query()
            if answer.is_error():
                raise RadioLostError("the radio stopped answering") from None
            return
        if isinstance(event, _SendRequest):
            await self._take_send_request(radio, event)
            return
        if event.type == EventType.DISCONNECTED:
            raise RadioLostError("the connection to the radio was lost")
        if event.type == EventType.MESSAGES_WAITING:
            await self._read_messages(radio)
        elif event.type == EventType.ACK:
            await self._take_confirmation(event.payload.get("code"))
        elif event.type == EventType.ADVERTISEMENT:
            await self._take_advert_notice(radio, event.payload["public_key"])
        else:
            await self._take_heard_packet(event.payload)

    async def _take_advert_notice(self, radio: MeshCore, public_key: str) -> None:
        """The radio heard a contact's advert. Someone new may have joined its contacts, so read them again."""
        is_due = time.monotonic() - self._contacts_read_at >= CONTACTS_REFRESH_S
        if public_key not in radio.contacts and is_due:
            await self._read_nodes(radio)

    async def _take_heard_packet(self, heard: dict[str, Any]) -> None:
        packet_hex = heard.get("payload")
        if packet_hex:
            await self._hand_on(
                PacketObservation(
                    source_id=self.source_id,
                    observer_key=self._public_key,
                    received_at_ms=now_ms(),
                    raw_bytes=bytes.fromhex(packet_hex),
                    snr=heard.get("snr"),
                    rssi=heard.get("rssi"),
                )
            )

    async def _read_nodes(self, radio: MeshCore) -> None:
        """Learn the radio itself, where every packet it hears ends, and its contacts."""
        this_radio = radio.self_info
        heard_now_ms = now_ms()
        nodes = [
            _reported_node(
                self._public_key,
                this_radio["name"],
                this_radio["adv_type"],
                (this_radio["adv_lat"], this_radio["adv_lon"]),
                advert_timestamp=0,
                last_heard_ms=heard_now_ms,
            )
        ]
        self._contacts_read_at = time.monotonic()
        answer = await radio.commands.get_contacts(timeout=ANSWER_LIMIT_S)
        if answer is None or answer.is_error():
            logger.warning("MeshCore: the companion radio did not list its contacts")
        else:
            self._contacts = {
                contact["public_key"]: RadioContact(
                    contact["public_key"], clean_text(contact["adv_name"].encode()) or None
                )
                for contact in answer.payload.values()
                # Repeaters and sensors don't chat, and a room has to be logged in to first.
                if contact["type"] == NodeRole.COMPANION
            }
            nodes.extend(
                _reported_node(
                    contact["public_key"],
                    contact["adv_name"],
                    contact["type"],
                    (contact["adv_lat"], contact["adv_lon"]),
                    advert_timestamp=contact["last_advert"],
                    # By the radio's clock, which can be ahead of ours.
                    last_heard_ms=min(contact["lastmod"] * 1000, heard_now_ms),
                )
                for contact in answer.payload.values()
            )
        await self._listener.learn_nodes(nodes)

    async def _read_channels(self, radio: MeshCore) -> None:
        """Learn the channels set up on the radio, so their packets can be read."""
        device = await radio.commands.send_device_query()
        reported_count = DEFAULT_CHANNEL_COUNT if device.is_error() else device.payload.get("max_channels")
        self._channels = {}
        for index in range(min(reported_count or DEFAULT_CHANNEL_COUNT, MAX_CHANNEL_COUNT)):
            answer = await radio.commands.get_channel(index)
            if answer.is_error():
                continue
            name = clean_text(answer.payload["channel_name"].encode())
            secret = bytes(answer.payload["channel_secret"])
            # An unused slot has no name and a key of zeros.
            if name and len(secret) == 16 and any(secret):
                self._channels[index] = ChannelKey(name, secret)
        self._listener.learn_channels(list(self._channels.values()))

    async def _read_messages(self, radio: MeshCore) -> None:
        """Take the messages waiting on the radio, unless the operator leaves those to their phone."""
        from meshcore import EventType

        if not self._config.read_messages:
            return
        for _ in range(MAX_MESSAGES_READ):
            answer = await radio.commands.get_msg()
            if answer.is_error() or answer.type == EventType.NO_MORE_MSGS:
                return
            message = self._reported_message(answer.payload)
            if message is None:
                continue
            try:
                await self._listener.take_message(message)
            except Exception:
                logger.exception("MeshCore: could not store a message from the companion radio")

    def _reported_message(self, payload: dict[str, Any]) -> ReportedMessage | None:
        """The message in an answer, or None for one that isn't text to read."""
        text_type = payload.get("txt_type")
        if text_type not in (_PLAIN_TEXT, _ROOM_POST):
            return None
        text = clean_text(payload["text"].encode())
        if "channel_idx" in payload:
            channel = self._channels.get(payload["channel_idx"])
            return None if channel is None else ReportedMessage(text, payload["sender_timestamp"], channel=channel)
        return ReportedMessage(
            text,
            payload["sender_timestamp"],
            peer_key_prefix=payload["pubkey_prefix"],
            author_key_prefix=payload.get("signature"),
        )

    def _describe_failure(self, failure: Exception | None) -> str:
        if failure is None:
            return "connection closed"
        if isinstance(failure, BluetoothUnavailableError | RadioUnavailableError | RadioLostError):
            return str(failure)
        if self._config.transport == "ble":
            described = describe_bluetooth_failure(failure)
            if described is not None:
                return described
        return describe_connection_failure(failure, "the radio")
