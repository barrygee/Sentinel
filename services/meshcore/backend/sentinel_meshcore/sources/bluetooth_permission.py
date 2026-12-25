"""macOS's permission to use Bluetooth: whether Sentinel has it, and asking for it.

macOS asks the person at the computer the first time a program uses Bluetooth.
When the program was started from an app that doesn't declare a use for Bluetooth,
such as some terminals, macOS kills the program instead of asking. So the question
is put by a short-lived child process (``python -m`` this module), which macOS
judges the same way: if that is killed, Sentinel lives on to say why.
"""

from __future__ import annotations

import asyncio
import sys

# How long the child keeps the question open, and how soon macOS kills one it won't ask for.
_QUESTION_OPEN_S = 120.0
_KILLED_WITHIN_S = 2.0

PERMISSION_NEEDED = (
    "macOS is asking, on the computer Sentinel runs on, whether Python may use Bluetooth. Choose Allow there"
)
PERMISSION_REFUSED = (
    "macOS doesn't let Sentinel use Bluetooth. "
    "Allow Python in System Settings › Privacy & Security › Bluetooth, then restart Sentinel"
)
CANNOT_ASK = (
    "macOS won't let Sentinel use Bluetooth when it is started from this terminal or app. "
    "Run it as the installed service instead"
)

_asking: asyncio.subprocess.Process | None = None


def _refusal() -> str | None:
    """Why macOS wouldn't let us use Bluetooth now, or None when it would. Doesn't open the question."""
    import CoreBluetooth

    match CoreBluetooth.CBManager.authorization():
        case CoreBluetooth.CBManagerAuthorizationNotDetermined:
            return PERMISSION_NEEDED
        case CoreBluetooth.CBManagerAuthorizationDenied | CoreBluetooth.CBManagerAuthorizationRestricted:
            return PERMISSION_REFUSED
        case _:
            return None


async def bluetooth_refusal() -> str | None:
    """Why Bluetooth can't be used, asking for permission when nobody has yet; None when it can."""
    global _asking
    if sys.platform != "darwin":
        return None
    refusal = _refusal()
    if refusal != PERMISSION_NEEDED:
        return refusal
    if _asking is None or _asking.returncode is not None:
        _asking = await asyncio.create_subprocess_exec(sys.executable, "-m", __name__)
    try:
        exit_code = await asyncio.wait_for(asyncio.shield(_asking.wait()), _KILLED_WITHIN_S)
    except TimeoutError:
        return PERMISSION_NEEDED
    if exit_code < 0:
        return CANNOT_ASK
    return _refusal() if exit_code == 0 else "Sentinel could not ask macOS for permission to use Bluetooth"


def _ask() -> None:
    """Open macOS's question, and wait until it is answered."""
    import time

    import CoreBluetooth
    from Foundation import NSDate, NSRunLoop

    # Making one is what asks. It must stay referenced while the question is open.
    manager = CoreBluetooth.CBCentralManager.alloc().initWithDelegate_queue_(None, None)
    give_up_at = time.monotonic() + _QUESTION_OPEN_S
    while manager and _refusal() == PERMISSION_NEEDED and time.monotonic() < give_up_at:
        NSRunLoop.currentRunLoop().runUntilDate_(NSDate.dateWithTimeIntervalSinceNow_(0.25))


if __name__ == "__main__":  # pragma: no cover - only in the child process
    _ask()
