"""The database engine for a host that has none of its own (the standalone app)."""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine


def create_mesh_engine(database_file: Path) -> AsyncEngine:
    """An engine on the SQLite file ``database_file``, whose folder must exist."""
    engine = create_async_engine(f"sqlite+aiosqlite:///{database_file}")

    @event.listens_for(engine.sync_engine, "connect")
    def set_pragmas(connection, _record) -> None:
        # As in Sentinel: readers carry on during a write, and a second writer waits its turn.
        cursor = connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.close()

    return engine
