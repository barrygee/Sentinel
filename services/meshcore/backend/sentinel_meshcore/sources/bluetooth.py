"""Finding companion radios over Bluetooth, and saying why Bluetooth can't be used."""

from __future__ import annotations

import asyncio
import sys
from dataclasses import dataclass
from typing import Literal

from sentinel_meshcore.sources.bluetooth_permission import bluetooth_refusal

SCAN_S = 6.0
# Longest a whole scan may take, starting Bluetooth included.
SCAN_LIMIT_S = 15.0
# Every MeshCore radio's Bluetooth name starts with this, unless its firmware was built otherwise.
_NAME_PREFIX = "MeshCore"
# The serial-over-Bluetooth service companion firmware offers; other devices use it too.
_SERIAL_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e"

PinEntry = Literal["sentinel", "system"]


class BluetoothUnavailableError(Exception):
    """Bluetooth can't be used now; the message says what to do about it."""


@dataclass(frozen=True)
class NearbyRadio:
    """A companion radio that is switched on, in range and not connected to anything."""

    address: str
    name: str
    rssi: int


def pin_entry() -> PinEntry:
    """Where the PIN is typed: macOS asks for it in a window of its own and offers no other way."""
    return "system" if sys.platform == "darwin" else "sentinel"


async def require_bluetooth_permission() -> None:
    """Make sure the operating system lets us use Bluetooth, before touching it.

    Raises:
        BluetoothUnavailableError: when it doesn't, or not yet.
    """
    refusal = await bluetooth_refusal()
    if refusal is not None:
        raise BluetoothUnavailableError(refusal)


def describe_bluetooth_failure(failure: BaseException) -> str | None:
    """What the operator can do about a Bluetooth ``failure``, or None when it isn't one we know."""
    from bleak.exc import BleakBluetoothNotAvailableError, BleakBluetoothNotAvailableReason

    if isinstance(failure, BleakBluetoothNotAvailableError):
        match failure.reason:
            case BleakBluetoothNotAvailableReason.POWERED_OFF:
                return "Bluetooth is switched off on the computer Sentinel runs on"
            case BleakBluetoothNotAvailableReason.NO_BLUETOOTH:
                return "the computer Sentinel runs on has no Bluetooth"
            case _:
                return "Bluetooth isn't available on the computer Sentinel runs on"
    if sys.platform.startswith("linux") and isinstance(failure, FileNotFoundError | PermissionError):
        # No D-Bus socket, or one this account may not open.
        return "Sentinel can't reach this computer's Bluetooth service"
    return None


async def find_radios() -> list[NearbyRadio]:
    """Look for companion radios for a few seconds, and return them strongest first.

    Raises:
        BluetoothUnavailableError: when this computer's Bluetooth can't be used.
    """
    await require_bluetooth_permission()
    # Imported here: it loads the system's Bluetooth libraries, which most installs never use.
    from bleak import BleakScanner
    from bleak.exc import BleakError

    try:
        async with asyncio.timeout(SCAN_LIMIT_S):
            found = await BleakScanner.discover(timeout=SCAN_S, return_adv=True)
    except TimeoutError as exc:
        raise BluetoothUnavailableError("Bluetooth did not answer") from exc
    except (BleakError, OSError) as exc:
        raise BluetoothUnavailableError(describe_bluetooth_failure(exc) or "the Bluetooth scan failed") from exc
    radios = [
        NearbyRadio(device.address, advertised.local_name or device.name or "", advertised.rssi)
        for device, advertised in found.values()
        if (advertised.local_name or device.name or "").startswith(_NAME_PREFIX)
        or _SERIAL_SERVICE in advertised.service_uuids
    ]
    return sorted(radios, key=lambda radio: radio.rssi, reverse=True)
