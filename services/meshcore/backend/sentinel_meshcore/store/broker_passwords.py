"""The brokers' passwords: written by the operator, used to connect, never read back out.

Each belongs to the address it was entered for. Pointing a broker at another host
leaves its password unused until it is entered again, so changing an address can't
be used to have a saved password sent somewhere else.
"""

from __future__ import annotations

from collections.abc import Collection

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from sentinel_meshcore.config import BrokerConfig
from sentinel_meshcore.store.tables import MeshBrokerCredential


class BrokerPasswords:
    """The saved passwords, held in memory once :meth:`load` has read them."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)
        # Broker id → (address, password).
        self._saved: dict[str, tuple[str, str]] = {}

    async def load(self) -> None:
        """Read the saved passwords (the tables must exist)."""
        async with self._sessions() as session:
            rows = (await session.execute(select(MeshBrokerCredential))).scalars().all()
        self._saved = {row.broker_id: (row.address, row.password) for row in rows}

    def password_for(self, broker: BrokerConfig) -> str:
        """The password to use for ``broker``: one in its configuration, else the saved one, else ""."""
        configured = broker.password.get_secret_value()
        if configured:
            return configured
        address, password = self._saved.get(broker.id, ("", ""))
        return password if address == broker.address else ""

    async def save(self, broker: BrokerConfig, password: str) -> None:
        """Save ``password`` for ``broker`` at its present address; "" forgets the saved one."""
        async with self._sessions.begin() as session:
            if password:
                await session.merge(
                    MeshBrokerCredential(broker_id=broker.id, address=broker.address, password=password)
                )
            else:
                await session.execute(delete(MeshBrokerCredential).where(MeshBrokerCredential.broker_id == broker.id))
        if password:
            self._saved[broker.id] = (broker.address, password)
        else:
            self._saved.pop(broker.id, None)

    async def forget_except(self, broker_ids: Collection[str]) -> None:
        """Forget the passwords of brokers that no longer exist."""
        if self._saved.keys() <= set(broker_ids):
            return
        async with self._sessions.begin() as session:
            await session.execute(
                delete(MeshBrokerCredential).where(MeshBrokerCredential.broker_id.not_in(list(broker_ids)))
            )
        self._saved = {broker_id: saved for broker_id, saved in self._saved.items() if broker_id in broker_ids}
