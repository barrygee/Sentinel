"""The scopes messages can be limited to, and which one each channel uses.

A scope is the name of a MeshCore region. A repeater can be set to pass on only the
packets of certain regions, so a message without the right scope may go no further
than the first repeater. The radio holds one scope at a time, for everything it
sends, so each channel's choice is kept here and given to the radio with its messages.
"""

from __future__ import annotations

import hashlib
import re
from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.sending.outgoing import SendingRefusedError
from sentinel_meshcore.store.tables import MeshChannelScope, MeshScope

# What the firmware's name fields hold.
MAX_SCOPE_BYTES = 30
# Far more than anyone needs; it only keeps the list a list.
MAX_SCOPES = 100
_SCOPE_NAME = re.compile(r"[\w-]+")


def clean_scope(text: str) -> str:
    """The scope's name without its optional "#".

    Raises:
        SendingRefusedError: when no region could have this name.
    """
    name = text.strip().removeprefix("#")
    if _SCOPE_NAME.fullmatch(name) is None or len(name.encode()) > MAX_SCOPE_BYTES:
        raise SendingRefusedError(f"Use letters, numbers and hyphens, up to {MAX_SCOPE_BYTES}.")
    return name


def clean_default_scope(text: str) -> str:
    """The name for the radio's own default, or "" for none.

    Raises:
        SendingRefusedError: when the radio couldn't keep it. It also keeps the "#", so there is room for one less.
    """
    if not text.strip():
        return ""
    name = clean_scope(text)
    if len(name.encode()) >= MAX_SCOPE_BYTES:
        raise SendingRefusedError(f"The radio’s default scope can be up to {MAX_SCOPE_BYTES - 1} letters.")
    return name


def scope_key(scope: str) -> bytes:
    """The key the firmware derives from a public region's name. Capitals count."""
    return hashlib.sha256(f"#{scope}".encode()).digest()[:16]


def _channel_id(channel: ChannelKey) -> str:
    """Names the channel by its key, which stays when it is renamed, without storing that key."""
    return hashlib.sha256(channel.key).hexdigest()


class ChannelScopes:
    """The saved list and choices. A channel without one uses whatever the radio itself is set to."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def names(self) -> list[str]:
        """Every scope in the list, by name."""
        async with self._sessions() as session:
            return sorted(await session.scalars(select(MeshScope.name)), key=str.casefold)

    async def add(self, name: str) -> None:
        """Add a scope to the list; one already there stays.

        Raises:
            SendingRefusedError: when the name can't be a scope's, or the list is full.
        """
        scope = clean_scope(name)
        names = await self.names()
        if scope in names:
            return
        if len(names) >= MAX_SCOPES:
            raise SendingRefusedError("The list is full. Remove a scope first.")
        try:
            async with self._sessions.begin() as session:
                session.add(MeshScope(name=scope))
        except IntegrityError:
            # Another browser added it meanwhile.
            return

    async def remove(self, name: str, channels: Sequence[ChannelKey]) -> None:
        """Take a scope off the list, unless one of ``channels`` uses it: that would change where its messages go.

        Raises:
            SendingRefusedError: when a channel uses it.
        """
        for channel, scope in zip(channels, await self.scopes_of(channels), strict=True):
            if scope == name:
                raise SendingRefusedError(f"{channel.name} uses this scope. Choose another for it first.")
        async with self._sessions.begin() as session:
            await session.execute(delete(MeshScope).where(MeshScope.name == name))
            await session.execute(delete(MeshChannelScope).where(MeshChannelScope.scope == name))

    async def scopes_of(self, channels: Sequence[ChannelKey]) -> list[str]:
        """The scope of each channel, in the same order; "" is the radio's own setting."""
        async with self._sessions() as session:
            saved = {row.channel_id: row.scope for row in await session.scalars(select(MeshChannelScope))}
        return [saved.get(_channel_id(channel), "") for channel in channels]

    async def choose(self, channel: ChannelKey, scope: str) -> None:
        """Limit the channel's messages to a scope in the list; "" goes back to the radio's own setting.

        Raises:
            SendingRefusedError: when the scope isn't in the list.
        """
        channel_id = _channel_id(channel)
        async with self._sessions.begin() as session:
            if scope and await session.get(MeshScope, scope) is None:
                raise SendingRefusedError("That scope isn’t in the list any more.")
            await session.execute(delete(MeshChannelScope).where(MeshChannelScope.channel_id == channel_id))
            if scope:
                session.add(MeshChannelScope(channel_id=channel_id, scope=scope))
