"""Tests for Comms's MeshCore companion radio contract (backend/platform/mesh_companion.py).

Any page on the network can read the setting, and Sentinel opens what it names,
so the important cases are a PIN that would end up in the settings and a device
or host that would point somewhere unexpected.
"""

from __future__ import annotations

import pytest
from sentinel_meshcore.config import MeshcoreConfig

from backend.platform.mesh_companion import (
    InvalidMeshCompanion,
    validated_mesh_companion,
)

BLUETOOTH = {"transport": "ble", "bleAddress": "AA:BB:CC:DD:EE:FF"}
SERIAL = {"transport": "serial", "serialDevice": "/dev/ttyUSB0"}
NETWORK = {"transport": "tcp", "tcpHost": "192.168.1.30"}


class TestAccepted:
    def test_nothing_means_no_radio(self):
        assert validated_mesh_companion(None) is None

    def test_every_field_is_filled_in_and_text_tidied(self):
        assert validated_mesh_companion(
            {
                "transport": "ble",
                "bleAddress": " aa:bb:cc:dd:ee:ff ",
                "bleName": " Shed ",
            }
        ) == {
            "transport": "ble",
            "bleAddress": "AA:BB:CC:DD:EE:FF",
            "bleName": "Shed",
            "serialDevice": None,
            "tcpHost": None,
            "tcpPort": 5000,
            "readMessages": True,
            "enabled": True,
        }

    @pytest.mark.parametrize(
        "radio",
        [
            BLUETOOTH,
            {**BLUETOOTH, "bleAddress": "12345678-ABCD-ABCD-ABCD-1234567890AB"},
            SERIAL,
            {**SERIAL, "serialDevice": "/dev/serial/by-id/usb-Heltec_T096:1"},
            NETWORK,
            {**NETWORK, "tcpPort": 65535},
        ],
    )
    def test_what_core_accepts_the_mesh_package_accepts_too(self, radio):
        # Two copies of the contract (core can't import the package): they must agree.
        companion = validated_mesh_companion(radio)
        assert MeshcoreConfig.model_validate({"companion": companion}).has_source


class TestRefused:
    @pytest.mark.parametrize(
        ("radio", "where"),
        [
            ({"transport": "ble"}, "needs its address"),
            ({"transport": "serial"}, "needs its serial device"),
            ({"transport": "tcp"}, "needs its host"),
            ({**BLUETOOTH, "bleAddress": "Shed"}, "bleAddress"),
            ({**BLUETOOTH, "bleName": "x" * 65}, "bleName"),
            (
                {**SERIAL, "serialDevice": "/etc/passwd"},
                "serialDevice: must be a device",
            ),
            (
                {**SERIAL, "serialDevice": "/dev/../etc/passwd"},
                "serialDevice: must be a device",
            ),
            (
                {**SERIAL, "serialDevice": "/dev/tty USB0"},
                "serialDevice: must be a device",
            ),
            (
                {**NETWORK, "tcpHost": "http://radio.local"},
                "tcpHost: must be a host name",
            ),
            ({**NETWORK, "tcpPort": 0}, "tcpPort"),
            ({**NETWORK, "tcpPort": 65536}, "tcpPort"),
            ({**NETWORK, "tcpPort": "5000"}, "tcpPort"),
            ({**NETWORK, "enabled": "yes"}, "enabled"),
            ({**NETWORK, "readMessages": 1}, "readMessages"),
            ({"transport": "usb"}, "transport"),
            ({**NETWORK, "colour": "red"}, "colour"),
            ("ble", "^meshCompanion: Input should be"),
        ],
    )
    def test_a_bad_field_is_named(self, radio, where):
        with pytest.raises(InvalidMeshCompanion, match=where):
            validated_mesh_companion(radio)

    def test_a_pin_is_refused_without_being_repeated(self):
        with pytest.raises(
            InvalidMeshCompanion, match="not kept in the settings"
        ) as error:
            validated_mesh_companion({**BLUETOOTH, "pin": "123456"})
        assert "123456" not in str(error.value)
        assert error.value.__cause__ is None
