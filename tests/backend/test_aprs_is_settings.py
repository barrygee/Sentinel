"""Tests for the APRS-IS settings contract (backend/platform/aprs_is_settings.py).

The server and callsign are written into the plain-text APRS-IS login line, so
the important cases are values that would add a second command to it (a line
break, a space) or point somewhere unexpected (a scheme, a path, user info).
Every validator either returns the canonical value or raises
InvalidAprsIsSetting naming the key — the settings router turns that into a 400.
"""

from __future__ import annotations

import pytest

from backend.platform.aprs_is_settings import (
    APRS_IS_VALIDATORS,
    InvalidAprsIsSetting,
    validated_aprs_callsign,
    validated_aprs_range_origin,
    validated_aprs_range_km,
    validated_aprs_is_server,
    validated_aprs_kiss_server,
    validated_refresh_interval,
)


class TestServer:
    @pytest.mark.parametrize("value", [None, "", "   "])
    def test_blank_means_the_default_rotation_stored_as_empty(self, value):
        assert validated_aprs_is_server(value) == ""

    @pytest.mark.parametrize(
        "value,expected",
        [
            ("rotate.aprs2.net:14580", "rotate.aprs2.net:14580"),
            ("  euro.aprs2.net:10152 ", "euro.aprs2.net:10152"),
            ("192.168.1.5:1", "192.168.1.5:1"),
            ("a:65535", "a:65535"),
        ],
    )
    def test_accepts_host_and_port(self, value, expected):
        assert validated_aprs_is_server(value) == expected

    @pytest.mark.parametrize(
        "value",
        [
            "rotate.aprs2.net",
            "rotate.aprs2.net:0",
            "rotate.aprs2.net:65536",
            "tcp://rotate.aprs2.net:14580",
            "rotate.aprs2.net:14580/x",
            "rotate.aprs2.net:14580\r\nuser X pass 1",
            "user@rotate.aprs2.net:14580",
            "rotate aprs2.net:14580",
            "-bad:14580",
        ],
    )
    def test_refuses_anything_else(self, value):
        with pytest.raises(InvalidAprsIsSetting, match="aprsIsServer"):
            validated_aprs_is_server(value)

    def test_refuses_a_value_that_is_not_text(self):
        with pytest.raises(InvalidAprsIsSetting, match="aprsIsServer must be text"):
            validated_aprs_is_server(14580)


class TestKissServer:
    @pytest.mark.parametrize("value", [None, "", "   "])
    def test_blank_means_no_tnc(self, value):
        assert validated_aprs_kiss_server(value) == ""

    @pytest.mark.parametrize(
        "value,expected",
        [
            ("192.168.1.20:8001", "192.168.1.20:8001"),
            (" tnc.local:1 ", "tnc.local:1"),
            ("pi:65535", "pi:65535"),
        ],
    )
    def test_accepts_host_and_port(self, value, expected):
        assert validated_aprs_kiss_server(value) == expected

    @pytest.mark.parametrize(
        "value",
        [
            "192.168.1.20",
            "tnc:",
            "tnc:0",
            "tnc:65536",
            "tcp://tnc:8001",
            "my tnc:8001",
            "tnc:8001\nx",
        ],
    )
    def test_refuses_anything_else(self, value):
        with pytest.raises(
            InvalidAprsIsSetting, match="aprsKissServer must be host:port"
        ):
            validated_aprs_kiss_server(value)

    def test_refuses_a_value_that_is_not_text(self):
        with pytest.raises(InvalidAprsIsSetting, match="must be text"):
            validated_aprs_kiss_server(8001)


class TestCallsign:
    @pytest.mark.parametrize("value", [None, "", "  "])
    def test_blank_means_a_generated_login(self, value):
        assert validated_aprs_callsign(value) == ""

    @pytest.mark.parametrize(
        "value,expected",
        [
            ("m0abc", "M0ABC"),
            (" M0ABC-9 ", "M0ABC-9"),
            ("2E0XYZ-15", "2E0XYZ-15"),
            ("G4ABC-WX", "G4ABC-WX"),
        ],
    )
    def test_accepts_a_callsign_upper_cased(self, value, expected):
        assert validated_aprs_callsign(value) == expected

    @pytest.mark.parametrize(
        "value",
        [
            "AB",
            "ABCDEFG",
            "M0ABC-",
            "M0ABC-ABC",
            "M0 ABC",
            "M0ABC\nfilter",
            "2E0XYZ-100",
            "M0/ABC",
        ],
    )
    def test_refuses_anything_else(self, value):
        with pytest.raises(InvalidAprsIsSetting, match="aprsCallsign"):
            validated_aprs_callsign(value)

    def test_refuses_a_value_that_is_not_text(self):
        with pytest.raises(InvalidAprsIsSetting, match="aprsCallsign must be text"):
            validated_aprs_callsign(1234)


@pytest.mark.parametrize(
    "validator,key,low,high",
    [
        (validated_aprs_range_km, "aprsRangeKm", 1, 500),
        (validated_refresh_interval, "refreshIntervalSec", 5, 60),
    ],
)
class TestBoundedNumbers:
    def test_accepts_both_bounds_and_rounds_to_a_whole_number(
        self, validator, key, low, high
    ):
        assert validator(low) == low
        assert validator(high) == high
        assert validator(f"{low + 0.4}") == low
        assert validator(high - 0.4) == high

    def test_refuses_values_just_outside_the_bounds(self, validator, key, low, high):
        for value in (low - 0.01, high + 0.01):
            with pytest.raises(
                InvalidAprsIsSetting, match=f"{key} must be between {low} and {high}"
            ):
                validator(value)

    @pytest.mark.parametrize("value", [None, True, "far", [], {}])
    def test_refuses_values_that_are_not_numbers(
        self, validator, key, low, high, value
    ):
        with pytest.raises(InvalidAprsIsSetting, match=key):
            validator(value)


class TestCentre:
    def test_unset_means_this_machine(self):
        assert validated_aprs_range_origin(None) == {
            "kind": "user",
            "sdrManagerHostId": None,
        }

    def test_this_machine_drops_any_stray_host_id(self):
        assert validated_aprs_range_origin({"kind": "user", "sdrManagerHostId": 4}) == {
            "kind": "user",
            "sdrManagerHostId": None,
        }

    def test_the_aprs_receiver_is_kept_as_a_role_without_a_host(self):
        assert validated_aprs_range_origin(
            {"kind": "aprs-receiver", "sdrManagerHostId": 7}
        ) == {
            "kind": "aprs-receiver",
            "sdrManagerHostId": None,
        }

    def test_an_sdr_host_is_kept_by_id(self):
        assert validated_aprs_range_origin(
            {"kind": "sdr-manager", "sdrManagerHostId": 7}
        ) == {
            "kind": "sdr-manager",
            "sdrManagerHostId": 7,
        }

    @pytest.mark.parametrize(
        "value,reason",
        [
            ("user", "must be an object"),
            ({"kind": "moon"}, "kind must be"),
            ({}, "kind must be"),
            ({"kind": "sdr-manager"}, "must name an SDR host"),
            ({"kind": "sdr-manager", "sdrManagerHostId": "7"}, "must name an SDR host"),
            (
                {"kind": "sdr-manager", "sdrManagerHostId": True},
                "must name an SDR host",
            ),
            ({"kind": "sdr-manager", "sdrManagerHostId": 0}, "must name an SDR host"),
        ],
    )
    def test_refuses_anything_else(self, value, reason):
        with pytest.raises(InvalidAprsIsSetting, match=reason):
            validated_aprs_range_origin(value)


def test_every_validated_key_is_registered_for_the_router_and_upload():
    assert set(APRS_IS_VALIDATORS) == {
        "aprsIsServer",
        "aprsCallsign",
        "aprsKissServer",
        "aprsRangeKm",
        "refreshIntervalSec",
        "aprsRangeOrigin",
    }
