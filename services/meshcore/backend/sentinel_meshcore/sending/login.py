"""The username and password that stand between anyone on the network and the operator's transmitter.

Without them set, nothing can be sent. A browser signs in once, and then holds a
token that lets it send. The token is made from the password's hash, so changing
or removing the login ends every one of them.

Only a slow salted hash of the password is kept, and wrong guesses stop anyone
from trying for a while. Browsers already signed in are not affected by that.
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

from sentinel_meshcore.sending.outgoing import SendingLimitedError, SendingRefusedError, WrongLoginError
from sentinel_meshcore.store.tables import MeshSendingLogin

MAX_WRONG_LOGINS = 5
LOCKOUT_S = 5 * 60
_ROW_ID = 1
_SENDING_IS_OFF = "Transmit is off. Set a username and password in Settings first."


def _hash_password(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)


def _is_same_username(first: str, second: str) -> bool:
    """Phones capitalise the first letter typed, so case doesn't count."""
    return hmac.compare_digest(first.strip().casefold().encode(), second.strip().casefold().encode())


def _signature(saved: MeshSendingLogin, browser_id: str) -> str:
    return hmac.new(bytes.fromhex(saved.password_hash), browser_id.encode(), hashlib.sha256).hexdigest()


def _new_token(saved: MeshSendingLogin) -> str:
    browser_id = secrets.token_hex(16)
    return f"{browser_id}.{_signature(saved, browser_id)}"


def _is_token_of(saved: MeshSendingLogin, token: str) -> bool:
    browser_id, _, signature = token.partition(".")
    # As bytes: a cookie can hold characters that comparing text would trip over.
    return hmac.compare_digest(signature.encode(), _signature(saved, browser_id).encode())


class SendingLogin:
    """The saved login. Read from the database each time, so clearing it there works at once."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)
        self._wrong_logins = 0
        self._locked_until = 0.0  # time.monotonic()
        # One check at a time, so guesses sent together are still counted one by one.
        self._checking = asyncio.Lock()

    async def is_set(self) -> bool:
        """Whether there is a login, and so whether messages can be sent."""
        return await self._saved() is not None

    async def sign_in(self, username: str, password: str) -> str:
        """Return a new token for the browser that gave the right username and password.

        Raises:
            SendingRefusedError: when no login is set.
            SendingLimitedError: after :data:`MAX_WRONG_LOGINS` wrong ones, for :data:`LOCKOUT_S`.
            WrongLoginError: when either is wrong. It doesn't say which.
        """
        async with self._checking:
            saved = await self._saved()
            if saved is None:
                raise SendingRefusedError(_SENDING_IS_OFF)
            self._refuse_while_locked()
            is_right = await self._is_password(password, saved)
            self._count(is_right and _is_same_username(username, saved.username), "Wrong username or password.")
            return _new_token(saved)

    async def accepts(self, token: str) -> bool:
        """Whether ``token`` came from the login now set."""
        saved = await self._saved()
        return saved is not None and _is_token_of(saved, token)

    async def require(self, token: str) -> None:
        """Return when ``token`` lets its browser send.

        Raises:
            SendingRefusedError: when no login is set.
            WrongLoginError: when the token isn't from the login now set.
        """
        saved = await self._saved()
        if saved is None:
            raise SendingRefusedError(_SENDING_IS_OFF)
        if not _is_token_of(saved, token):
            raise WrongLoginError("Sign in to transmit.")

    async def change(self, current_password: str, username: str, new_password: str) -> str:
        """Set or change the login, or remove it with "" as ``new_password``.

        ``current_password`` is needed once there is a login.

        Returns:
            A token for the browser that set the new login, or "" when it was removed.

        Raises:
            SendingLimitedError, WrongLoginError: as for :meth:`sign_in`.
        """
        async with self._checking:
            saved = await self._saved()
            if saved is not None:
                self._refuse_while_locked()
                self._count(await self._is_password(current_password, saved), "Wrong password.")
            replacement = None
            if new_password:
                salt = secrets.token_bytes(16)
                password_hash = await asyncio.to_thread(_hash_password, new_password, salt)
                replacement = MeshSendingLogin(
                    id=_ROW_ID, username=username.strip(), salt=salt.hex(), password_hash=password_hash.hex()
                )
            async with self._sessions.begin() as session:
                await session.execute(delete(MeshSendingLogin))
                if replacement is not None:
                    session.add(replacement)
            return _new_token(replacement) if replacement is not None else ""

    async def _saved(self) -> MeshSendingLogin | None:
        async with self._sessions() as session:
            return await session.get(MeshSendingLogin, _ROW_ID)

    @staticmethod
    async def _is_password(password: str, saved: MeshSendingLogin) -> bool:
        password_hash = await asyncio.to_thread(_hash_password, password, bytes.fromhex(saved.salt))
        return hmac.compare_digest(password_hash, bytes.fromhex(saved.password_hash))

    def _refuse_while_locked(self) -> None:
        wait_s = math.ceil(self._locked_until - time.monotonic())
        if wait_s > 0:
            minutes = math.ceil(wait_s / 60)
            raise SendingLimitedError(
                f"Too many wrong tries. Try again in {minutes} minute{'' if minutes == 1 else 's'}.", wait_s
            )

    def _count(self, is_right: bool, refusal: str) -> None:
        """Start the count of wrong tries again after a right one; refuse a wrong one."""
        if is_right:
            self._wrong_logins = 0
            return
        self._wrong_logins += 1
        if self._wrong_logins >= MAX_WRONG_LOGINS:
            self._wrong_logins = 0
            self._locked_until = time.monotonic() + LOCKOUT_S
        raise WrongLoginError(refusal)
