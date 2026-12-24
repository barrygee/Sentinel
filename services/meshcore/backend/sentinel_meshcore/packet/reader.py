"""A bounds-checked cursor over untrusted packet bytes."""

from __future__ import annotations


class MalformedPacketError(ValueError):
    """The bytes are not a valid MeshCore packet."""


class ByteReader:
    """Reads fields in order; a field that runs past the end raises :class:`MalformedPacketError`.

    MeshCore's multi-byte integers are little-endian.
    """

    def __init__(self, content: bytes) -> None:
        self._content = content
        self._position = 0

    @property
    def remaining(self) -> int:
        """How many bytes are left to read."""
        return len(self._content) - self._position

    def take(self, length: int, field_name: str) -> bytes:
        """Return the next ``length`` bytes, naming ``field_name`` in the error when they aren't there."""
        if length > self.remaining:
            raise MalformedPacketError(f"{field_name} needs {length} bytes, {self.remaining} left")
        chunk = self._content[self._position : self._position + length]
        self._position += length
        return chunk

    def take_rest(self) -> bytes:
        """Return everything left (possibly nothing)."""
        return self.take(self.remaining, "rest")

    def take_unsigned(self, length: int, field_name: str) -> int:
        """Return the next ``length`` bytes as an unsigned integer."""
        return int.from_bytes(self.take(length, field_name), "little")

    def take_signed(self, length: int, field_name: str) -> int:
        """Return the next ``length`` bytes as a signed integer."""
        return int.from_bytes(self.take(length, field_name), "little", signed=True)
