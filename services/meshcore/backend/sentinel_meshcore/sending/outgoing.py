"""A message on its way out, and the ways it can fail to go."""

from __future__ import annotations

from dataclasses import dataclass

from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.sending.airtime import RadioSettings


@dataclass(frozen=True)
class ChannelTarget:
    """One of the radio's channels, by its place on the radio and its key, so a changed slot is noticed."""

    index: int
    channel: ChannelKey


@dataclass(frozen=True)
class RadioContact:
    """Someone in the radio's contact list who can be written to."""

    public_key: str
    name: str | None


@dataclass(frozen=True)
class OutgoingMessage:
    """What the radio is asked to send."""

    # The stored message's id, for reporting its delivery.
    message_id: int
    target: ChannelTarget | RadioContact
    text: str
    # Unix seconds.
    timestamp: int
    # The scope that may pass it on, or "" for the radio's own setting.
    scope: str = ""


@dataclass(frozen=True)
class ReadyRadio:
    """A connected radio: who it is, how it transmits, and whom it can write to."""

    name: str
    settings: RadioSettings
    channels: tuple[ChannelTarget, ...]
    contacts: tuple[RadioContact, ...]
    # Latitude and longitude, or None while it has none.
    location: tuple[float, float] | None = None
    # Whether it tells others its location when it announces itself.
    shares_location: bool = False


class SendingError(Exception):
    """The message wasn't sent; the text says why, for the operator."""


class SendingRefusedError(SendingError):
    """Sending isn't possible as things are: it is off, there is no radio, or the target is gone."""


class WrongLoginError(SendingError):
    """The username or password is wrong, or this browser hasn't signed in."""


class SendingLimitedError(SendingError):
    """Too many wrong logins, or the hour's airtime is used up."""

    def __init__(self, message: str, retry_after_s: int) -> None:
        super().__init__(message)
        self.retry_after_s = retry_after_s


class RadioRefusedError(SendingError):
    """The radio said no, or was gone before it was asked."""


class OutcomeUnknownError(SendingError):
    """The radio was asked and never answered, so it may have sent the message."""
