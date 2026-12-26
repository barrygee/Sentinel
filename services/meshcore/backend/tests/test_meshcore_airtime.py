"""Time on air and the hourly allowance (``sentinel_meshcore.sending.airtime``)."""

from __future__ import annotations

import pytest

from sentinel_meshcore.sending.airtime import RadioSettings, hourly_allowance_s, message_airtime_s


def radio(frequency_mhz: float = 869.525, bandwidth_khz: float = 250, spreading_factor: int = 11, coding_rate: int = 5):
    return RadioSettings(frequency_mhz, bandwidth_khz, spreading_factor, coding_rate)


class TestMessageAirtime:
    # Worked out by hand from Semtech's formula (AN1200.13): symbol time, 44.25 symbols of preamble,
    # sync and header, then the payload's symbols for 24 bytes of overhead and whole cipher blocks.
    @pytest.mark.parametrize(
        ("text_bytes", "settings", "seconds"),
        [
            # 1 block, 40 bytes: 320 bits, ceil(320/44) = 8 groups of 5, at 8.192 ms a symbol.
            (1, radio(), (44.25 + 40) * 0.008192),
            # 11 bytes still fill one block; 12 need another: 448/44 rounds up to 11 groups.
            (11, radio(), (44.25 + 40) * 0.008192),
            (12, radio(), (44.25 + 55) * 0.008192),
            # The UK's narrow setting, 10 blocks: 184 bytes, 1484/32 rounds up to 47 groups of 8.
            (150, radio(869.618, 62.5, 8, 8), (44.25 + 376) * 0.004096),
            # Symbols over 16 ms use the low data rate setting: 316/40 rounds up to 8 groups.
            (1, radio(bandwidth_khz=125, spreading_factor=12), (44.25 + 40) * 0.032768),
        ],
    )
    def test_follows_the_lora_formula(self, text_bytes, settings, seconds):
        assert message_airtime_s(text_bytes, settings) == pytest.approx(seconds)

    @pytest.mark.parametrize("unknown", [{"bandwidth_khz": 0}, {"spreading_factor": 0}])
    def test_a_radio_that_does_not_say_is_taken_to_be_slow(self, unknown):
        assert message_airtime_s(20, radio(**unknown)) == message_airtime_s(20, radio(869.525, 62.5, 12, 8))


class TestHourlyAllowance:
    @pytest.mark.parametrize(
        ("frequency_mhz", "seconds"),
        [
            (433.5, 180),
            (868.3, 18),
            (868.95, 1.8),
            (869.4, 180),
            (869.618, 180),
            (869.65, 180),
            (869.66, 18),
            (915.0, 18),
        ],
    )
    def test_is_half_of_what_the_band_allows(self, frequency_mhz, seconds):
        assert hourly_allowance_s(radio(frequency_mhz)) == pytest.approx(seconds)
