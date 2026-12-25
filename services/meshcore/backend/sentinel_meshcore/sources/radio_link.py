"""Opens a connection to a companion radio with the ``meshcore`` library."""

from __future__ import annotations

import asyncio
import logging
from typing import TYPE_CHECKING

from sentinel_meshcore.config import CompanionConfig
from sentinel_meshcore.sources.bluetooth import pin_entry, require_bluetooth_permission

if TYPE_CHECKING:
    from meshcore import MeshCore

# At its lower levels the library logs everything the radio sends, its PIN and channel keys included.
logging.getLogger("meshcore").setLevel(logging.WARNING)

# Longest an attempt may take. Bluetooth's allows for typing the PIN into macOS's window,
# and for pairing on Linux, where the radio may need asking twice.
CONNECT_LIMIT_S = 30.0
BLUETOOTH_CONNECT_LIMIT_S = 150.0
_BLUETOOTH_SETUP_LIMIT_S = 90.0
# Longest wait for the radio to answer a command.
ANSWER_LIMIT_S = 10.0


class RadioUnavailableError(Exception):
    """The radio couldn't be used; the message says why."""


async def open_radio(config: CompanionConfig, pin: str) -> MeshCore:
    """Connect to the radio and introduce ourselves, which also fills in its ``self_info``.

    Raises:
        BluetoothUnavailableError: when this computer's Bluetooth can't be used.
        RadioUnavailableError: when it isn't there, or isn't a companion radio.
        TimeoutError: when connecting takes too long.
    """
    if config.transport == "ble":
        await require_bluetooth_permission()
    # Imported here: it loads the system's Bluetooth libraries, which most installs never use.
    from meshcore import BLEConnection, MeshCore, SerialConnection, TCPConnection

    limit_s = CONNECT_LIMIT_S
    match config.transport:
        case "ble":
            limit_s = BLUETOOTH_CONNECT_LIMIT_S
            connection = BLEConnection(
                address=config.ble_address, pin=pin or None if pin_entry() == "sentinel" else None
            )
            connection.SETUP_TIMEOUT = _BLUETOOTH_SETUP_LIMIT_S
        case "serial":
            connection = SerialConnection(config.serial_device, 115200)
        case _:
            connection = TCPConnection((config.tcp_host or "").strip("[]"), config.tcp_port)
    radio = MeshCore(connection, default_timeout=ANSWER_LIMIT_S)
    try:
        async with asyncio.timeout(limit_s):
            answer = await radio.connect()
    except ConnectionError as exc:
        # The library's own, for a radio its scan didn't find or that let go again.
        if config.transport == "ble" and type(exc) is ConnectionError:
            raise RadioUnavailableError(
                "the radio was not found or refused the connection. "
                "Check that it is on, near this computer and not connected to a phone"
            ) from exc
        raise
    if answer is None:
        await radio.disconnect()
        raise RadioUnavailableError("the radio did not answer as a MeshCore companion radio")
    return radio
