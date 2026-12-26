import json
import logging
import time
from collections.abc import Callable
from pathlib import Path

from backend.config import settings
from sqlalchemy import and_, event, or_, select
from sqlalchemy import text as sa_text
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Path to the bundled default config — used to seed the DB on first startup.
_CONFIG_PATH = Path(__file__).parent / "default_config.json"

logger = logging.getLogger(__name__)

# Tables left behind by removed features, dropped by create_tables() on
# startup. Ordered child-first so the drop works even with foreign keys on.
_REMOVED_TABLES: tuple[str, ...] = (
    # Air flight replay (removed 2026-10-03): position snapshots, flight
    # sessions and the aircraft identity registry they hung off.
    "air_snapshots",
    "air_flights",
    "air_aircraft",
)

# Columns left behind by removed features, as (table, column), dropped by
# create_tables() on startup.
_REMOVED_COLUMNS: tuple[tuple[str, str], ...] = (
    # Terrain downloads (removed 2026-12-23). The column is NOT NULL with no
    # database default, so while it exists every new region insert would fail.
    ("offline_map_region", "include_terrain"),
)

# Async SQLAlchemy engine backed by SQLite via aiosqlite
engine = create_async_engine(
    f"sqlite+aiosqlite:///{settings.db_path}",
    connect_args={"check_same_thread": False},  # required for SQLite async usage
)


# SQLite serialises writes on a single file lock. Concurrent endpoints (e.g.
# multiple ADS-B cache upserts plus the SDR/AIS/APRS writers) can
# collide and raise "database is locked" — surfaced as a 500. WAL lets readers
# proceed during writes, and busy_timeout makes new writers wait up to N ms for
# the lock instead of failing immediately.
@event.listens_for(engine.sync_engine, "connect")
def _sqlite_pragmas(dbapi_conn, _record):  # pragma: no cover — driver-level hook
    cur = dbapi_conn.cursor()
    cur.execute("PRAGMA journal_mode=WAL")
    cur.execute("PRAGMA busy_timeout=5000")
    cur.execute("PRAGMA synchronous=NORMAL")
    cur.close()


# Session factory used by all request handlers via Depends(get_db)
AsyncSessionLocal = sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,  # keep objects usable after commit without a new query
)


class Base(DeclarativeBase):
    """Declarative base class — all ORM models inherit from this."""

    pass


async def _add_columns(conn, alter_statements) -> None:
    for alter_statement in alter_statements:
        try:
            await conn.execute(sa_text(alter_statement))
        except OperationalError:
            # Column already exists — raised by SQLite on duplicate ALTER TABLE
            pass


async def _drop_removed_columns(conn) -> None:
    """Drop the columns of removed features. Idempotent: a column that is
    already gone (or a fresh install never had) is skipped."""
    for table_name, column_name in _REMOVED_COLUMNS:
        table_columns = (await conn.execute(sa_text(f"PRAGMA table_info({table_name})"))).mappings().all()
        if any(table_column["name"] == column_name for table_column in table_columns):
            await conn.execute(sa_text(f"ALTER TABLE {table_name} DROP COLUMN {column_name}"))


async def create_section_tables(
    table_names: tuple[str, ...],
    added_columns: tuple[str, ...] = (),
    removed_tables: tuple[str, ...] = (),
) -> None:
    """Create only a section's own tables — the schema of its service's own database (P6).

    `added_columns` are the ALTERs for columns added to those tables after
    their first release, shared with create_tables(). `removed_tables` are
    tables a removed feature left in the section's database: they are dropped
    (idempotent — a fresh install never had them).
    """
    async with engine.begin() as conn:
        from backend import models  # noqa: F401 — import triggers model registration with Base

        section_tables = [Base.metadata.tables[table_name] for table_name in table_names]
        await conn.run_sync(lambda sync_conn: Base.metadata.create_all(sync_conn, tables=section_tables))
        await _add_columns(conn, added_columns)
        for removed_table in removed_tables:
            await conn.execute(sa_text(f"DROP TABLE IF EXISTS {removed_table}"))


async def create_tables():
    """Create all database tables on startup if they do not already exist."""
    async with engine.begin() as conn:
        from backend import models  # noqa: F401 — import triggers model registration with Base

        await conn.run_sync(Base.metadata.create_all)
        for col_sql in [
            "ALTER TABLE sdr_radios ADD COLUMN bandwidth INTEGER",
            "ALTER TABLE sdr_radios ADD COLUMN rf_gain REAL",
            "ALTER TABLE sdr_radios ADD COLUMN agc INTEGER",
            # Subject aircraft of a notification (server-raised squawk alerts).
            "ALTER TABLE air_messages ADD COLUMN hex TEXT",
        ]:
            try:
                await conn.execute(sa_text(col_sql))
            except OperationalError:
                pass
        await _drop_removed_columns(conn)
        # Air flight replay (removed 2026-10-03) recorded ADS-B history into
        # these three tables. Nothing reads or writes them any more, so drop
        # them (and their indexes with them) from existing databases rather
        # than leave the recorded history on disk. Child tables first, in case
        # an older schema ever declared real foreign keys. Idempotent: a fresh
        # install never had them.
        for removed_table in _REMOVED_TABLES:
            await conn.execute(sa_text(f"DROP TABLE IF EXISTS {removed_table}"))


async def get_db():
    """FastAPI dependency that yields an async database session per request."""
    async with AsyncSessionLocal() as session:
        yield session


def _parse_config_file(path: Path) -> list[tuple[str, str, object]]:
    """Parse a config JSON file (namespace → {key: value}) into a flat list of
    (namespace, key, value) tuples suitable for seeding the database.
    Reserved keys starting with '_' (e.g. _comment) are ignored.
    """
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return []
    config_entries = []
    for namespace, entries in raw.items():
        if namespace.startswith("_") or not isinstance(entries, dict):
            continue
        for key, value in entries.items():
            config_entries.append((namespace, key, value))
    return config_entries


# Default settings seeded into the database on first startup.
# Loaded from default_config.json; env-derived values override specific keys.
def _build_default_settings() -> list[tuple[str, str, object]]:
    rows = _parse_config_file(_CONFIG_PATH)
    # Allow env/config.py values to override the JSON file
    overrides = {
        ("comms", "aprsChannelHz"): settings.aprs_channel_hz,
    }
    result = []
    for ns, key, value in rows:
        result.append((ns, key, overrides.get((ns, key), value)))
    return result


async def migrate_sdr_radios_to_settings() -> None:
    """One-time migration: copy rows from sdr_radios table into UserSettings sdr.radios.

    Only runs if sdr_radios has rows AND sdr.radios does not yet exist in UserSettings.
    Safe to call on every startup — skips immediately if the key already exists.
    """
    from backend.models import UserSettings  # avoid circular import

    async with AsyncSessionLocal() as session:
        # Check if sdr.radios already exists in UserSettings
        existing = await session.execute(
            select(UserSettings).where(
                UserSettings.namespace == "sdr",
                UserSettings.key == "radios",
            )
        )
        if existing.scalar_one_or_none() is not None:
            return  # already migrated or seeded — nothing to do

        # Read rows from sdr_radios (table may not exist on a fresh install)
        try:
            result = await session.execute(
                sa_text(
                    "SELECT id, name, host, port, description, enabled, bandwidth, rf_gain, agc, created_at "
                    "FROM sdr_radios ORDER BY created_at"
                )
            )
            rows = result.mappings().fetchall()
        except Exception:
            return  # table doesn't exist yet — nothing to migrate

        if not rows:
            return  # empty table — let seed_default_settings handle it

        radios = []
        for row in rows:
            radios.append(
                {
                    "id": row["id"],
                    "name": row["name"],
                    "host": row["host"],
                    "port": row["port"],
                    "description": row["description"] or "",
                    "enabled": bool(row["enabled"]),
                    "bandwidth": row["bandwidth"],
                    "rf_gain": row["rf_gain"],
                    "agc": bool(row["agc"]) if row["agc"] is not None else None,
                    "created_at": row["created_at"],
                }
            )

        session.add(
            UserSettings(
                namespace="sdr",
                key="radios",
                value=json.dumps(radios),
                updated_at=int(time.time() * 1000),
            )
        )
        await session.commit()


# Settings rows left behind by features that no longer exist. Each entry is a
# (namespace, key) pair that prune_removed_settings() deletes on startup.
# Removing a feature adds its keys here rather than leaving them to accumulate
# in every existing database — they would otherwise keep showing up in the
# Application Config editor and in exported config JSON, where a reader can't
# tell them apart from live settings.
_REMOVED_SETTING_KEYS: tuple[tuple[str, str], ...] = (
    # Trunk tracking (removed 2026-08-15, ADR-0004): the master feature flag
    # and the channel-map documents rendered to the CSVs dsd-fme loaded.
    ("sdr", "trunkTrackingEnabled"),
    ("sdr", "channel_maps"),
    # ADS-B label master switch and per-aircraft field list (removed
    # 2026-09-11): labels are permanently on and the field picker was never
    # rendered in Settings, so nothing edited or read these any more.
    ("air", "labelsVisible"),
    ("air", "labelFields"),
    # Comms live camera feeds (removed 2026-09-26): the feed list and the
    # bookkeeping of which default feeds had been offered to this install.
    ("comms", "feeds"),
    ("comms", "defaultFeedsOffered"),
    # Connectivity auto mode (removed 2026-09-29): the URL it probed to detect
    # internet access.
    ("app", "connectivityProbeUrl"),
    # Air flight replay (removed 2026-10-03): the opt-in switch that turned on
    # ADS-B history recording. The recorded tables are dropped in create_tables.
    ("air", "replayEnabled"),
    # SDR recordings folder (removed 2026-11-05): recordings save straight into
    # the recordings directory.
    ("sdr", "recordingsFolder"),
    # Movement history & replay (removed 2026-11-22): each section's recording
    # switch and retention window. The recorded tables are dropped by each
    # section's create_*_tables (REMOVED_HISTORY_TABLES in its database.py).
    *(
        (namespace, key)
        for namespace in ("air", "sea", "comms", "space")
        for key in ("historyEnabled", "historyRetentionDays")
    ),
    # GLOBE section (removed 2026-11-28): its on/off switch (Settings › App
    # Settings › 3D Globe), layer buttons and chosen satellites. The 3D globe
    # is now Space's 2D/3D view, which keeps its own state in the browser.
    ("globe", "enabled"),
    ("globe", "layers"),
    ("globe", "satellites"),
    # SDR tuning defaults (removed 2026-12-16): seeded for every install, but
    # nothing ever read them; each saved radio holds its own values.
    ("sdr", "defaultSampleRate"),
    ("sdr", "defaultGain"),
    ("sdr", "defaultSquelch"),
    # Digital decode start-up default (removed 2026-12-17): seeded, but nothing
    # read it; the DIGITAL button keeps its state in the browser.
    ("sdr", "digitalDecodeDefault"),
)

# Key-prefix families pruned the same way, for removed features that stored one
# row per entity rather than a fixed key.
_REMOVED_SETTING_PREFIXES: tuple[tuple[str, str], ...] = (
    # Comms live camera feeds: one secret credential row per feed id. They are
    # dropped rather than left behind so no orphaned API key or login lingers.
    ("comms", "feedCredential:"),
)


# Settings whose key changed: (namespace, old key, new key). The startup migration
# moves the stored row and `apply_config` translates older documents, so a rename
# keeps the operator's value. Add an entry here for any setting renamed.
RENAMED_SETTINGS: tuple[tuple[str, str, str], ...] = (
    ("sdr", "showBandPlan", "displayBandPlan"),
    ("sdr", "showKnownFreqs", "displayKnownFrequencies"),
    ("sdr", "showWaterfallTimestamps", "displayWaterfallTimestamps"),
)


def hours_to_minutes(hours: object) -> int | None:
    """A whole number of hours in minutes, or None for anything else."""
    if isinstance(hours, bool) or not isinstance(hours, int) or hours <= 0:
        return None
    return hours * 60


# Settings whose key and unit changed: (namespace, old key, new key, how to convert the
# value). Handled wherever RENAMED_SETTINGS is. A value that can't be converted is dropped.
CONVERTED_SETTINGS: tuple[tuple[str, str, str, Callable[[object], object | None]], ...] = (
    # Mesh history shorter than an hour (2026-12-26).
    ("comms", "meshRetentionHours", "meshRetentionMinutes", hours_to_minutes),
)

# Sections whose settings namespace changed: (old namespace, new namespace). The
# startup migration moves every stored row and `apply_config` translates older
# documents.
RENAMED_NAMESPACES: tuple[tuple[str, str], ...] = (
    # The LAND section became COMMS (2026-12-24).
    ("land", "comms"),
)

# The same for flags inside the `air.mapLayers` object: (old key, new key).
RENAMED_MAP_LAYERS: tuple[tuple[str, str], ...] = (("altitudeLegend", "altitudeColouring"),)


def rename_map_layers(map_layers: dict) -> bool:
    """Move renamed flags in an `air.mapLayers` object to their current keys.

    A value already under the new key wins, as it is the more recent one.

    Returns:
        Whether anything changed.
    """
    changed = False
    for old_key, new_key in RENAMED_MAP_LAYERS:
        if old_key in map_layers:
            map_layers.setdefault(new_key, map_layers.pop(old_key))
            changed = True
    return changed


# Flags dropped from the shared `app.mapLayers` object along with their feature.
# Terrain contours (removed 2026-12-23) were too rough; a later rebuild starts
# clean rather than reusing the old flag.
REMOVED_APP_MAP_LAYERS: tuple[str, ...] = ("terrain",)


def drop_removed_app_map_layers(map_layers: dict) -> bool:
    """Delete the flags of removed base-map layers from an `app.mapLayers` object.

    Returns:
        Whether anything changed.
    """
    removed_keys = [key for key in REMOVED_APP_MAP_LAYERS if key in map_layers]
    for key in removed_keys:
        del map_layers[key]
    return bool(removed_keys)


async def _rewrite_map_layers_row(session: AsyncSession, namespace: str, rewrite: Callable[[dict], bool]) -> None:
    """Apply `rewrite` to a stored `<namespace>.mapLayers` object, saving it if it changed."""
    from backend.models import UserSettings  # avoid circular import

    layers_row = (
        await session.execute(
            select(UserSettings).where(UserSettings.namespace == namespace, UserSettings.key == "mapLayers")
        )
    ).scalar_one_or_none()
    if layers_row is None:
        return
    try:
        map_layers = json.loads(layers_row.value)
    except (json.JSONDecodeError, TypeError):
        return
    if isinstance(map_layers, dict) and rewrite(map_layers):
        layers_row.value = json.dumps(map_layers)


async def migrate_renamed_namespaces() -> None:
    """Move stored settings of a renamed section to its current namespace.

    A value already under the new namespace wins, and the old row is dropped.
    Must run before `prune_removed_settings()` and `seed_default_settings()`:
    both work on the current namespaces, and seeding first would put defaults
    where the operator's values belong. Idempotent.
    """
    from backend.models import UserSettings  # avoid circular import

    async with AsyncSessionLocal() as session:
        for old_namespace, new_namespace in RENAMED_NAMESPACES:
            old_rows = (
                (await session.execute(select(UserSettings).where(UserSettings.namespace == old_namespace)))
                .scalars()
                .all()
            )
            if not old_rows:
                continue
            current_keys = set(
                (await session.execute(select(UserSettings.key).where(UserSettings.namespace == new_namespace)))
                .scalars()
                .all()
            )
            for old_row in old_rows:
                if old_row.key in current_keys:
                    await session.delete(old_row)
                else:
                    old_row.namespace = new_namespace
        await session.commit()


async def _migrate_renamed_settings() -> None:
    """Move stored settings to their renamed keys, keeping their values, and drop
    removed flags from the stored map-layer objects."""
    from backend.models import UserSettings  # avoid circular import

    async with AsyncSessionLocal() as session:
        for namespace, old_key, new_key in RENAMED_SETTINGS:
            old_row = (
                await session.execute(
                    select(UserSettings).where(UserSettings.namespace == namespace, UserSettings.key == old_key)
                )
            ).scalar_one_or_none()
            if old_row is None:
                continue
            new_row = (
                await session.execute(
                    select(UserSettings).where(UserSettings.namespace == namespace, UserSettings.key == new_key)
                )
            ).scalar_one_or_none()
            if new_row is None:
                old_row.key = new_key
            else:
                await session.delete(old_row)

        for namespace, old_key, new_key, convert in CONVERTED_SETTINGS:
            rows = {
                row.key: row
                for row in await session.scalars(
                    select(UserSettings).where(
                        UserSettings.namespace == namespace, UserSettings.key.in_((old_key, new_key))
                    )
                )
            }
            old_row = rows.get(old_key)
            if old_row is None:
                continue
            try:
                converted = convert(json.loads(old_row.value))
            except (json.JSONDecodeError, TypeError):
                converted = None
            if converted is None or new_key in rows:
                await session.delete(old_row)
            else:
                old_row.key = new_key
                old_row.value = json.dumps(converted)

        await _rewrite_map_layers_row(session, "air", rename_map_layers)
        await _rewrite_map_layers_row(session, "app", drop_removed_app_map_layers)
        await session.commit()


def is_removed_setting(namespace: str, key: str) -> bool:
    """True for a setting that belongs to a removed feature (see the lists above).

    Config imports skip these, so an old export or a stale live config file
    can't resurrect a row `prune_removed_settings()` just deleted.
    """
    if (namespace, key) in _REMOVED_SETTING_KEYS:
        return True
    return any(
        namespace == prefix_namespace and key.startswith(prefix)
        for prefix_namespace, prefix in _REMOVED_SETTING_PREFIXES
    )


async def prune_removed_settings() -> None:
    """Delete settings rows belonging to removed features.

    Idempotent and safe on every startup: a fresh install has no such rows and
    the delete is a no-op. Nothing reads these keys any more, so there is no
    value to migrate — they are dropped rather than rewritten.
    """
    from backend.models import UserSettings  # avoid circular import

    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(UserSettings).where(
                or_(
                    *(
                        and_(UserSettings.namespace == namespace, UserSettings.key == key)
                        for namespace, key in _REMOVED_SETTING_KEYS
                    ),
                    *(
                        and_(UserSettings.namespace == namespace, UserSettings.key.startswith(prefix, autoescape=True))
                        for namespace, prefix in _REMOVED_SETTING_PREFIXES
                    ),
                )
            )
        )
        stale = result.scalars().all()
        if not stale:
            return
        for row in stale:
            await session.delete(row)
        await session.commit()


async def seed_default_settings() -> None:
    """Insert default settings on startup — only if a row does not already exist."""
    from backend.models import UserSettings  # avoid circular import

    # The map palette was once a boolean `app.lightMapTheme`; it is now
    # `app.mapTheme`. Carry an old choice across before the default
    # ("mint") is seeded below, which would otherwise flip a light-map install.
    async with AsyncSessionLocal() as session:
        legacy_row = (
            await session.execute(
                select(UserSettings).where(UserSettings.namespace == "app", UserSettings.key == "lightMapTheme")
            )
        ).scalar_one_or_none()
        if legacy_row is not None:
            current_row = (
                await session.execute(
                    select(UserSettings).where(UserSettings.namespace == "app", UserSettings.key == "mapTheme")
                )
            ).scalar_one_or_none()
            if current_row is None:
                try:
                    was_light = json.loads(legacy_row.value) is True
                except (json.JSONDecodeError, TypeError):
                    was_light = False
                legacy_row.key = "mapTheme"
                legacy_row.value = json.dumps("light" if was_light else "dark")
            else:
                await session.delete(legacy_row)
            await session.commit()

    # The map palette lost its third option: the old LIGHT map was removed and
    # COLOUR became LIGHT (restyled in OpenStreetMap's default colours). An
    # install still on "colour" moves to "light" — the same map, renamed —
    # rather than falling back to dark.
    async with AsyncSessionLocal() as session:
        colour_row = (
            await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == "app",
                    UserSettings.key == "mapTheme",
                    UserSettings.value == json.dumps("colour"),
                )
            )
        ).scalar_one_or_none()
        if colour_row is not None:
            colour_row.value = json.dumps("light")
            await session.commit()

    await _migrate_renamed_settings()

    # Remove stale rows seeded by earlier versions.
    # sdr.groups is intentionally NOT purged here: it is the live {name, slug}
    # catalogue, owned by the sdr_frequency_groups table and rewritten by
    # sentinel_sdr.database.sync_sdr_groups_to_config. Deleting it each boot
    # would drop user renames until the next frequency/group mutation re-synced it.
    #   sdr.initialGroups: old {name,color} list, superseded by the
    #     code-maintained sdr.groups {name,slug} catalogue.
    #   sdr.autoCenter: renamed to sdr.autoCenterWaterfallOnTune; drop the old
    #     row so it doesn't linger in the persisted config snapshot.
    _OBSOLETE_KEYS = [
        ("sdr", "initialGroups"),
        ("sdr", "autoCenter"),
    ]
    async with AsyncSessionLocal() as session:
        for namespace, key in _OBSOLETE_KEYS:
            result = await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == namespace,
                    UserSettings.key == key,
                )
            )
            row = result.scalar_one_or_none()
            if row is not None:
                await session.delete(row)
        await session.commit()

    ts = int(time.time() * 1000)
    async with AsyncSessionLocal() as session:
        for namespace, key, value in _build_default_settings():
            result = await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == namespace,
                    UserSettings.key == key,
                )
            )
            if result.scalar_one_or_none() is None:
                session.add(
                    UserSettings(
                        namespace=namespace,
                        key=key,
                        value=json.dumps(value),
                        updated_at=ts,
                    )
                )
        await session.commit()
