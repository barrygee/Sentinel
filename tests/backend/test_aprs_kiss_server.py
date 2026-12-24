"""Tests for Comms's KISS TNC address contract (backend/platform/aprs_kiss_server.py).

Comms dials this address, so the important cases are values that would point
somewhere unexpected (a scheme, a path, a second line). The validator returns
the canonical value or raises InvalidAprsKissServer naming the key — the settings
router turns that into a 400.
"""

from __future__ import annotations

import pytest

from backend.platform.aprs_kiss_server import (
    InvalidAprsKissServer,
    validated_aprs_kiss_server,
)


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
            InvalidAprsKissServer, match="aprsKissServer must be host:port"
        ):
            validated_aprs_kiss_server(value)

    def test_refuses_a_value_that_is_not_text(self):
        with pytest.raises(InvalidAprsKissServer, match="must be text"):
            validated_aprs_kiss_server(8001)
