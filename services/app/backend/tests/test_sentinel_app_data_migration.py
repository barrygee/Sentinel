"""Moving an older install's data into the checkout (`sentinel_app.service_control.data_migration`).

Every folder is a real temporary one: the old OS locations and the checkout are
both made under the test's folder.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from sentinel_app.native_paths import LegacyPaths, NativeAppPaths
from sentinel_app.service_control.data_migration import (
    leftover_legacy_data,
    legacy_data_to_move,
    move_legacy_data,
)


@pytest.fixture
def checkout(tmp_path: Path) -> Path:
    folder = tmp_path / "Sentinel"
    folder.mkdir()
    return folder


def linux_paths(checkout: Path) -> NativeAppPaths:
    return NativeAppPaths(checkout / "sentinel.env", checkout / "data", None)


def macos_paths(checkout: Path) -> NativeAppPaths:
    return NativeAppPaths(checkout / "sentinel.env", checkout / "data", checkout / "logs")


def linux_legacy(root: Path) -> LegacyPaths:
    return LegacyPaths(root / "var/lib/sentinel", root / "etc/sentinel/sentinel.env", None)


def macos_legacy(root: Path) -> LegacyPaths:
    application_folder = root / "Library/Application Support/Sentinel"
    return LegacyPaths(application_folder, application_folder / "sentinel.env", root / "Library/Logs/Sentinel")


def fill_legacy_data(legacy: LegacyPaths) -> None:
    """An older install's data: a database, SDR Manager's database (with its console password) and settings."""
    (legacy.data_directory / "sdr-manager-local").mkdir(parents=True)
    (legacy.data_directory / "sentinel.db").write_text("database")
    (legacy.data_directory / "sdr-manager-local" / "sdr-manager-local.db").write_text("password")
    legacy.env_file.parent.mkdir(parents=True, exist_ok=True)
    legacy.env_file.write_text("SENTINEL_WEB_HOSTNAMES=sentinel.local\n")


class TestLegacyDataToMove:
    def test_an_old_data_folder_and_no_data_in_the_checkout(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)

        assert legacy_data_to_move(linux_paths(checkout), legacy)

    def test_an_empty_data_folder_in_the_checkout_still_takes_it(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        (checkout / "data").mkdir()

        assert legacy_data_to_move(linux_paths(checkout), legacy)

    def test_not_when_the_checkout_already_has_data(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        (checkout / "data").mkdir()
        (checkout / "data" / "sentinel.db").write_text("newer")

        assert not legacy_data_to_move(linux_paths(checkout), legacy)

    def test_not_without_an_old_data_folder(self, tmp_path: Path, checkout: Path) -> None:
        assert not legacy_data_to_move(linux_paths(checkout), linux_legacy(tmp_path))

    def test_not_when_the_old_data_folder_is_empty(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        legacy.data_directory.mkdir(parents=True)

        assert not legacy_data_to_move(linux_paths(checkout), legacy)

    def test_not_when_the_data_folder_in_use_is_the_old_one(self, tmp_path: Path) -> None:
        # SENTINEL_DATA_DIRECTORY=/var/lib/sentinel keeps the data where it was.
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        paths = NativeAppPaths(legacy.env_file, legacy.data_directory, None)

        assert not legacy_data_to_move(paths, legacy)


class TestMoveLegacyData:
    def test_linux_moves_the_data_folder_and_sentinel_env_and_removes_the_emptied_folders(
        self, tmp_path: Path, checkout: Path
    ) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        paths = linux_paths(checkout)

        moves = move_legacy_data(paths, legacy)

        assert moves == [
            f"moved {legacy.data_directory} to {paths.data_directory}",
            f"moved {legacy.env_file} to {paths.env_file}",
        ]
        assert (paths.data_directory / "sentinel.db").read_text() == "database"
        assert (paths.data_directory / "sdr-manager-local" / "sdr-manager-local.db").read_text() == "password"
        assert paths.env_file.read_text() == "SENTINEL_WEB_HOSTNAMES=sentinel.local\n"
        # Moved, not copied: nothing is left to be picked up again.
        assert not legacy.data_directory.exists()
        assert not legacy.env_file.parent.exists()

    def test_into_an_empty_data_folder_that_already_exists(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        paths = linux_paths(checkout)
        paths.data_directory.mkdir()

        move_legacy_data(paths, legacy)

        assert (paths.data_directory / "sentinel.db").read_text() == "database"

    def test_a_sentinel_env_already_in_the_checkout_is_kept_and_the_old_one_left(
        self, tmp_path: Path, checkout: Path
    ) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        paths = linux_paths(checkout)
        paths.env_file.write_text("SENTINEL_MODE=full\n")

        moves = move_legacy_data(paths, legacy)

        assert moves == [f"moved {legacy.data_directory} to {paths.data_directory}"]
        assert paths.env_file.read_text() == "SENTINEL_MODE=full\n"
        assert legacy.env_file.is_file()

    def test_a_config_folder_holding_other_files_is_kept(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        (legacy.env_file.parent / "notes.txt").write_text("mine")

        move_legacy_data(linux_paths(checkout), legacy)

        assert (legacy.env_file.parent / "notes.txt").read_text() == "mine"

    def test_macos_moves_the_data_folder_with_sentinel_env_inside_and_the_logs(
        self, tmp_path: Path, checkout: Path
    ) -> None:
        legacy = macos_legacy(tmp_path)
        fill_legacy_data(legacy)
        assert legacy.log_directory is not None
        legacy.log_directory.mkdir(parents=True)
        (legacy.log_directory / "app.log").write_text("started")
        paths = macos_paths(checkout)

        moves = move_legacy_data(paths, legacy)

        assert moves == [
            f"moved {legacy.data_directory} to {paths.data_directory}",
            f"moved {legacy.data_directory / 'sentinel.env'} to {paths.env_file}",
            f"moved {legacy.log_directory} to {paths.log_directory}",
        ]
        # sentinel.env came in with the data folder, then moved beside sentinel.env.example.
        assert paths.env_file.read_text() == "SENTINEL_WEB_HOSTNAMES=sentinel.local\n"
        assert not (paths.data_directory / "sentinel.env").exists()
        assert (checkout / "logs" / "app.log").read_text() == "started"
        assert not legacy.data_directory.exists()
        assert not legacy.log_directory.exists()

    def test_macos_old_logs_never_go_into_a_log_folder_already_in_use(self, tmp_path: Path, checkout: Path) -> None:
        legacy = macos_legacy(tmp_path)
        fill_legacy_data(legacy)
        assert legacy.log_directory is not None
        legacy.log_directory.mkdir(parents=True)
        (legacy.log_directory / "app.log").write_text("old")
        paths = macos_paths(checkout)
        (checkout / "logs").mkdir()
        (checkout / "logs" / "app.log").write_text("new")

        moves = move_legacy_data(paths, legacy)

        assert all("Logs" not in move for move in moves)
        assert (checkout / "logs" / "app.log").read_text() == "new"
        assert (legacy.log_directory / "app.log").read_text() == "old"

    def test_macos_without_old_logs_moves_only_the_data(self, tmp_path: Path, checkout: Path) -> None:
        legacy = macos_legacy(tmp_path)
        fill_legacy_data(legacy)
        paths = macos_paths(checkout)

        moves = move_legacy_data(paths, legacy)

        assert len(moves) == 2
        assert not paths.log_directory or not paths.log_directory.exists()


class TestLeftoverLegacyData:
    def test_names_an_old_data_folder_that_still_holds_something(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)

        assert leftover_legacy_data(linux_paths(checkout), legacy) == legacy.data_directory

    def test_nothing_once_it_has_been_moved(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)
        paths = linux_paths(checkout)
        move_legacy_data(paths, legacy)

        assert leftover_legacy_data(paths, legacy) is None

    def test_nothing_for_an_empty_old_folder(self, tmp_path: Path, checkout: Path) -> None:
        legacy = linux_legacy(tmp_path)
        legacy.data_directory.mkdir(parents=True)

        assert leftover_legacy_data(linux_paths(checkout), legacy) is None

    def test_nothing_when_the_old_folder_is_the_one_in_use(self, tmp_path: Path) -> None:
        legacy = linux_legacy(tmp_path)
        fill_legacy_data(legacy)

        assert leftover_legacy_data(NativeAppPaths(legacy.env_file, legacy.data_directory, None), legacy) is None
