"""Opening a companion radio (``sentinel_meshcore.sources.radio_link``).

What matters: each connection goes to the radio configured; a PIN is only handed
over where the system lets us; permission is asked before Bluetooth is touched;
and whatever isn't a companion radio is refused with a reason.
"""

from __future__ import annotations

import logging

import meshcore
import pytest
from meshcore_companion_radio import OWN_KEY, PretendRadio

from sentinel_meshcore.config import CompanionConfig
from sentinel_meshcore.sources import bluetooth, radio_link
from sentinel_meshcore.sources.bluetooth import BluetoothUnavailableError
from sentinel_meshcore.sources.radio_link import RadioUnavailableError, open_radio


def config(**fields) -> CompanionConfig:
    return CompanionConfig.model_validate(fields)


BLUETOOTH = config(transport="ble", bleAddress="aa:bb:cc:dd:ee:ff")


class FakeLibrary:
    """Stands in for the library's connections: records how each was made, and answers as told."""

    def __init__(self, monkeypatch, answer="connected") -> None:
        self.answer = answer
        self.connections = []
        self.disconnected = False
        for name in ("BLEConnection", "SerialConnection", "TCPConnection"):
            monkeypatch.setattr(meshcore, name, self._maker(name))
        monkeypatch.setattr(meshcore, "MeshCore", lambda _connection, default_timeout: self)

        async def allowed() -> None:
            self.connections.append("asked permission")

        monkeypatch.setattr(radio_link, "require_bluetooth_permission", allowed)

    def _maker(self, name):
        class Connection:
            def __init__(connection, *args, **kwargs):  # noqa: N805 - `self` is the library
                self.connections.append((name, args, kwargs))

        return Connection

    async def connect(self):
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer

    async def disconnect(self):
        self.disconnected = True


async def test_connects_over_the_network_with_the_real_library():
    radio = PretendRadio()
    opened = await open_radio(config(transport="tcp", tcpHost="127.0.0.1", tcpPort=await radio.start()), "")
    assert opened.self_info["public_key"] == OWN_KEY
    await opened.disconnect()
    await radio.stop()


@pytest.mark.parametrize(
    ("companion", "made"),
    [
        (config(transport="serial", serialDevice="/dev/ttyUSB0"), ("SerialConnection", ("/dev/ttyUSB0", 115200), {})),
        (config(transport="tcp", tcpHost="[fd00::1]"), ("TCPConnection", ("fd00::1", 5000), {})),
    ],
)
async def test_other_connections_ask_for_no_bluetooth(monkeypatch, companion, made):
    library = FakeLibrary(monkeypatch)
    assert await open_radio(companion, "") is library
    assert library.connections == [made]


@pytest.mark.parametrize(
    ("platform", "pin", "handed_over"), [("linux", "123456", "123456"), ("linux", "", None), ("darwin", "123456", None)]
)
async def test_bluetooth_asks_permission_first_and_gives_the_pin_only_where_it_can(
    monkeypatch, platform, pin, handed_over
):
    monkeypatch.setattr(bluetooth.sys, "platform", platform)
    library = FakeLibrary(monkeypatch)
    await open_radio(BLUETOOTH, pin)
    assert library.connections == [
        "asked permission",
        ("BLEConnection", (), {"address": "AA:BB:CC:DD:EE:FF", "pin": handed_over}),
    ]


async def test_without_permission_bluetooth_is_not_touched(monkeypatch):
    library = FakeLibrary(monkeypatch)

    async def refused() -> None:
        raise BluetoothUnavailableError("not allowed")

    monkeypatch.setattr(radio_link, "require_bluetooth_permission", refused)
    with pytest.raises(BluetoothUnavailableError, match="not allowed"):
        await open_radio(BLUETOOTH, "")
    assert library.connections == []


async def test_a_bluetooth_radio_that_is_not_there_is_explained(monkeypatch):
    FakeLibrary(monkeypatch, answer=ConnectionError("Failed to connect to device"))
    with pytest.raises(RadioUnavailableError, match="not connected to a phone"):
        await open_radio(BLUETOOTH, "")


@pytest.mark.parametrize(
    ("companion", "failure"),
    [
        (BLUETOOTH, ConnectionResetError(54, "reset")),
        (config(transport="tcp", tcpHost="10.0.0.5"), ConnectionError("closed")),
    ],
)
async def test_other_connection_failures_pass_through(monkeypatch, companion, failure):
    FakeLibrary(monkeypatch, answer=failure)
    with pytest.raises(ConnectionError) as raised:
        await open_radio(companion, "")
    assert raised.value is failure


async def test_something_that_is_not_a_companion_radio_is_refused_and_let_go(monkeypatch):
    library = FakeLibrary(monkeypatch, answer=None)
    with pytest.raises(RadioUnavailableError, match="did not answer as a MeshCore companion"):
        await open_radio(config(transport="serial", serialDevice="/dev/ttyUSB0"), "")
    assert library.disconnected


async def test_a_connection_that_takes_too_long_is_given_up(monkeypatch):
    monkeypatch.setattr(radio_link, "CONNECT_LIMIT_S", 0.05)
    monkeypatch.setattr(radio_link, "ANSWER_LIMIT_S", 5)
    radio = PretendRadio()
    radio.silent = True
    with pytest.raises(TimeoutError):
        await open_radio(config(transport="tcp", tcpHost="127.0.0.1", tcpPort=await radio.start()), "")
    await radio.stop()


def test_the_library_may_not_log_pins_and_channel_keys():
    assert not logging.getLogger("meshcore").isEnabledFor(logging.INFO)
