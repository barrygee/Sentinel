"""Merging a Docker install's databases into one native `sentinel.db` (`sentinel_app.database_merge`).

Every test builds real SQLite files shaped like a Docker install's: core's
`sentinel.db` still holding the stale pre-split copies of section tables, and
each section service's own database holding the live ones.
"""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterable
from pathlib import Path

import pytest

from sentinel_app import database_merge
from sentinel_app.database_merge import (
    DatabaseMergeRefused,
    MergeReport,
    ReplacedTable,
    merge_docker_databases,
)

RECORDINGS_SCHEMA = (
    "CREATE TABLE sdr_recordings (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, "
    "directory TEXT NOT NULL DEFAULT '')"
)
HOSTS_SCHEMA = (
    "CREATE TABLE remote_sdr_hosts (id INTEGER PRIMARY KEY AUTOINCREMENT, address TEXT NOT NULL, "
    "port INTEGER NOT NULL, CONSTRAINT uq_remote_sdr_hosts_address_port UNIQUE (address, port))"
)


def build_database(path: Path, statements: Iterable[str]) -> Path:
    """Create a SQLite file at `path` by running `statements` in order."""
    connection = sqlite3.connect(path)
    try:
        for statement in statements:
            connection.execute(statement)
        connection.commit()
    finally:
        connection.close()
    return path


def query(path: Path, sql: str, parameters: tuple[object, ...] = ()) -> list[tuple[object, ...]]:
    """Run `sql` against the file at `path` and return every row."""
    connection = sqlite3.connect(path)
    try:
        return connection.execute(sql, parameters).fetchall()
    finally:
        connection.close()


def schema_names(path: Path, object_type: str) -> set[str]:
    """The names of the `object_type` objects (table, index, trigger) in the file."""
    return {row[0] for row in query(path, "SELECT name FROM sqlite_master WHERE type = ?", (object_type,))}


@pytest.fixture
def core_database(tmp_path: Path) -> Path:
    """Docker's `sentinel.db`: core's own tables plus a stale pre-split copy of Space's `tle_cache`."""
    return build_database(
        tmp_path / "sentinel.db",
        [
            "CREATE TABLE user_settings (id INTEGER PRIMARY KEY, namespace TEXT, key TEXT, value TEXT)",
            "INSERT INTO user_settings (namespace, key, value) VALUES ('app', 'theme', '\"dark\"')",
            "CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, name TEXT)",
            "INSERT INTO tle_cache (name) VALUES ('stale ISS')",
        ],
    )


@pytest.fixture
def space_database(tmp_path: Path) -> Path:
    """Space's own database: the live `tle_cache`, with a column added since the split and an index."""
    return build_database(
        tmp_path / "space.db",
        [
            "CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, name TEXT, epoch TEXT)",
            "CREATE INDEX ix_tle_cache_name ON tle_cache (name)",
            "INSERT INTO tle_cache (name, epoch) VALUES ('ISS', '2026-12-01'), ('HUBBLE', '2026-12-02')",
        ],
    )


class TestMergedTables:
    def test_copies_core_tables_and_replaces_a_stale_copy_with_the_section_schema_and_rows(
        self, tmp_path: Path, core_database: Path, space_database: Path
    ) -> None:
        target = tmp_path / "native" / "sentinel.db"
        target.parent.mkdir()

        report = merge_docker_databases(core_database, [space_database], target)

        assert report == MergeReport(
            target=target,
            replaced_tables={"tle_cache": ReplacedTable(space_database, 2)},
        )
        assert query(target, "SELECT namespace, key, value FROM user_settings") == [("app", "theme", '"dark"')]
        assert query(target, "SELECT name, epoch FROM tle_cache ORDER BY id") == [
            ("ISS", "2026-12-01"),
            ("HUBBLE", "2026-12-02"),
        ]
        assert "ix_tle_cache_name" in schema_names(target, "index")

    def test_an_empty_section_table_still_replaces_the_stale_copy(self, tmp_path: Path, core_database: Path) -> None:
        # The section deleted every row since the split; the stale rows must not come back.
        space = build_database(tmp_path / "space.db", ["CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, name TEXT)"])
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [space], target)

        assert report.replaced_tables == {"tle_cache": ReplacedTable(space, 0)}
        assert query(target, "SELECT count(*) FROM tle_cache") == [(0,)]

    def test_a_table_no_section_holds_keeps_the_core_copy(self, tmp_path: Path, core_database: Path) -> None:
        land = build_database(tmp_path / "land.db", ["CREATE TABLE aprs_station (id INTEGER PRIMARY KEY)"])
        target = tmp_path / "merged.db"

        merge_docker_databases(core_database, [land], target)

        assert query(target, "SELECT name FROM tle_cache") == [("stale ISS",)]
        assert "aprs_station" in schema_names(target, "table")

    def test_with_no_section_databases_the_result_is_a_copy_of_core(self, tmp_path: Path, core_database: Path) -> None:
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [], target)

        assert report.replaced_tables == {}
        assert query(target, "SELECT name FROM tle_cache") == [("stale ISS",)]

    def test_a_section_database_with_no_tables_changes_nothing(self, tmp_path: Path, core_database: Path) -> None:
        # radio.db: the hub has a DB_PATH but no table of its own.
        radio = build_database(tmp_path / "radio.db", ["PRAGMA user_version = 1"])
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [radio], target)

        assert report.replaced_tables == {}

    def test_the_section_with_rows_wins_over_one_whose_copy_is_empty(
        self, tmp_path: Path, core_database: Path, space_database: Path
    ) -> None:
        empty_first = build_database(
            tmp_path / "early.db", ["CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, name TEXT)"]
        )
        empty_last = build_database(
            tmp_path / "late.db", ["CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, name TEXT)"]
        )
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [empty_first, space_database, empty_last], target)

        assert report.replaced_tables["tle_cache"] == ReplacedTable(space_database, 2)
        assert query(target, "SELECT count(*) FROM tle_cache") == [(2,)]

    def test_when_every_copy_is_empty_the_first_section_schema_is_used(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        first = build_database(tmp_path / "first.db", ["CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, first TEXT)"])
        second = build_database(
            tmp_path / "second.db", ["CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, second TEXT)"]
        )
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [first, second], target)

        assert report.replaced_tables["tle_cache"].source == first
        assert [row[1] for row in query(target, "PRAGMA table_info(tle_cache)")] == ["id", "first"]

    def test_tables_referencing_each_other_are_replaced_in_any_order(self, tmp_path: Path, core_database: Path) -> None:
        sdr = build_database(
            tmp_path / "sdr.db",
            [
                "PRAGMA foreign_keys = ON",
                "CREATE TABLE sdr_frequency_groups (id INTEGER PRIMARY KEY, name TEXT)",
                "CREATE TABLE sdr_frequency_group_links (frequency_id INTEGER, "
                "group_id INTEGER REFERENCES sdr_frequency_groups (id) ON DELETE CASCADE)",
                "INSERT INTO sdr_frequency_groups (id, name) VALUES (1, 'Airband')",
                "INSERT INTO sdr_frequency_group_links VALUES (10, 1)",
            ],
        )
        build_database(
            core_database,
            [
                # Stale copies whose parent goes first, which foreign keys would refuse.
                "CREATE TABLE sdr_frequency_groups (id INTEGER PRIMARY KEY, name TEXT)",
                "CREATE TABLE sdr_frequency_group_links (frequency_id INTEGER, "
                "group_id INTEGER REFERENCES sdr_frequency_groups (id))",
                "INSERT INTO sdr_frequency_groups VALUES (1, 'stale')",
                "INSERT INTO sdr_frequency_group_links VALUES (99, 1)",
            ],
        )
        target = tmp_path / "merged.db"

        merge_docker_databases(core_database, [sdr], target)

        assert query(target, "SELECT name FROM sdr_frequency_groups") == [("Airband",)]
        assert query(target, "SELECT frequency_id, group_id FROM sdr_frequency_group_links") == [(10, 1)]
        assert query(target, "PRAGMA foreign_key_check") == []

    def test_triggers_are_copied_after_the_rows_so_they_do_not_fire_on_the_copy(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        sea = build_database(
            tmp_path / "sea.db",
            [
                "CREATE TABLE sea_vessel_cache (mmsi INTEGER PRIMARY KEY, name TEXT)",
                "CREATE TABLE sea_audit (mmsi INTEGER)",
                "INSERT INTO sea_vessel_cache VALUES (235000001, 'BOATY')",
                "CREATE TRIGGER sea_vessel_inserted AFTER INSERT ON sea_vessel_cache "
                "BEGIN INSERT INTO sea_audit VALUES (NEW.mmsi); END",
            ],
        )
        target = tmp_path / "merged.db"

        merge_docker_databases(core_database, [sea], target)

        assert "sea_vessel_inserted" in schema_names(target, "trigger")
        assert query(target, "SELECT count(*) FROM sea_audit") == [(0,)]
        # And it still works on new rows.
        connection = sqlite3.connect(target)
        connection.execute("INSERT INTO sea_vessel_cache VALUES (235000002, 'NEW')")
        connection.commit()
        connection.close()
        assert query(target, "SELECT mmsi FROM sea_audit") == [(235000002,)]

    def test_an_index_of_the_same_name_on_another_core_table_gives_way(
        self, tmp_path: Path, core_database: Path, space_database: Path
    ) -> None:
        build_database(
            core_database,
            [
                "CREATE TABLE unrelated (name TEXT)",
                "CREATE INDEX ix_tle_cache_name ON unrelated (name)",
            ],
        )
        target = tmp_path / "merged.db"

        merge_docker_databases(core_database, [space_database], target)

        assert query(target, "SELECT tbl_name FROM sqlite_master WHERE name = 'ix_tle_cache_name'") == [("tle_cache",)]

    def test_a_table_name_with_a_double_quote_is_copied(self, tmp_path: Path, core_database: Path) -> None:
        odd = build_database(
            tmp_path / "odd.db", ['CREATE TABLE "odd""name" (value TEXT)', 'INSERT INTO "odd""name" VALUES (\'x\')']
        )
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [odd], target)

        assert report.replaced_tables == {'odd"name': ReplacedTable(odd, 1)}
        assert query(target, 'SELECT value FROM "odd""name"') == [("x",)]


class TestAutoincrementCounters:
    def test_the_section_counter_is_carried_over_so_deleted_ids_are_not_reused(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        sdr = build_database(
            tmp_path / "sdr.db",
            [
                RECORDINGS_SCHEMA,
                "INSERT INTO sdr_recordings (name) VALUES ('one'), ('two'), ('three')",
                "DELETE FROM sdr_recordings WHERE id = 3",
            ],
        )
        build_database(
            core_database,
            [
                RECORDINGS_SCHEMA,
                "INSERT INTO sdr_recordings (id, name) VALUES (50, 'stale')",
            ],
        )
        target = tmp_path / "merged.db"

        merge_docker_databases(core_database, [sdr], target)

        assert query(target, "SELECT seq FROM sqlite_sequence WHERE name = 'sdr_recordings'") == [(3,)]
        connection = sqlite3.connect(target)
        new_id = connection.execute("INSERT INTO sdr_recordings (name) VALUES ('four')").lastrowid
        connection.commit()
        connection.close()
        assert new_id == 4

    def test_an_autoincrement_table_that_never_had_a_row_has_no_counter(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        # sqlite_sequence exists (another table used it) but holds nothing for this one.
        sdr = build_database(
            tmp_path / "sdr.db",
            [
                RECORDINGS_SCHEMA,
                "CREATE TABLE sdr_search_ranges (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT)",
                "INSERT INTO sdr_search_ranges (name) VALUES ('Airband')",
            ],
        )
        target = tmp_path / "merged.db"

        merge_docker_databases(core_database, [sdr], target)

        assert query(target, "SELECT seq FROM sqlite_sequence WHERE name = 'sdr_search_ranges'") == [(1,)]
        # SQLite may write a 0 counter for the empty table itself; either way ids start at 1.
        connection = sqlite3.connect(target)
        new_id = connection.execute("INSERT INTO sdr_recordings (name) VALUES ('first')").lastrowid
        connection.commit()
        connection.close()
        assert new_id == 1


class TestRefusals:
    def test_two_sections_with_rows_in_the_same_table_are_refused_and_nothing_is_written(
        self, tmp_path: Path, core_database: Path, space_database: Path
    ) -> None:
        other = build_database(
            tmp_path / "other.db",
            ["CREATE TABLE tle_cache (id INTEGER PRIMARY KEY, name TEXT)", "INSERT INTO tle_cache (name) VALUES ('X')"],
        )
        target = tmp_path / "merged.db"

        with pytest.raises(DatabaseMergeRefused, match=r"both space\.db and other\.db have rows in tle_cache"):
            merge_docker_databases(core_database, [space_database, other], target)

        assert not target.exists()
        assert not (tmp_path / "merged.db.part").exists()

    def test_a_missing_source_is_refused(self, tmp_path: Path, core_database: Path) -> None:
        with pytest.raises(DatabaseMergeRefused, match="air.db does not exist"):
            merge_docker_databases(core_database, [tmp_path / "air.db"], tmp_path / "merged.db")

    def test_a_missing_core_database_is_refused(self, tmp_path: Path) -> None:
        with pytest.raises(DatabaseMergeRefused, match="sentinel.db does not exist"):
            merge_docker_databases(tmp_path / "sentinel.db", [], tmp_path / "merged.db")

    def test_a_file_that_is_not_a_database_is_refused(self, tmp_path: Path, core_database: Path) -> None:
        not_a_database = tmp_path / "sea.db"
        not_a_database.write_text("this is not SQLite\n" * 20)

        with pytest.raises(DatabaseMergeRefused, match="sea.db is not a readable SQLite database"):
            merge_docker_databases(core_database, [not_a_database], tmp_path / "merged.db")

        assert not (tmp_path / "merged.db").exists()

    def test_a_core_file_that_is_not_a_database_is_refused_and_leaves_nothing(self, tmp_path: Path) -> None:
        core = tmp_path / "sentinel.db"
        core.write_text("not SQLite either\n" * 20)

        with pytest.raises(DatabaseMergeRefused, match="sentinel.db is not a readable SQLite database"):
            merge_docker_databases(core, [], tmp_path / "merged.db")

        assert sorted(entry.name for entry in tmp_path.iterdir()) == ["sentinel.db"]

    def test_the_same_database_twice_is_refused(
        self, tmp_path: Path, core_database: Path, space_database: Path
    ) -> None:
        with pytest.raises(DatabaseMergeRefused, match="the same database was given twice"):
            merge_docker_databases(core_database, [space_database, space_database], tmp_path / "merged.db")

    def test_an_existing_target_is_refused_without_overwrite_and_kept(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        target = tmp_path / "merged.db"
        target.write_bytes(b"keep me")

        with pytest.raises(DatabaseMergeRefused, match="already exists"):
            merge_docker_databases(core_database, [], target)

        assert target.read_bytes() == b"keep me"

    def test_an_existing_target_is_replaced_with_overwrite(self, tmp_path: Path, core_database: Path) -> None:
        target = tmp_path / "merged.db"
        target.write_bytes(b"old")

        merge_docker_databases(core_database, [], target, overwrite=True)

        assert query(target, "SELECT key FROM user_settings") == [("theme",)]

    def test_merging_onto_a_source_is_refused_even_with_overwrite(
        self, tmp_path: Path, core_database: Path, space_database: Path
    ) -> None:
        before = space_database.read_bytes()

        with pytest.raises(DatabaseMergeRefused, match="is one of the databases being merged"):
            merge_docker_databases(core_database, [space_database], space_database, overwrite=True)

        assert space_database.read_bytes() == before

    @pytest.mark.parametrize(
        "moves",
        [{"recordings": "/var/lib/sentinel/recordings"}, {"/recordings": "relative/recordings"}],
        ids=["old folder relative", "new folder relative"],
    )
    def test_a_recording_move_that_is_not_an_absolute_path_is_refused(
        self, tmp_path: Path, core_database: Path, moves: dict[str, str]
    ) -> None:
        with pytest.raises(DatabaseMergeRefused, match="is not an absolute path"):
            merge_docker_databases(core_database, [], tmp_path / "merged.db", recording_directory_moves=moves)

        assert not (tmp_path / "merged.db").exists()

    def test_a_row_count_that_comes_out_wrong_is_refused_and_leaves_nothing(
        self, tmp_path: Path, core_database: Path, space_database: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        real_replace_table = database_merge._replace_table

        def replace_and_misreport(connection: sqlite3.Connection, table: str) -> int:
            return real_replace_table(connection, table) + 1

        monkeypatch.setattr(database_merge, "_replace_table", replace_and_misreport)
        target = tmp_path / "merged.db"

        with pytest.raises(DatabaseMergeRefused, match="tle_cache has 2 rows after the merge, but space.db has 3"):
            merge_docker_databases(core_database, [space_database], target)

        assert not target.exists()
        assert not (tmp_path / "merged.db.part").exists()

    def test_a_failure_while_replacing_rolls_back_and_leaves_nothing(
        self, tmp_path: Path, core_database: Path, space_database: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def fail(connection: sqlite3.Connection, table: str) -> int:
            raise sqlite3.OperationalError("disk I/O error")

        monkeypatch.setattr(database_merge, "_replace_table", fail)
        target = tmp_path / "merged.db"

        with pytest.raises(sqlite3.OperationalError, match="disk I/O error"):
            merge_docker_databases(core_database, [space_database], target)

        assert not target.exists()
        assert not (tmp_path / "merged.db.part").exists()

    def test_a_leftover_partial_file_from_an_earlier_run_is_replaced(self, tmp_path: Path, core_database: Path) -> None:
        (tmp_path / "merged.db.part").write_bytes(b"half a database")
        target = tmp_path / "merged.db"

        merge_docker_databases(core_database, [], target)

        assert query(target, "SELECT key FROM user_settings") == [("theme",)]
        assert not (tmp_path / "merged.db.part").exists()


class TestSourcesStayUntouched:
    def test_no_source_file_changes(self, tmp_path: Path, core_database: Path, space_database: Path) -> None:
        before = {path: path.read_bytes() for path in (core_database, space_database)}

        merge_docker_databases(core_database, [space_database], tmp_path / "merged.db")

        assert {path: path.read_bytes() for path in before} == before

    def test_rows_still_in_the_core_write_ahead_log_are_copied(self, tmp_path: Path) -> None:
        # A volume pulled out while the app ran: the newest rows are only in sentinel.db-wal.
        core = tmp_path / "sentinel.db"
        writer = sqlite3.connect(core)
        writer.execute("PRAGMA journal_mode = WAL")
        writer.execute("PRAGMA wal_autocheckpoint = 0")
        writer.execute("CREATE TABLE user_settings (key TEXT)")
        writer.execute("INSERT INTO user_settings VALUES ('only in the log')")
        writer.commit()
        try:
            assert (tmp_path / "sentinel.db-wal").stat().st_size > 0
            target = tmp_path / "merged.db"

            merge_docker_databases(core, [], target)

            assert query(target, "SELECT key FROM user_settings") == [("only in the log",)]
        finally:
            writer.close()


class TestRecordingFolders:
    @pytest.fixture
    def sdr_database(self, tmp_path: Path) -> Path:
        return build_database(
            tmp_path / "sdr.db",
            [
                RECORDINGS_SCHEMA,
                "INSERT INTO sdr_recordings (name, directory) VALUES "
                "('legacy', ''), ('volume', '/recordings'), ('nested', '/recordings/2026/12'), "
                "('lookalike', '/recordings-old'), ('elsewhere', '/srv/other')",
            ],
        )

    def directories(self, target: Path) -> dict[str, str]:
        return dict(query(target, "SELECT name, directory FROM sdr_recordings"))

    def test_recordings_in_a_moved_folder_or_under_it_move_and_the_rest_stay(
        self, tmp_path: Path, core_database: Path, sdr_database: Path
    ) -> None:
        target = tmp_path / "merged.db"

        report = merge_docker_databases(
            core_database,
            [sdr_database],
            target,
            recording_directory_moves={"/recordings/": "/var/lib/sentinel/recordings/"},
        )

        assert report.recordings_moved == 2
        assert self.directories(target) == {
            "legacy": "",
            "volume": "/var/lib/sentinel/recordings",
            "nested": "/var/lib/sentinel/recordings/2026/12",
            "lookalike": "/recordings-old",
            "elsewhere": "/srv/other",
        }

    def test_the_longest_matching_folder_wins(self, tmp_path: Path, core_database: Path, sdr_database: Path) -> None:
        target = tmp_path / "merged.db"

        merge_docker_databases(
            core_database,
            [sdr_database],
            target,
            recording_directory_moves={"/recordings": "/data/a", "/recordings/2026": "/data/b"},
        )

        assert self.directories(target)["nested"] == "/data/b/12"
        assert self.directories(target)["volume"] == "/data/a"

    def test_no_moves_leaves_every_folder_as_it_was(
        self, tmp_path: Path, core_database: Path, sdr_database: Path
    ) -> None:
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [sdr_database], target)

        assert report.recordings_moved == 0
        assert self.directories(target)["volume"] == "/recordings"

    def test_moves_without_a_recordings_table_do_nothing(self, tmp_path: Path, core_database: Path) -> None:
        report = merge_docker_databases(
            core_database, [], tmp_path / "merged.db", recording_directory_moves={"/recordings": "/data"}
        )

        assert report.recordings_moved == 0

    def test_a_recordings_table_from_before_the_directory_column_is_left_alone(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        old_sdr = build_database(
            tmp_path / "sdr.db",
            [
                "CREATE TABLE sdr_recordings (id INTEGER PRIMARY KEY, name TEXT)",
                "INSERT INTO sdr_recordings (name) VALUES ('old')",
            ],
        )
        target = tmp_path / "merged.db"

        report = merge_docker_databases(
            core_database, [old_sdr], target, recording_directory_moves={"/recordings": "/data"}
        )

        assert report.recordings_moved == 0
        assert query(target, "SELECT name FROM sdr_recordings") == [("old",)]


class TestDockerHostName:
    def test_this_machine_becomes_loopback_in_hosts_radios_and_settings(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        radios = [
            {"host": "host.docker.internal", "port": 1234},
            {"host": "192.168.1.45", "port": 1234},
        ]
        build_database(
            core_database,
            [
                "CREATE TABLE sdr_radios (id INTEGER PRIMARY KEY, host TEXT NOT NULL)",
                "INSERT INTO sdr_radios (host) VALUES ('host.docker.internal'), ('pi.local'), "
                "('my.host.docker.internal.example')",
                f"INSERT INTO user_settings (namespace, key, value) VALUES ('sdr', 'radios', '{json.dumps(radios)}')",
                "INSERT INTO user_settings (namespace, key, value) VALUES "
                "('air', 'offgridUrl', '\"https://host.docker.internal:8000/a?b=host.docker.internal\"')",
            ],
        )
        manager_remote = build_database(
            tmp_path / "sdr-manager-remote.db",
            [
                HOSTS_SCHEMA,
                "INSERT INTO remote_sdr_hosts (address, port) VALUES ('host.docker.internal', 8000), ('10.0.0.5', 8000)",
            ],
        )
        target = tmp_path / "merged.db"

        report = merge_docker_databases(core_database, [manager_remote], target)

        # One remote host, one radio row, two settings.
        assert report.host_names_rewritten == 4
        assert query(target, "SELECT address FROM remote_sdr_hosts ORDER BY id") == [("127.0.0.1",), ("10.0.0.5",)]
        assert query(target, "SELECT host FROM sdr_radios ORDER BY id") == [
            ("127.0.0.1",),
            ("pi.local",),
            # A bare host column changes only when the whole value is Docker's name.
            ("my.host.docker.internal.example",),
        ]
        settings = dict(query(target, "SELECT key, value FROM user_settings"))
        assert json.loads(settings["radios"]) == [
            {"host": "127.0.0.1", "port": 1234},
            {"host": "192.168.1.45", "port": 1234},
        ]
        assert json.loads(settings["offgridUrl"]) == "https://127.0.0.1:8000/a?b=127.0.0.1"
        assert settings["theme"] == '"dark"'

    def test_a_host_already_at_loopback_on_the_same_port_is_refused_and_leaves_nothing(
        self, tmp_path: Path, core_database: Path
    ) -> None:
        manager_remote = build_database(
            tmp_path / "sdr-manager-remote.db",
            [
                HOSTS_SCHEMA,
                "INSERT INTO remote_sdr_hosts (address, port) VALUES ('host.docker.internal', 8000), ('127.0.0.1', 8000)",
            ],
        )
        target = tmp_path / "merged.db"

        with pytest.raises(DatabaseMergeRefused, match="would duplicate a row already at 127.0.0.1"):
            merge_docker_databases(core_database, [manager_remote], target)

        assert not target.exists()
        assert not (tmp_path / "merged.db.part").exists()

    def test_databases_without_any_host_table_rewrite_nothing(self, tmp_path: Path) -> None:
        core = build_database(tmp_path / "sentinel.db", ["CREATE TABLE air_messages (id INTEGER PRIMARY KEY)"])

        report = merge_docker_databases(core, [], tmp_path / "merged.db")

        assert report.host_names_rewritten == 0
