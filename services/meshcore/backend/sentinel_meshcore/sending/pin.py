"""The PIN that stands between anyone on the network and the operator's transmitter.

Without one set, nothing can be sent. The PIN is given once per browser, which
then holds a token that lets it send. The token is made from the PIN's hash, so
changing or removing the PIN ends every one of them.

Only a slow salted hash of the PIN is kept, and wrong guesses stop anyone from
trying for a while: a short PIN is only as strong as the number of tries it
allows. Browsers already let in are not affected by that.
"""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import math
import secrets
import time

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from sentinel_meshcore.sending.outgoing import SendingLimitedError, SendingRefusedError, WrongPinError
from sentinel_meshcore.store.tables import MeshSendingPin

MAX_WRONG_PINS = 5
LOCKOUT_S = 5 * 60
_ROW_ID = 1
_SENDING_IS_OFF = "Sending is off. Set a sending PIN in Settings first."


def _hash_pin(pin: str, salt: bytes) -> bytes:
    return hashlib.scrypt(pin.encode(), salt=salt, n=2**14, r=8, p=1)


def _signature(saved: MeshSendingPin, browser_id: str) -> str:
    return hmac.new(bytes.fromhex(saved.pin_hash), browser_id.encode(), hashlib.sha256).hexdigest()


def _new_token(saved: MeshSendingPin) -> str:
    browser_id = secrets.token_hex(16)
    return f"{browser_id}.{_signature(saved, browser_id)}"


def _is_token_of(saved: MeshSendingPin, token: str) -> bool:
    browser_id, _, signature = token.partition(".")
    # As bytes: a cookie can hold characters that comparing text would trip over.
    return hmac.compare_digest(signature.encode(), _signature(saved, browser_id).encode())


class SendingPin:
    """The saved PIN. Read from the database each time, so clearing it there works at once."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)
        self._wrong_pins = 0
        self._locked_until = 0.0  # time.monotonic()
        # One check at a time, so guesses sent together are still counted one by one.
        self._checking = asyncio.Lock()

    async def is_set(self) -> bool:
        """Whether there is a PIN, and so whether messages can be sent."""
        return await self._saved() is not None

    async def check(self, pin: str) -> str:
        """Return a new token for the browser that gave the right ``pin``.

        Raises:
            SendingRefusedError: when no PIN is set.
            SendingLimitedError: after :data:`MAX_WRONG_PINS` wrong ones, for :data:`LOCKOUT_S`.
            WrongPinError: when it is wrong.
        """
        async with self._checking:
            saved = await self._saved()
            if saved is None:
                raise SendingRefusedError(_SENDING_IS_OFF)
            await self._compare(pin, saved)
            return _new_token(saved)

    async def accepts(self, token: str) -> bool:
        """Whether ``token`` came from the PIN now set."""
        saved = await self._saved()
        return saved is not None and _is_token_of(saved, token)

    async def require(self, token: str) -> None:
        """Return when ``token`` lets its browser send.

        Raises:
            SendingRefusedError: when no PIN is set.
            WrongPinError: when the token isn't from the PIN now set.
        """
        saved = await self._saved()
        if saved is None:
            raise SendingRefusedError(_SENDING_IS_OFF)
        if not _is_token_of(saved, token):
            raise WrongPinError("Enter the sending PIN first.")

    async def change(self, current_pin: str, new_pin: str) -> str:
        """Set, change or (with "") remove the PIN. ``current_pin`` is needed once there is one.

        Returns:
            A token for the browser that set the new PIN, or "" when it was removed.

        Raises:
            SendingLimitedError, WrongPinError: as for :meth:`check`.
        """
        async with self._checking:
            saved = await self._saved()
            if saved is not None:
                await self._compare(current_pin, saved)
            replacement = None
            if new_pin:
                salt = secrets.token_bytes(16)
                pin_hash = await asyncio.to_thread(_hash_pin, new_pin, salt)
                replacement = MeshSendingPin(id=_ROW_ID, salt=salt.hex(), pin_hash=pin_hash.hex())
            async with self._sessions.begin() as session:
                await session.execute(delete(MeshSendingPin))
                if replacement is not None:
                    session.add(replacement)
            return _new_token(replacement) if replacement is not None else ""

    async def _saved(self) -> MeshSendingPin | None:
        async with self._sessions() as session:
            return await session.get(MeshSendingPin, _ROW_ID)

    async def _compare(self, pin: str, saved: MeshSendingPin) -> None:
        wait_s = math.ceil(self._locked_until - time.monotonic())
        if wait_s > 0:
            minutes = math.ceil(wait_s / 60)
            raise SendingLimitedError(
                f"Too many wrong PINs. Try again in {minutes} minute{'' if minutes == 1 else 's'}.", wait_s
            )
        pin_hash = await asyncio.to_thread(_hash_pin, pin, bytes.fromhex(saved.salt))
        if hmac.compare_digest(pin_hash, bytes.fromhex(saved.pin_hash)):
            self._wrong_pins = 0
            return
        self._wrong_pins += 1
        if self._wrong_pins >= MAX_WRONG_PINS:
            self._wrong_pins = 0
            self._locked_until = time.monotonic() + LOCKOUT_S
        raise WrongPinError("Wrong PIN.")
