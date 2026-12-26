"""Sends a message the operator wrote: checks the browser may send and the limits, records it, and hands it to the radio.

Nothing here sends by itself. There are no retries either: a message that isn't
confirmed stays so until the operator sends it again.
"""

from __future__ import annotations

import asyncio
import math
import time
from collections.abc import Callable, Sequence
from typing import Protocol

from sentinel_meshcore.packet.channels import ChannelKey, split_sender
from sentinel_meshcore.packet.text import clean_text
from sentinel_meshcore.sending.airtime import HOUR_S, RadioSettings, hourly_allowance_s, message_airtime_s
from sentinel_meshcore.sending.login import SendingLogin
from sentinel_meshcore.sending.outgoing import (
    ChannelTarget,
    OutcomeUnknownError,
    OutgoingMessage,
    RadioContact,
    ReadyRadio,
    SendingError,
    SendingLimitedError,
    SendingRefusedError,
)
from sentinel_meshcore.sending.scopes import ChannelScopes, clean_default_scope
from sentinel_meshcore.store.known_radios import KnownRadios
from sentinel_meshcore.store.mesh_reader import MeshReader
from sentinel_meshcore.store.mesh_store import MeshStore, ReadableMessage
from sentinel_meshcore.store.tables import MeshMessage, MeshRadio

# What fits in one packet with room to spare: the firmware cuts a longer one short, or refuses it.
MAX_MESSAGE_BYTES = 150
_NO_RADIO = "The companion radio isn’t connected."


class SendingRadio(Protocol):
    """What sending needs of the companion radio's connection."""

    def ready_radio(self) -> ReadyRadio | None:
        """The radio as it is now, or None while it isn't connected."""

    async def send(self, message: OutgoingMessage) -> None:
        """Have the radio send a message; raises a SendingError when it doesn't."""

    async def set_location(self, latitude: float, longitude: float) -> None:
        """Have the radio keep this as its location; raises a SendingError when it doesn't."""

    async def set_default_scope(self, scope: str) -> None:
        """Have the radio fall back on this scope, or with "" on none; raises a SendingError when it doesn't."""


def _name_prefix_bytes(radio: ReadyRadio) -> int:
    """On a channel the radio puts its own name and ": " before the text."""
    return len(radio.name.encode()) + 2


def text_limit_bytes(radio: ReadyRadio, *, on_channel: bool) -> int:
    """The most bytes of text one message takes."""
    return max(0, MAX_MESSAGE_BYTES - (_name_prefix_bytes(radio) if on_channel else 0))


class MessageSender:
    """Sends through whichever companion radio is connected."""

    def __init__(
        self,
        login: SendingLogin,
        scopes: ChannelScopes,
        known_radios: KnownRadios,
        store: MeshStore,
        reader: MeshReader,
        current_radio: Callable[[], SendingRadio | None],
        channel_label: Callable[[ChannelKey], str],
    ) -> None:
        self.login = login
        self._scopes = scopes
        self._known_radios = known_radios
        self._store = store
        self._reader = reader
        self._current_radio = current_radio
        self._channel_label = channel_label
        # One at a time, so that two sent together can't both fit in the last of the hour's airtime.
        self._sending = asyncio.Lock()

    def ready_radio(self) -> ReadyRadio | None:
        """The connected radio, or None."""
        radio = self._current_radio()
        return radio.ready_radio() if radio is not None else None

    def channel_label(self, target: ChannelTarget) -> str:
        """What the channel is called here."""
        return self._channel_label(target.channel)

    async def channel_scopes(self, radio: ReadyRadio) -> list[str]:
        """The scope of each of the radio's channels, in their order; "" is the radio's own setting."""
        return await self._scopes.scopes_of([target.channel for target in radio.channels])

    async def scope_names(self) -> list[str]:
        """Every scope a channel can use."""
        return await self._scopes.names()

    async def add_scope(self, token: str, name: str) -> None:
        """Add a scope for channels to use; raises a SendingError when it can't be added."""
        await self.login.require(token)
        await self._scopes.add(name)

    async def remove_scope(self, token: str, name: str) -> None:
        """Remove a scope; raises a SendingError when it can't be, as while a channel on the radio uses it."""
        await self.login.require(token)
        radio = self.ready_radio()
        channels = (
            [ChannelKey(self.channel_label(target), target.channel.key) for target in radio.channels] if radio else []
        )
        await self._scopes.remove(name, channels)

    async def choose_scope(self, token: str, channel_index: int, channel_name: str, scope: str) -> None:
        """Limit a channel's messages to a scope in the list, or with "" leave them to the radio's own setting.

        Raises:
            SendingError: when the browser isn't signed in, or the channel or the scope is gone.
        """
        await self.login.require(token)
        radio = self.ready_radio()
        if radio is None:
            raise SendingRefusedError(_NO_RADIO)
        await self._scopes.choose(self._find_channel(radio, channel_index, channel_name).channel, scope)

    async def known_radios(self) -> Sequence[MeshRadio]:
        """Every radio that has been connected, the latest first."""
        return await self._known_radios.all()

    async def forget_radio(self, token: str, public_key: str) -> None:
        """Take a radio off the list; raises a SendingError while it is connected, as it would only come back."""
        await self.login.require(token)
        radio = self.ready_radio()
        if radio is not None and radio.public_key == public_key:
            raise SendingRefusedError("That radio is connected. Remove it under Companion Radio first.")
        await self._known_radios.forget(public_key)

    async def set_location(self, token: str, public_key: str, location: tuple[float, float] | None) -> None:
        """Set one radio's own location, or with None remove it.

        Raises:
            SendingError: when it can't be, as while that radio isn't the one connected.
        """
        await self.login.require(token)
        connection = self._current_radio()
        radio = connection.ready_radio() if connection is not None else None
        if connection is None or radio is None or radio.public_key != public_key:
            raise SendingRefusedError("That radio isn’t connected.")
        # The firmware has no "none": it keeps 0,0 until a location is set.
        await connection.set_location(*(location or (0.0, 0.0)))

    async def set_default_scope(self, token: str, scope: str) -> None:
        """Set the scope the radio falls back on, or with "" remove it; raises a SendingError when it can't be."""
        await self.login.require(token)
        connection = self._current_radio()
        if connection is None:
            raise SendingRefusedError(_NO_RADIO)
        await connection.set_default_scope(clean_default_scope(scope))

    async def send(
        self,
        token: str,
        text: str,
        *,
        channel_index: int | None = None,
        channel_name: str | None = None,
        contact_key: str | None = None,
    ) -> MeshMessage:
        """Send ``text`` on a channel (its index and name) or to a contact (its key), and return the record of it.

        ``token`` is the sending browser's, from :class:`SendingLogin`.

        Raises:
            SendingError: when it isn't sent, or may not have been; its text says why.
        """
        await self.login.require(token)
        async with self._sending:
            connection = self._current_radio()
            radio = connection.ready_radio() if connection is not None else None
            if connection is None or radio is None:
                raise SendingRefusedError(_NO_RADIO)
            target = self._find_target(radio, channel_index, channel_name, contact_key)
            text = self._checked_text(radio, target, text)
            await self._check_airtime(radio, target, text)
            scope = (await self._scopes.scopes_of([target.channel]))[0] if isinstance(target, ChannelTarget) else ""
            sent_at_ms = int(time.time() * 1000)
            record = await self._store.add_outgoing(self._readable(radio, target, text, sent_at_ms // 1000), sent_at_ms)
            try:
                await connection.send(OutgoingMessage(record.id, target, text, record.sender_timestamp, scope))
            except OutcomeUnknownError:
                await self._store.settle_outgoing(record.id, "unknown")
                raise
            except SendingError:
                await self._store.settle_outgoing(record.id, "failed")
                raise
            return await self._store.settle_outgoing(record.id, "sent") or record

    def _find_target(
        self, radio: ReadyRadio, channel_index: int | None, channel_name: str | None, contact_key: str | None
    ) -> ChannelTarget | RadioContact:
        """Whom the message is for."""
        if contact_key is not None:
            contact = next((contact for contact in radio.contacts if contact.public_key == contact_key), None)
            if contact is None:
                raise SendingRefusedError("That contact isn’t on the companion radio.")
            return contact
        return self._find_channel(radio, channel_index, channel_name)

    def _find_channel(self, radio: ReadyRadio, channel_index: int | None, channel_name: str | None) -> ChannelTarget:
        """The channel in that place, which must still have the name the operator saw there."""
        for target in radio.channels:
            if target.index == channel_index and self.channel_label(target) == channel_name:
                return target
        raise SendingRefusedError("That channel isn’t on the companion radio any more.")

    @staticmethod
    def _checked_text(radio: ReadyRadio, target: ChannelTarget | RadioContact, text: str) -> str:
        cleaned = clean_text(text.encode("utf-8", errors="ignore"))
        if not cleaned:
            raise SendingRefusedError("Write a message first.")
        limit = text_limit_bytes(radio, on_channel=isinstance(target, ChannelTarget))
        if len(cleaned.encode()) > limit:
            raise SendingRefusedError(f"The message is too long: it can be {limit} bytes.")
        return cleaned

    async def _check_airtime(self, radio: ReadyRadio, target: ChannelTarget | RadioContact, text: str) -> None:
        """Refuse a message that would take this hour's messages over what the band allows."""
        now_ms = int(time.time() * 1000)
        sent = await self._reader.sent_since(now_ms - HOUR_S * 1000)
        used = [(message.recorded_at_ms, _airtime_of(message, radio.settings)) for message in sent]
        text_bytes = len(text.encode()) + (_name_prefix_bytes(radio) if isinstance(target, ChannelTarget) else 0)
        over_s = (
            sum(airtime_s for _, airtime_s in used)
            + message_airtime_s(text_bytes, radio.settings)
            - hourly_allowance_s(radio.settings)
        )
        if over_s <= 0:
            return
        # It fits once enough of the oldest are more than an hour old.
        wait_ms = HOUR_S * 1000
        for sent_at_ms, airtime_s in used:
            over_s -= airtime_s
            if over_s <= 0:
                wait_ms = sent_at_ms + HOUR_S * 1000 - now_ms
                break
        wait_s = max(1, math.ceil(wait_ms / 1000))
        minutes = math.ceil(wait_s / 60)
        raise SendingLimitedError(
            f"This hour’s transmitting time is used up. Try again in {minutes} minute{'' if minutes == 1 else 's'}.",
            wait_s,
        )

    def _readable(
        self, radio: ReadyRadio, target: ChannelTarget | RadioContact, text: str, timestamp: int
    ) -> ReadableMessage:
        """The message as it is stored: a channel one exactly as it will read if a repeater passes it back to us."""
        name = clean_text(radio.name.encode())
        if isinstance(target, RadioContact):
            return ReadableMessage(text, timestamp, sender_name=name or None, peer_public_key=target.public_key)
        sender_name, channel_text = split_sender(f"{name}: {text}")
        return ReadableMessage(channel_text, timestamp, sender_name, channel_name=self.channel_label(target))


def _airtime_of(message: MeshMessage, settings: RadioSettings) -> float:
    sender_bytes = len((message.sender_name or "").encode()) + 2 if message.channel_name is not None else 0
    return message_airtime_s(len(message.text.encode()) + sender_bytes, settings)
