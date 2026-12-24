"""Turning text sent by strangers into something safe to store and show."""

from __future__ import annotations

import unicodedata

# Zero-width joiner: a control-like character that emoji sequences need.
_ZERO_WIDTH_JOINER = "\u200d"


def clean_text(encoded: bytes) -> str:
    """Decode UTF-8 up to the first NUL, without control or text-direction characters.

    Bad bytes become the replacement character: radios cut names and messages to
    length, sometimes in the middle of one. Line breaks are kept.
    """
    decoded = encoded.split(b"\0", 1)[0].decode("utf-8", errors="replace")
    return "".join(
        character
        for character in decoded
        if character in ("\n", _ZERO_WIDTH_JOINER) or unicodedata.category(character) not in ("Cc", "Cf")
    ).strip()
