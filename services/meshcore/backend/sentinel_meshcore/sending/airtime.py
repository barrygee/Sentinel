"""How long a message keeps the radio transmitting, and how much of that an hour allows.

Licence-exempt radio in the UK and Europe is limited by duty cycle: the share of
time a device may transmit. The limits here are from Ofcom's IR 2030 (EN 300 220).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

HOUR_S = 3600
# The radio also transmits on its own account (adverts, acknowledgements), so messages
# may use only half of what the band allows it.
_SHARE_FOR_MESSAGES = 0.5
# (from MHz, to MHz, share of the time a device may transmit)
_DUTY_LIMITS = (
    (433.05, 434.79, 0.10),
    (868.0, 868.6, 0.01),
    (868.7, 869.2, 0.001),
    (869.4, 869.65, 0.10),
)
# For a frequency not listed: the strictest limit common to most of the bands.
_DEFAULT_DUTY_LIMIT = 0.01

_CIPHER_BLOCK_BYTES = 16
# The message's timestamp and type, encrypted with its text.
_TEXT_HEADER_BYTES = 5
# Packet header, hashes and MAC, with room for transport codes and a path of several hops.
_PACKET_OVERHEAD_BYTES = 24
# The longest preamble the firmware uses.
_PREAMBLE_SYMBOLS = 32


@dataclass(frozen=True)
class RadioSettings:
    """How the radio is set to transmit."""

    frequency_mhz: float
    bandwidth_khz: float
    spreading_factor: int
    coding_rate: int  # 5 to 8, for 4/5 to 4/8


def message_airtime_s(text_bytes: int, radio: RadioSettings) -> float:
    """Seconds on air for a message of ``text_bytes``, the sender's name included. Errs on the long side."""
    if radio.bandwidth_khz <= 0 or radio.spreading_factor <= 0:
        # A radio that doesn't say how it is set: about the slowest settings in use.
        radio = RadioSettings(radio.frequency_mhz, 62.5, 12, 8)
    encrypted_blocks = math.ceil((_TEXT_HEADER_BYTES + text_bytes) / _CIPHER_BLOCK_BYTES)
    packet_bytes = _PACKET_OVERHEAD_BYTES + encrypted_blocks * _CIPHER_BLOCK_BYTES
    symbol_s = 2**radio.spreading_factor / (radio.bandwidth_khz * 1000)
    # Semtech's LoRa airtime formula. Long symbols use the low data rate setting.
    low_data_rate = 2 if symbol_s > 0.016 else 0
    payload_bits = 8 * packet_bytes - 4 * radio.spreading_factor + 28 + 16
    payload_blocks = max(0, math.ceil(payload_bits / (4 * (radio.spreading_factor - low_data_rate))))
    return (_PREAMBLE_SYMBOLS + 4.25 + 8 + payload_blocks * radio.coding_rate) * symbol_s


def hourly_allowance_s(radio: RadioSettings) -> float:
    """Seconds of any hour that messages may use on this radio's frequency."""
    limit = next(
        (share for lowest, highest, share in _DUTY_LIMITS if lowest <= radio.frequency_mhz <= highest),
        _DEFAULT_DUTY_LIMIT,
    )
    return HOUR_S * limit * _SHARE_FOR_MESSAGES
