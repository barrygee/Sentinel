"""The operator's own companion radio, read for as long as it is wanted.

Receive-only for now: every command sent asks the radio itself for something,
and none makes it transmit.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import TYPE_CHECKING, Any

from sentinel_meshcore.config import CompanionConfig
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.advert import usable_position
from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.packet.kinds import NodeRole
from sentinel_meshcore.packet.text import clean_text
from sentinel_meshcore.radio_reports import RadioListener, ReportedMessage
from sentinel_meshcore.reported_node import ReportedNode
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

_PLAIN_TEXT = 0
_ROOM_POST = 2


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

    async def _listen(self) -> None:
        """Connect, read what the radio knows, and hand on what it hears until the connection ends."""
        radio = await self._connect(self._config, self._pin)
        try:
            # From here on, so nothing heard while its contacts are read is missed.
            events = self._collect_events(radio)
            self._public_key = radio.self_info["public_key"]
            await self._read_nodes(radio)
            await self._read_channels(radio)
            self._note_live()
            await self._read_messages(radio)
            while True:
                await self._take_next(radio, events)
        finally:
            await radio.disconnect()

    @staticmethod
    def _collect_events(radio: MeshCore) -> asyncio.Queue[Event]:
        from meshcore import EventType

        events: asyncio.Queue[Event] = asyncio.Queue()

        def collect(event: Event) -> None:
            if event.type == EventType.DISCONNECTED or events.qsize() < MAX_WAITING_EVENTS:
                events.put_nowait(event)

        for event_type in (EventType.RX_LOG_DATA, EventType.MESSAGES_WAITING, EventType.DISCONNECTED):
            radio.subscribe(event_type, collect)
        return events

    async def _take_next(self, radio: MeshCore, events: asyncio.Queue[Event]) -> None:
        """Handle the next thing the radio says, or check on it when it has been silent."""
        from meshcore import EventType

        try:
            event = await asyncio.wait_for(events.get(), SILENCE_LIMIT_S)
        except TimeoutError:
            answer = await radio.commands.send_device_query()
            if answer.is_error():
                raise RadioLostError("the radio stopped answering") from None
            return
        if event.type == EventType.DISCONNECTED:
            raise RadioLostError("the connection to the radio was lost")
        if event.type == EventType.MESSAGES_WAITING:
            await self._read_messages(radio)
        else:
            await self._take_heard_packet(event.payload)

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
        answer = await radio.commands.get_contacts(timeout=ANSWER_LIMIT_S)
        if answer is None or answer.is_error():
            logger.warning("MeshCore: the companion radio did not list its contacts")
        else:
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
