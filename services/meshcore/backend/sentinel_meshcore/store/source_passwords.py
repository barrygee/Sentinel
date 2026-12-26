"""The brokers' passwords and the companion radio's Bluetooth PIN: written by the operator, used to connect, never read back out.

Each belongs to the address it was entered for. Pointing a source somewhere else
leaves its password unused until it is entered again, so changing an address can't
be used to have a saved password sent somewhere else.
"""

from __future__ import annotations

from collections.abc import Collection

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from sentinel_meshcore.config import SourceConfig
from sentinel_meshcore.store.tables import MeshBrokerCredential


class SourcePasswords:
    """The saved passwords, held in memory once :meth:`load` has read them."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)
        # SourceConfig.password_id → (address, password).
        self._saved: dict[str, tuple[str, str]] = {}

    async def load(self) -> None:
        """Read the saved passwords (the tables must exist)."""
        async with self._sessions() as session:
            rows = (await session.execute(select(MeshBrokerCredential))).scalars().all()
        self._saved = {row.broker_id: (row.address, row.password) for row in rows}

    def password_for(self, source: SourceConfig) -> str:
        """The password to use for ``source``: one in its configuration, else the saved one, else ""."""
        configured = source.configured_password
        if configured:
            return configured
        address, password = self._saved.get(source.password_id, ("", ""))
        return password if address == source.address else ""

    async def save(self, source: SourceConfig, password: str) -> None:
        """Save ``password`` for ``source`` at its present address; "" forgets the saved one."""
        async with self._sessions.begin() as session:
            if password:
                await session.merge(
                    MeshBrokerCredential(broker_id=source.password_id, address=source.address, password=password)
                )
            else:
                await session.execute(
                    delete(MeshBrokerCredential).where(MeshBrokerCredential.broker_id == source.password_id)
                )
        if password:
            self._saved[source.password_id] = (source.address, password)
        else:
            self._saved.pop(source.password_id, None)

    async def forget_except(self, password_ids: Collection[str]) -> None:
        """Forget the passwords of sources that no longer exist."""
        if self._saved.keys() <= set(password_ids):
            return
        async with self._sessions.begin() as session:
            await session.execute(
                delete(MeshBrokerCredential).where(MeshBrokerCredential.broker_id.not_in(list(password_ids)))
            )
        self._saved = {password_id: saved for password_id, saved in self._saved.items() if password_id in password_ids}
