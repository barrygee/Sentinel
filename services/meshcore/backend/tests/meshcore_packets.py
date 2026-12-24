"""Builds MeshCore packets for the tests, from the protocol's layout rather than the decoder's code.

Real traffic holds strangers' names, positions and messages, so everything but
one still-encrypted packet is made up here.
"""

from __future__ import annotations

import hashlib
import hmac

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

FLOOD = 1
DIRECT = 2
REQ, TXT_MSG, ACK, ADVERT, GRP_TXT, GRP_DATA, ANON_REQ, PATH = 0, 2, 3, 4, 5, 6, 7, 8
TRACE, MULTIPART, CONTROL, RAW_CUSTOM = 9, 10, 11, 15

PUBLIC_KEY = bytes.fromhex("8b3387e9c5cdea6ac9e5edbaa115cd72")
OPERATOR_KEY = bytes(range(16))

# Heard on a real mesh: a flooded PATH with transport codes and six 3-byte hops, its body encrypted.
REAL_PACKET = bytes.fromhex("20bf12000086864ae3bbc37f39c4ba6edc9be426c07378438ffce081b4b7f0e1a7984d0f95269b4dcec46499")
REAL_PACKET_HASH = "ce28b7e02ef16e08"


def packet(payload_type: int, payload: bytes, route: int = FLOOD, path: bytes = b"", hash_size: int = 1) -> bytes:
    """A whole packet without transport codes."""
    path_length = (hash_size - 1) << 6 | len(path) // hash_size
    return bytes([payload_type << 2 | route, path_length]) + path + payload


def node_key(seed: int = 1) -> Ed25519PrivateKey:
    """A node's identity, the same for the same seed."""
    return Ed25519PrivateKey.from_private_bytes(bytes([seed]) * 32)


def public_key_hex(seed: int = 1) -> str:
    return node_key(seed).public_key().public_bytes_raw().hex()


def app_data(
    name: str | None = "Hilltop",
    role: int = 2,
    position: tuple[float, float] | None = (54.5, -1.25),
    features: bytes = b"",
) -> bytes:
    """An advert's app data; ``features`` holds one or both 2-byte feature fields."""
    flags = role | (0x10 if position else 0) | (0x80 if name is not None else 0)
    flags |= {0: 0, 2: 0x20, 4: 0x60}[len(features)]
    encoded = bytes([flags])
    for coordinate in position or ():
        encoded += round(coordinate * 1_000_000).to_bytes(4, "little", signed=True)
    return encoded + features + (name or "").encode()


def advert(seed: int = 1, timestamp: int = 1_000, content: bytes | None = None, forged: bool = False) -> bytes:
    """An advert payload signed by the node (or, when ``forged``, by another one)."""
    content = app_data() if content is None else content
    stamp = timestamp.to_bytes(4, "little")
    public_key = node_key(seed).public_key().public_bytes_raw()
    signer = node_key(seed + 100 if forged else seed)
    return public_key + stamp + signer.sign(public_key + stamp + content) + content


def channel_payload(plaintext: bytes, key: bytes = PUBLIC_KEY) -> bytes:
    """``plaintext`` sent on the channel with ``key``: zero-padded, AES-ECB, then a 2-byte MAC."""
    padded = plaintext + bytes(-len(plaintext) % 16)
    encryptor = Cipher(algorithms.AES(key), modes.ECB()).encryptor()
    ciphertext = encryptor.update(padded) + encryptor.finalize()
    mac = hmac.new(key + bytes(16), ciphertext, hashlib.sha256).digest()[:2]
    return hashlib.sha256(key).digest()[:1] + mac + ciphertext


def channel_text(text: str, timestamp: int = 1_700_000_000, flags: int = 0, key: bytes = PUBLIC_KEY) -> bytes:
    """A channel text message payload."""
    return channel_payload(timestamp.to_bytes(4, "little") + bytes([flags]) + text.encode(), key)
