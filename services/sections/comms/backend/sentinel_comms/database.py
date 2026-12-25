"""The Comms section's schema: its own tables, in its service database (or the shared one in-process)."""

from backend.database import create_section_tables

from sentinel_comms import models  # noqa: F401 — registers Comms's tables with Base

COMMS_TABLES: tuple[str, ...] = (
    "aprs_stations",
    "aprs_objects",
    "aprs_station_reports",
    "aprs_messages",
    "aprs_station_routes",
    "aprs_digipeaters",
    "repeater_cache",
)


# Movement history & replay (removed 2026-11-22) recorded into this table; it is
# dropped on startup so the history doesn't linger on disk.
REMOVED_HISTORY_TABLES: tuple[str, ...] = ("comms_position_history",)


async def create_comms_tables() -> None:
    """Create Comms's tables. None has gained a column since its first release
    (the APRS objects, reports, messages and routes are whole new tables, which this
    creates on an existing database too)."""
    await create_section_tables(COMMS_TABLES, removed_tables=REMOVED_HISTORY_TABLES)
