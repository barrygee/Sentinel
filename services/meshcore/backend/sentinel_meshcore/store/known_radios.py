"""The companion radios that have been connected, so each one's location can be shown while it is away.

The location itself is kept on the radio. What is here is only a copy of what the
radio last said, renewed every time it connects.
"""

from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from sentinel_meshcore.radio_reports import ReportedRadio
from sentinel_meshcore.store.tables import MeshRadio


class KnownRadios:
    """The radios on record."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def all(self) -> Sequence[MeshRadio]:
        """Every radio, the one connected last first."""
        async with self._sessions() as session:
            return (await session.scalars(select(MeshRadio).order_by(MeshRadio.last_connected_ms.desc()))).all()

    async def record(self, radio: ReportedRadio, connected_at_ms: int) -> None:
        """Add a radio that is connected now, or renew what is known of it."""
        latitude, longitude = radio.location or (None, None)
        async with self._sessions.begin() as session:
            await session.merge(
                MeshRadio(
                    public_key=radio.public_key,
                    name=radio.name,
                    transport=radio.transport,
                    latitude=latitude,
                    longitude=longitude,
                    shares_location=radio.shares_location,
                    last_connected_ms=connected_at_ms,
                )
            )

    async def forget(self, public_key: str) -> None:
        """Take a radio off the record. The radio itself is not touched."""
        async with self._sessions.begin() as session:
            await session.execute(delete(MeshRadio).where(MeshRadio.public_key == public_key))
