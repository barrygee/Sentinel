"""Merging a Docker install's databases into the native app's one `sentinel.db` (ADR 0009, plan task 4.1).

Under Docker, core keeps `sentinel.db` and each section service keeps its own
database (`space.db`, `land.db`, `air.db`, `sea.db`, `radio.db`, `sdr.db`,
`sdr-manager-remote.db`). The native app is one process with one engine, so
`sentinel import-docker` (task 4.2) folds them into one file with
`merge_docker_databases`:

1. Copy `sentinel.db` (SQLite's backup API, so a `-wal` file beside it is read too).
2. For each section database, **drop and replace** every table it holds. Before
   the split, those tables lived in `sentinel.db`, and its copies are still
   there, frozen at the day each section moved out. Keeping them (as
   `create_all` would, since it never touches an existing table) would bring
   back months-old data, so the section's copy always wins, schema included.
   A table that no section database holds keeps `sentinel.db`'s copy: there is
   nowhere newer to take it from.
3. Refuse when two section databases both have rows for the same table: there
   is no telling which is right, and guessing would lose the other's rows.
4. Rewrite what only made sense inside Docker: each recording's folder
   (`sdr_recordings.directory`, by the moves the caller gives) and the name
   containers reached this machine by, `host.docker.internal`, which becomes
   `127.0.0.1`.

Nothing is written to the sources (they are opened read-only), and the result
is built beside the target and moved into place only once it is complete and
every table's row count has been checked, so a failed merge leaves no
half-written database behind.

Pure `sqlite3`: this module never imports `backend`, so it works on files from
any release without loading the app's models.
"""

from __future__ import annotations

import os
import sqlite3
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path, PurePosixPath

DOCKER_HOST_NAME = "host.docker.internal"
"""How containers reached the machine they ran on (compose's `host-gateway`)."""

NATIVE_HOST_ADDRESS = "127.0.0.1"
"""What a native process dials for the same machine."""

RECORDINGS_TABLE = "sdr_recordings"
RECORDINGS_DIRECTORY_COLUMN = "directory"

# Columns that hold a bare host name: rewritten only when the whole value is
# Docker's name for this machine. (table, column).
HOST_COLUMNS: tuple[tuple[str, str], ...] = (
    # sdr-manager-remote's "This machine" row, and any host the operator added by that name.
    ("remote_sdr_hosts", "address"),
    # Core's radio table, kept from before radios became a setting.
    ("sdr_radios", "host"),
)

# Columns that hold JSON text in which the name can appear anywhere (a radio's
# host inside `sdr.radios`, a URL inside a source setting). (table, column).
JSON_TEXT_COLUMNS: tuple[tuple[str, str], ...] = (("user_settings", "value"),)

PARTIAL_SUFFIX = ".part"


class DatabaseMergeRefused(Exception):
    """The databases can't be merged safely; the message says why, and nothing was written."""


@dataclass(frozen=True)
class ReplacedTable:
    """A table taken from a section database: where it came from and how many rows it holds."""

    source: Path
    row_count: int


@dataclass(frozen=True)
class MergeReport:
    """What `merge_docker_databases` did, for import-docker to print."""

    target: Path
    replaced_tables: Mapping[str, ReplacedTable] = field(default_factory=dict)
    """Every table taken from a section database, by name."""
    recordings_moved: int = 0
    """Recordings whose `directory` was rewritten."""
    host_names_rewritten: int = 0
    """Rows in which `host.docker.internal` became `127.0.0.1`."""


def merge_docker_databases(
    core_database: Path,
    section_databases: Sequence[Path],
    target: Path,
    *,
    recording_directory_moves: Mapping[str, str] | None = None,
    overwrite: bool = False,
) -> MergeReport:
    """Merge Docker's core and section databases into one native `sentinel.db` at `target`.

    Args:
        core_database: Docker's `sentinel.db`, copied as the base.
        section_databases: each section service's database. A table found in
            more than one of them is taken from the one that has rows.
        target: where the merged database is written.
        recording_directory_moves: old folder → new folder for
            `sdr_recordings.directory`, as absolute POSIX paths (e.g.
            `{"/recordings": "/var/lib/sentinel/recordings"}`). A recording
            saved in a folder or anywhere under it moves; `""` (the legacy
            `recordings/` beside the database) and folders not listed stay as
            they are.
        overwrite: replace an existing `target`; refused otherwise.

    Returns:
        A `MergeReport` of the tables replaced and the rows rewritten.

    Raises:
        DatabaseMergeRefused: a source is missing or not a database, the target
            exists without `overwrite`, two section databases have rows for the
            same table, a move is not an absolute path, a rewrite would collide
            with an existing row, or a row count came out wrong.
    """
    moves = _validated_moves(recording_directory_moves or {})
    sources = [core_database, *section_databases]
    for source in sources:
        if not source.is_file():
            raise DatabaseMergeRefused(f"{source} does not exist")
    if len({source.resolve() for source in sources}) != len(sources):
        raise DatabaseMergeRefused("the same database was given twice")
    if target.exists() and not overwrite:
        raise DatabaseMergeRefused(f"{target} already exists")
    if target.resolve() in {source.resolve() for source in sources}:
        raise DatabaseMergeRefused(f"{target} is one of the databases being merged")

    # Decided before anything is written, so a refusal leaves no file behind.
    chosen_sources = _choose_table_sources(section_databases)

    partial = target.with_name(target.name + PARTIAL_SUFFIX)
    partial.unlink(missing_ok=True)
    try:
        _copy_database(core_database, partial)
        report = _merge_into(partial, target, chosen_sources, moves)
        os.replace(partial, target)
    finally:
        partial.unlink(missing_ok=True)
    return report


def _validated_moves(moves: Mapping[str, str]) -> dict[str, str]:
    """The moves with trailing slashes removed; refuses anything but absolute paths."""
    validated: dict[str, str] = {}
    for old_folder, new_folder in moves.items():
        for folder in (old_folder, new_folder):
            if not PurePosixPath(folder).is_absolute():
                raise DatabaseMergeRefused(f"recording folder {folder!r} is not an absolute path")
        validated[str(PurePosixPath(old_folder))] = str(PurePosixPath(new_folder))
    return validated


def _open_read_only(database: Path) -> sqlite3.Connection:
    """A read-only connection, so a merge can never write into Docker's files."""
    try:
        connection = sqlite3.connect(f"{database.resolve().as_uri()}?mode=ro", uri=True)
        # Opening is lazy: this read is what finds a file that isn't a database.
        connection.execute("SELECT count(*) FROM sqlite_master").fetchone()
    except sqlite3.DatabaseError as error:
        raise DatabaseMergeRefused(f"{database} is not a readable SQLite database: {error}") from error
    return connection


def _user_tables(connection: sqlite3.Connection, schema: str = "main") -> list[str]:
    """The database's own tables, without SQLite's internal ones, in creation order."""
    rows = connection.execute(
        f"SELECT name FROM \"{schema}\".sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' "
        "ORDER BY rowid"
    ).fetchall()
    return [row[0] for row in rows]


def _row_count(connection: sqlite3.Connection, schema: str, table: str) -> int:
    return connection.execute(f'SELECT count(*) FROM "{schema}"."{_quoted(table)}"').fetchone()[0]


def _quoted(identifier: str) -> str:
    """An identifier made safe to put between double quotes (table names come from the files)."""
    return identifier.replace('"', '""')


def _choose_table_sources(section_databases: Sequence[Path]) -> dict[str, tuple[Path, int]]:
    """Which section database each table is taken from, with its row count.

    The one with rows wins; when none has rows, the first that holds the table
    (its schema still replaces the stale one). Two with rows is a refusal.
    """
    chosen: dict[str, tuple[Path, int]] = {}
    for database in section_databases:
        connection = _open_read_only(database)
        try:
            for table in _user_tables(connection):
                row_count = _row_count(connection, "main", table)
                earlier = chosen.get(table)
                if earlier is None:
                    chosen[table] = (database, row_count)
                elif row_count and earlier[1]:
                    raise DatabaseMergeRefused(
                        f"both {earlier[0].name} and {database.name} have rows in {table}; "
                        "refusing to guess which to keep"
                    )
                elif row_count:
                    chosen[table] = (database, row_count)
        finally:
            connection.close()
    return chosen


def _copy_database(source: Path, destination: Path) -> None:
    """Copy `source` to `destination` with SQLite's backup API, which reads a `-wal` file too."""
    source_connection = _open_read_only(source)
    destination_connection = sqlite3.connect(destination)
    try:
        source_connection.backup(destination_connection)
    finally:
        destination_connection.close()
        source_connection.close()


def _merge_into(
    database: Path,
    target: Path,
    chosen_sources: Mapping[str, tuple[Path, int]],
    moves: Mapping[str, str],
) -> MergeReport:
    """Replace the chosen tables in `database`, apply the rewrites, and check the counts."""
    # Autocommit mode, so ATTACH (not allowed inside a transaction) and the
    # explicit BEGIN/COMMIT below do what they say. Opened as a URI, because
    # only then does ATTACH read `?mode=ro` on the section files.
    connection = sqlite3.connect(database.resolve().as_uri(), uri=True, isolation_level=None)
    try:
        # The section tables reference each other (SDR's group links); off, so
        # dropping a parent before its children's turn is not refused.
        connection.execute("PRAGMA foreign_keys = OFF")
        replaced: dict[str, ReplacedTable] = {}
        for source in dict.fromkeys(source for source, _ in chosen_sources.values()):
            tables = [table for table, (chosen, _) in chosen_sources.items() if chosen == source]
            connection.execute("ATTACH DATABASE ? AS section", (f"{source.resolve().as_uri()}?mode=ro",))
            try:
                connection.execute("BEGIN")
                for table in tables:
                    replaced[table] = ReplacedTable(source, _replace_table(connection, table))
                connection.execute("COMMIT")
            except BaseException:
                connection.execute("ROLLBACK")
                raise
            finally:
                connection.execute("DETACH DATABASE section")

        connection.execute("BEGIN")
        try:
            recordings_moved = _move_recordings(connection, moves)
            host_names_rewritten = _rewrite_docker_host_name(connection)
            connection.execute("COMMIT")
        except BaseException:
            connection.execute("ROLLBACK")
            raise

        for table, expected in replaced.items():
            actual = _row_count(connection, "main", table)
            if actual != expected.row_count:
                raise DatabaseMergeRefused(
                    f"{table} has {actual} rows after the merge, but {expected.source.name} has {expected.row_count}"
                )
    finally:
        connection.close()
    return MergeReport(
        target=target,
        replaced_tables=replaced,
        recordings_moved=recordings_moved,
        host_names_rewritten=host_names_rewritten,
    )


def _replace_table(connection: sqlite3.Connection, table: str) -> int:
    """Drop `table` from main and recreate it from the attached `section` database: schema, indexes, triggers, rows.

    Returns the number of rows the section's copy holds.
    """
    quoted = _quoted(table)
    connection.execute(f'DROP TABLE IF EXISTS main."{quoted}"')
    schema_rows = connection.execute(
        "SELECT type, name, sql FROM section.sqlite_master WHERE tbl_name = ? AND sql IS NOT NULL ORDER BY rowid",
        (table,),
    ).fetchall()
    for object_type, _name, sql in schema_rows:
        if object_type == "table":
            connection.execute(sql)
    # Rows before indexes (one build, not one update per row) and before
    # triggers, which must not fire on rows that are only being copied.
    connection.execute(f'INSERT INTO main."{quoted}" SELECT * FROM section."{quoted}"')
    for object_type, name, sql in schema_rows:
        if object_type != "table":
            # An index or trigger of the same name left on another of main's
            # tables would make the CREATE fail; the section's copy wins.
            connection.execute(f'DROP {object_type.upper()} IF EXISTS main."{_quoted(name)}"')
            connection.execute(sql)
    _copy_autoincrement_counter(connection, table)
    return _row_count(connection, "section", table)


def _copy_autoincrement_counter(connection: sqlite3.Connection, table: str) -> None:
    """Carry the table's AUTOINCREMENT counter over, so ids of deleted rows are never handed out again."""
    if not _has_table(connection, "section", "sqlite_sequence"):
        return
    counter = connection.execute("SELECT seq FROM section.sqlite_sequence WHERE name = ?", (table,)).fetchone()
    if counter is None:
        return
    # main has sqlite_sequence too: the CREATE of an AUTOINCREMENT table makes it.
    connection.execute("DELETE FROM main.sqlite_sequence WHERE name = ?", (table,))
    connection.execute("INSERT INTO main.sqlite_sequence (name, seq) VALUES (?, ?)", (table, counter[0]))


def _has_table(connection: sqlite3.Connection, schema: str, table: str) -> bool:
    return (
        connection.execute(
            f"SELECT 1 FROM \"{schema}\".sqlite_master WHERE type = 'table' AND name = ?", (table,)
        ).fetchone()
        is not None
    )


def _has_column(connection: sqlite3.Connection, table: str, column: str) -> bool:
    if not _has_table(connection, "main", table):
        return False
    return any(row[1] == column for row in connection.execute(f'PRAGMA main.table_info("{_quoted(table)}")'))


def _move_recordings(connection: sqlite3.Connection, moves: Mapping[str, str]) -> int:
    """Point each recording saved in a moved folder (or under it) at the new folder; returns how many moved."""
    if not moves or not _has_column(connection, RECORDINGS_TABLE, RECORDINGS_DIRECTORY_COLUMN):
        return 0
    moved = 0
    rows = connection.execute(f"SELECT rowid, {RECORDINGS_DIRECTORY_COLUMN} FROM {RECORDINGS_TABLE}").fetchall()
    for row_id, directory in rows:
        new_directory = _moved_directory(directory, moves)
        if new_directory is not None:
            connection.execute(
                f"UPDATE {RECORDINGS_TABLE} SET {RECORDINGS_DIRECTORY_COLUMN} = ? WHERE rowid = ?",
                (new_directory, row_id),
            )
            moved += 1
    return moved


def _moved_directory(directory: str | None, moves: Mapping[str, str]) -> str | None:
    """Where `directory` moves to, or None when no move covers it. The longest matching folder wins."""
    if not directory:
        return None
    path = PurePosixPath(directory)
    for old_folder in sorted(moves, key=len, reverse=True):
        old_path = PurePosixPath(old_folder)
        if path == old_path or old_path in path.parents:
            return str(PurePosixPath(moves[old_folder]) / path.relative_to(old_path))
    return None


def _rewrite_docker_host_name(connection: sqlite3.Connection) -> int:
    """Replace `host.docker.internal` with `127.0.0.1` wherever a host is stored; returns the rows changed."""
    rewritten = 0
    for table, column in HOST_COLUMNS:
        if not _has_column(connection, table, column):
            continue
        try:
            rewritten += connection.execute(
                f'UPDATE "{table}" SET "{column}" = ? WHERE "{column}" = ?', (NATIVE_HOST_ADDRESS, DOCKER_HOST_NAME)
            ).rowcount
        except sqlite3.IntegrityError as error:
            # remote_sdr_hosts is unique on (address, port): a host already
            # added as 127.0.0.1 at the same port is the same machine twice.
            raise DatabaseMergeRefused(
                f"{table}.{column}: changing {DOCKER_HOST_NAME} to {NATIVE_HOST_ADDRESS} would duplicate "
                f"a row already at {NATIVE_HOST_ADDRESS} ({error}); remove one of them first"
            ) from error
    for table, column in JSON_TEXT_COLUMNS:
        if not _has_column(connection, table, column):
            continue
        rewritten += connection.execute(
            f'UPDATE "{table}" SET "{column}" = replace("{column}", ?, ?) WHERE instr("{column}", ?) > 0',
            (DOCKER_HOST_NAME, NATIVE_HOST_ADDRESS, DOCKER_HOST_NAME),
        ).rowcount
    return rewritten
