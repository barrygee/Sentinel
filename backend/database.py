import json
import logging
import time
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


# Default URL settings seeded into the database on first startup.
# Loaded from default_config.json; env-derived values override specific keys.
def _build_default_settings() -> list[tuple[str, str, object]]:
    rows = _parse_config_file(_CONFIG_PATH)
    # Allow env/config.py values to override the JSON file for API URLs
    overrides = {
        ("air", "onlineDataSourceURL"): settings.adsb_upstream_base,
        ("space", "onlineUrl"): settings.celestrak_iss_url,
        ("land", "aprsChannelHz"): settings.aprs_channel_hz,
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


# Sea's old AISStream key, under its pre-2026-12-14 name. Named on its own so
# prune_removed_settings() can say when it drops one: unlike the other removed
# keys, the operator saved this one, so the log should say where it went.
RETIRED_AISSTREAM_KEY: tuple[str, str] = ("sea", "aisstreamApiKey")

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
    # Land live camera feeds (removed 2026-09-26): the feed list and the
    # bookkeeping of which default feeds had been offered to this install.
    ("land", "feeds"),
    ("land", "defaultFeedsOffered"),
    # Connectivity auto mode (removed 2026-09-29): the URL it probed to detect
    # internet access. Connectivity is now an explicit online/offgrid choice.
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
        for namespace in ("air", "sea", "land", "space")
        for key in ("historyEnabled", "historyRetentionDays")
    ),
    # GLOBE section (removed 2026-11-28): its on/off switch (Settings › App
    # Settings › 3D Globe), layer buttons and chosen satellites. The 3D globe
    # is now Space's 2D/3D view, which keeps its own state in the browser.
    ("globe", "enabled"),
    ("globe", "layers"),
    ("globe", "satellites"),
    # AISStream key (renamed 2026-12-14 to `sea.aisApiKey`): dropped, not carried
    # over, because aisstream.io shuts down on 31 Dec 2026 and its keys are no
    # use at any other AIS provider.
    RETIRED_AISSTREAM_KEY,
)

# Key-prefix families pruned the same way, for removed features that stored one
# row per entity rather than a fixed key.
_REMOVED_SETTING_PREFIXES: tuple[tuple[str, str], ...] = (
    # Land live camera feeds: one secret credential row per feed id. They are
    # dropped rather than left behind so no orphaned API key or login lingers.
    ("land", "feedCredential:"),
)


# Stored values that no longer work, swapped on startup for what replaces them:
# (namespace, key, old value, new value). Values are compared after JSON
# parsing, so `-90` and `-90.0` match. Add an entry when a default changes and
# the old value would leave an install broken rather than merely different.
RETIRED_SETTING_VALUES: tuple[tuple[str, str, object, object], ...] = (
    # aisstream.io shuts down on 31 Dec 2026; Sea now reads Open Waters /v1.
    ("sea", "onlineUrl", "wss://stream.aisstream.io/v0/stream", "wss://ais.openwaters.io/v1/stream"),
    # The whole world was AISStream's default coverage. Open Waters refuses it
    # below its paid World tier, so it becomes null: a box round app.location.
    ("sea", "aisBoundingBoxes", [[[-90, -180], [90, 180]]], None),
)


async def _migrate_retired_setting_values() -> None:
    """Replace each stored value listed in `RETIRED_SETTING_VALUES` with its successor.

    Idempotent: a row already holding anything else is left alone. The commit
    rewrites `sentinel_config.json` through the usual commit hook.
    """
    from backend.models import UserSettings  # avoid circular import

    async with AsyncSessionLocal() as session:
        changed = False
        for namespace, key, old_value, new_value in RETIRED_SETTING_VALUES:
            row = (
                await session.execute(
                    select(UserSettings).where(UserSettings.namespace == namespace, UserSettings.key == key)
                )
            ).scalar_one_or_none()
            if row is None:
                continue
            try:
                stored = json.loads(row.value)
            except (json.JSONDecodeError, TypeError):
                continue
            if stored != old_value:
                continue
            row.value = json.dumps(new_value)
            changed = True
            logger.info("Settings: replaced the retired value of %s.%s", namespace, key)
        if changed:
            await session.commit()


# Settings whose key changed: (namespace, old key, new key). The startup migration
# moves the stored row and `apply_config` translates older documents, so a rename
# keeps the operator's value. Add an entry here for any setting renamed.
RENAMED_SETTINGS: tuple[tuple[str, str, str], ...] = (
    ("sdr", "showBandPlan", "displayBandPlan"),
    ("sdr", "showKnownFreqs", "displayKnownFrequencies"),
    ("sdr", "showWaterfallTimestamps", "displayWaterfallTimestamps"),
    # Named for APRS, not APRS-IS, so they still fit if the online source changes.
    ("land", "aprsIsRangeKm", "aprsRangeKm"),
    ("land", "aprsIsCentre", "aprsRangeOrigin"),
    ("land", "aprsIsCallsign", "aprsCallsign"),
    # "Online" dropped: each setting only shows in the mode it applies to anyway.
    ("air", "onlineRefreshIntervalSec", "refreshIntervalSec"),
    ("land", "onlineRefreshIntervalSec", "refreshIntervalSec"),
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


async def _migrate_renamed_settings() -> None:
    """Move stored settings to their renamed keys, keeping their values."""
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

        layers_row = (
            await session.execute(
                select(UserSettings).where(UserSettings.namespace == "air", UserSettings.key == "mapLayers")
            )
        ).scalar_one_or_none()
        if layers_row is not None:
            try:
                map_layers = json.loads(layers_row.value)
            except (json.JSONDecodeError, TypeError):
                map_layers = None
            if isinstance(map_layers, dict) and rename_map_layers(map_layers):
                layers_row.value = json.dumps(map_layers)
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
        dropped_aisstream_key = any((row.namespace, row.key) == RETIRED_AISSTREAM_KEY for row in stale)
        for row in stale:
            await session.delete(row)
        await session.commit()
    if dropped_aisstream_key:
        logger.info(
            "Sea: dropped the saved AISStream key, as aisstream.io shuts down on 31 Dec 2026; "
            "Sea's key setting is now sea.aisApiKey"
        )


async def resolve_retired_auto_modes() -> None:
    """Replace the retired connectivity 'auto' mode with an explicit one.

    'auto' once meant "probe the internet" for `app.connectivityMode` and
    "follow the app mode" for a section's `sourceOverride`. Both are now always
    'online' or 'offgrid': an app-level 'auto' becomes 'online', and a section
    'auto' becomes the app-level mode it was following. Idempotent.
    """
    from backend.models import UserSettings  # avoid circular import
    from backend.services.app_config import SOURCE_MODE_SECTIONS, SOURCE_MODES

    def _stored_value(row: UserSettings) -> object:
        try:
            return json.loads(row.value)
        except (json.JSONDecodeError, TypeError):
            return None

    async with AsyncSessionLocal() as session:
        timestamp = int(time.time() * 1000)
        changed = False

        mode_row = (
            await session.execute(
                select(UserSettings).where(UserSettings.namespace == "app", UserSettings.key == "connectivityMode")
            )
        ).scalar_one_or_none()
        app_mode = _stored_value(mode_row) if mode_row is not None else "online"
        if app_mode not in SOURCE_MODES:
            app_mode = "online"
            if mode_row is not None:
                mode_row.value = json.dumps(app_mode)
                mode_row.updated_at = timestamp
                changed = True

        section_rows = (
            (
                await session.execute(
                    select(UserSettings).where(
                        UserSettings.namespace.in_(SOURCE_MODE_SECTIONS), UserSettings.key == "sourceOverride"
                    )
                )
            )
            .scalars()
            .all()
        )
        for row in section_rows:
            if _stored_value(row) not in SOURCE_MODES:
                row.value = json.dumps(app_mode)
                row.updated_at = timestamp
                changed = True

        if changed:
            await session.commit()


async def _seed_land_source_from_existing_install() -> None:
    """Give an install from before Land's source switch the Land settings it implies.

    Land used to decode APRS from whichever radio was picked, whatever the
    connectivity mode. It now follows its own ``land.sourceOverride`` (APRS-IS
    online, the designated radio off grid), so on the first boot that has the
    switch, and only when the rows don't exist yet:

    * ``land.sourceOverride`` starts at the app-wide connectivity mode rather
      than the default 'online', so an off-grid install stays off grid;
    * ``land.aprsSdrRadioId`` starts at the radio that was decoding APRS
      (``sdr.aprs_radio_id``), so the operator's choice carries over.

    Runs before the defaults are seeded, which fill in whatever is still missing.
    """
    from backend.models import UserSettings  # avoid circular import

    async with AsyncSessionLocal() as session:
        rows = (
            (
                await session.execute(
                    select(UserSettings).where(
                        (
                            (UserSettings.namespace == "land")
                            & UserSettings.key.in_(("sourceOverride", "aprsSdrRadioId"))
                        )
                        | ((UserSettings.namespace == "app") & (UserSettings.key == "connectivityMode"))
                        | ((UserSettings.namespace == "sdr") & (UserSettings.key == "aprs_radio_id"))
                    )
                )
            )
            .scalars()
            .all()
        )
        stored: dict[tuple[str, str], object] = {}
        for row in rows:
            try:
                stored[(row.namespace, row.key)] = json.loads(row.value)
            except (json.JSONDecodeError, TypeError):
                stored[(row.namespace, row.key)] = None
        timestamp = int(time.time() * 1000)
        app_mode = stored.get(("app", "connectivityMode"))
        if ("land", "sourceOverride") not in stored and app_mode in ("online", "offgrid"):
            session.add(
                UserSettings(namespace="land", key="sourceOverride", value=json.dumps(app_mode), updated_at=timestamp)
            )
        decoding_radio = stored.get(("sdr", "aprs_radio_id"))
        if (
            ("land", "aprsSdrRadioId") not in stored
            and isinstance(decoding_radio, int)
            and not isinstance(decoding_radio, bool)
        ):
            session.add(
                UserSettings(
                    namespace="land", key="aprsSdrRadioId", value=json.dumps(decoding_radio), updated_at=timestamp
                )
            )
        await session.commit()


async def seed_default_settings() -> None:
    """Insert default URL settings on startup — only if a row does not already exist."""
    from backend.models import UserSettings  # avoid circular import

    # Rename air domain keys introduced in the onlineDataSourceURL/offgridDataSourceURL refactor.
    _RENAMES = [
        ("air", "onlineUrl", "onlineDataSourceURL"),
        ("air", "offgridSource", "offgridDataSourceURL"),
    ]
    async with AsyncSessionLocal() as session:
        for namespace, old_key, new_key in _RENAMES:
            old_result = await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == namespace,
                    UserSettings.key == old_key,
                )
            )
            old_row = old_result.scalar_one_or_none()
            if old_row is None:
                continue
            new_result = await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == namespace,
                    UserSettings.key == new_key,
                )
            )
            if new_result.scalar_one_or_none() is None:
                old_row.key = new_key
            else:
                await session.delete(old_row)
        await session.commit()

    # The map palette was once a boolean `app.lightMapTheme`; it is now
    # `app.mapTheme`. Carry an old choice across before the default
    # ("dark") is seeded below, which would otherwise flip a light-map install.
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

    # Land's online APRS server was stored blank for "the default rotation";
    # it now holds the address itself, as AIR's Data Source holds its
    # URL, so the field and the config file show what is actually used.
    async with AsyncSessionLocal() as session:
        blank_server_row = (
            await session.execute(
                select(UserSettings).where(
                    UserSettings.namespace == "land",
                    UserSettings.key == "aprsIsServer",
                    UserSettings.value == json.dumps(""),
                )
            )
        ).scalar_one_or_none()
        if blank_server_row is not None:
            from backend.platform.aprs_is_settings import DEFAULT_APRS_IS_SERVER

            blank_server_row.value = json.dumps(DEFAULT_APRS_IS_SERVER)
            await session.commit()

    await _migrate_retired_setting_values()

    await _migrate_renamed_settings()

    # Remove stale rows seeded by earlier versions.
    #   land: no built-in default URLs; users must configure them. (sea now
    #   ships a default — the AISStream endpoint — so its keys are seeded, not
    #   purged.)
    # sdr.groups is intentionally NOT purged here: it is the live {name, slug}
    # catalogue, owned by the sdr_frequency_groups table and rewritten by
    # sentinel_sdr.database.sync_sdr_groups_to_config. Deleting it each boot
    # would drop user renames until the next frequency/group mutation re-synced it.
    #   sdr/space.offlineSource: pre-offgridSource spelling, no longer read.
    #   sdr.initialGroups: old {name,color} list, superseded by the
    #     code-maintained sdr.groups {name,slug} catalogue.
    #   sdr.autoCenter: renamed to sdr.autoCenterWaterfallOnTune; drop the old
    #     row so it doesn't linger in the persisted config snapshot.
    _OBSOLETE_KEYS = [
        ("space", "offgridSource"),
        ("space", "offlineSource"),
        ("sdr", "offlineSource"),
        ("sdr", "initialGroups"),
        ("sdr", "autoCenter"),
        ("land", "onlineUrl"),
        ("land", "offgridSource"),
        # Land has no feed URL: online it reads APRS-IS (land.aprsIsServer),
        # off grid the APRS sidecar. Its land.sourceOverride is real again.
        ("land", "onlineDataSourceURL"),
        ("land", "offgridDataSourceURL"),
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

    await _seed_land_source_from_existing_install()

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
