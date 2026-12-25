"""Group channels: the keys the operator holds, and the messages they open."""

from __future__ import annotations

import hashlib
import hmac
from collections.abc import Iterable
from dataclasses import dataclass

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

from sentinel_meshcore.packet.reader import ByteReader
from sentinel_meshcore.packet.text import clean_text

PUBLIC_CHANNEL_NAME = "Public"
# Every MeshCore radio ships with this key, so it is public knowledge rather than a secret.
PUBLIC_CHANNEL_KEY = bytes.fromhex("8b3387e9c5cdea6ac9e5edbaa115cd72")

_MAC_BYTES = 2
_CIPHER_BLOCK_BYTES = 16


@dataclass(frozen=True)
class ChannelKey:
    """A channel's name and 16-byte key."""

    name: str
    key: bytes

    @property
    def channel_hash(self) -> int:
        """The one byte a packet names its channel by. Different channels can share it."""
        return hashlib.sha256(self.key).digest()[0]

    def open(self, mac: bytes, ciphertext: bytes) -> bytes | None:
        """Decrypt ``ciphertext``, or return None when it wasn't sent with this key."""
        # The firmware signs with the key zero-padded to 32 bytes; HMAC pads the same way, so it needs none here.
        expected_mac = hmac.new(self.key, ciphertext, hashlib.sha256).digest()[:_MAC_BYTES]
        if not hmac.compare_digest(expected_mac, mac):
            return None
        # AES-ECB is what the MeshCore protocol uses; this only reads it.
        decryptor = Cipher(algorithms.AES(self.key), modes.ECB()).decryptor()
        return decryptor.update(ciphertext) + decryptor.finalize()


class ChannelKeyring:
    """The channels that can be read: Public, the companion radio's, and those the operator entered."""

    def __init__(self, operator_keys: Iterable[ChannelKey] = (), radio_keys: Iterable[ChannelKey] = ()) -> None:
        keys_by_secret = {PUBLIC_CHANNEL_KEY: ChannelKey(PUBLIC_CHANNEL_NAME, PUBLIC_CHANNEL_KEY)}
        keys_by_secret.update((channel.key, channel) for channel in radio_keys)
        # The operator's name for a key wins, including for the Public one.
        keys_by_secret.update((channel.key, channel) for channel in operator_keys)
        self._keys = tuple(keys_by_secret.values())

    def name_of(self, key: bytes) -> str | None:
        """What the channel with this key is called here, or None when it isn't held."""
        return next((channel.name for channel in self._keys if channel.key == key), None)

    def open(self, channel_hash: int, mac: bytes, ciphertext: bytes) -> tuple[ChannelKey, bytes] | None:
        """The channel a packet belongs to and its plaintext, or None when no key fits."""
        for channel in self._keys:
            if channel.channel_hash != channel_hash:
                continue
            plaintext = channel.open(mac, ciphertext)
            if plaintext is not None:
                return channel, plaintext
        return None


@dataclass(frozen=True)
class ChannelMessage:
    """A channel message that one of the keys opened."""

    channel_name: str
    # Unix seconds by the sender's own clock.
    timestamp: int
    # What the sender calls itself. Channel messages aren't signed, so anyone can claim any name.
    sender_name: str | None
    text: str


@dataclass(frozen=True)
class ChannelPayload:
    """A GRP_TXT or GRP_DATA packet; ``message`` is set when it is text we could open."""

    channel_hash: str
    channel_name: str | None
    message: ChannelMessage | None


def split_sender(body: str) -> tuple[str | None, str]:
    """The sender's name and the text: the firmware sends "<sender>: <text>" as one string."""
    sender_name, separator, text = body.partition(": ")
    return (sender_name or None, text) if separator else (None, body)


def _read_message(channel_name: str, plaintext: bytes) -> ChannelMessage | None:
    """Read a decrypted text message, or None when it is a kind of text this version doesn't know."""
    reader = ByteReader(plaintext)
    timestamp = reader.take_unsigned(4, "message timestamp")
    text_type = reader.take_unsigned(1, "message flags") >> 2
    if text_type != 0:
        return None
    sender_name, text = split_sender(clean_text(reader.take_rest()))
    return ChannelMessage(channel_name, timestamp, sender_name, text)


def parse_channel_payload(payload: bytes, keyring: ChannelKeyring, is_text: bool) -> ChannelPayload:
    """Read a channel packet, opening it when ``keyring`` holds its key.

    Raises:
        MalformedPacketError: when it is cut short.
    """
    reader = ByteReader(payload)
    channel_hash = reader.take_unsigned(1, "channel hash")
    mac = reader.take(_MAC_BYTES, "channel MAC")
    ciphertext = reader.take_rest()
    opened = None
    if ciphertext and len(ciphertext) % _CIPHER_BLOCK_BYTES == 0:
        opened = keyring.open(channel_hash, mac, ciphertext)
    if opened is None:
        return ChannelPayload(f"{channel_hash:02x}", None, None)
    channel, plaintext = opened
    message = _read_message(channel.name, plaintext) if is_text else None
    return ChannelPayload(f"{channel_hash:02x}", channel.name, message)
