"""Where the native main app keeps its config, data and logs (`sentinel_app.native_paths`)."""

from __future__ import annotations

from pathlib import Path

import pytest

from sentinel_app.native_paths import (
    LegacyPaths,
    NativeAppPaths,
    UnsupportedPlatformError,
    default_paths,
    installed_checkout,
    legacy_paths,
    native_app_paths,
)

HOME = Path("/Users/operator")
CHECKOUT = Path("/opt/sentinel")


class TestDefaultPaths:
    def test_linux_keeps_everything_in_the_checkout_and_leaves_logs_to_journald(self) -> None:
        paths = default_paths("linux", CHECKOUT)

        assert paths == NativeAppPaths(
            env_file=CHECKOUT / "sentinel.env",
            data_directory=CHECKOUT / "data",
            log_directory=None,
        )

    def test_any_linux_platform_string_counts_as_linux(self) -> None:
        assert default_paths("linux2", CHECKOUT).log_directory is None

    def test_macos_keeps_its_logs_in_the_checkout_too(self) -> None:
        paths = default_paths("darwin", CHECKOUT)

        assert paths == NativeAppPaths(
            env_file=CHECKOUT / "sentinel.env",
            data_directory=CHECKOUT / "data",
            log_directory=CHECKOUT / "logs",
        )

    def test_the_env_file_is_outside_the_data_folder(self) -> None:
        # On Linux the service account owns data/: a settings file there could be replaced by a process.
        paths = default_paths("linux", CHECKOUT)

        assert paths.data_directory not in paths.env_file.parents

    @pytest.mark.parametrize("platform_name", ["win32", "cygwin", "freebsd14", ""])
    def test_other_platforms_are_refused(self, platform_name: str) -> None:
        with pytest.raises(UnsupportedPlatformError, match="Linux and macOS"):
            default_paths(platform_name, CHECKOUT)


class TestLegacyPaths:
    def test_linux_kept_its_data_in_var_lib_and_its_settings_in_etc(self) -> None:
        assert legacy_paths("linux", HOME) == LegacyPaths(
            data_directory=Path("/var/lib/sentinel"),
            env_file=Path("/etc/sentinel/sentinel.env"),
            log_directory=None,
        )

    def test_macos_kept_everything_in_the_users_library(self) -> None:
        assert legacy_paths("darwin", HOME) == LegacyPaths(
            data_directory=HOME / "Library/Application Support/Sentinel",
            env_file=HOME / "Library/Application Support/Sentinel/sentinel.env",
            log_directory=HOME / "Library/Logs/Sentinel",
        )

    def test_other_platforms_are_refused(self) -> None:
        with pytest.raises(UnsupportedPlatformError):
            legacy_paths("win32", HOME)


class TestInstalledCheckout:
    def test_is_four_folders_above_the_package(self) -> None:
        module_file = Path("/opt/sentinel/services/app/backend/sentinel_app/native_paths.py")

        assert installed_checkout(module_file) == Path("/opt/sentinel").resolve()

    def test_by_default_is_this_checkout(self) -> None:
        assert (installed_checkout() / "backend" / "pyproject.toml").is_file()


class TestFilesInsideTheDataFolder:
    paths = NativeAppPaths(env_file=Path("/etc/s.env"), data_directory=Path("/data"), log_directory=None)

    def test_every_file_and_folder_sits_in_the_data_folder(self) -> None:
        assert self.paths.database == Path("/data/sentinel.db")
        assert self.paths.config_directory == Path("/data/config")
        assert self.paths.live_config_file == Path("/data/config/sentinel_config.json")
        assert self.paths.tiles_directory == Path("/data/tiles")
        assert self.paths.recordings_directory == Path("/data/recordings")
        assert self.paths.credentials_directory == Path("/data/credentials")

    def test_writable_folders_leave_out_a_missing_log_folder(self) -> None:
        assert self.paths.writable_directories() == (
            Path("/data"),
            Path("/data/config"),
            Path("/data/tiles"),
            Path("/data/recordings"),
        )

    def test_writable_folders_include_the_log_folder_when_there_is_one(self) -> None:
        paths = NativeAppPaths(env_file=Path("/e"), data_directory=Path("/data"), log_directory=Path("/logs"))

        assert paths.writable_directories()[-1] == Path("/logs")
        assert len(paths.writable_directories()) == 5


class TestNativeAppPaths:
    def test_no_override_gives_the_platform_defaults(self) -> None:
        assert native_app_paths({}, "linux", CHECKOUT) == default_paths("linux", CHECKOUT)

    def test_a_moved_data_folder_brings_its_own_env_file(self, tmp_path: Path) -> None:
        paths = native_app_paths({"SENTINEL_DATA_DIRECTORY": str(tmp_path)}, "linux", CHECKOUT)

        assert paths.data_directory == tmp_path.resolve()
        assert paths.env_file == tmp_path.resolve() / "sentinel.env"
        assert paths.log_directory is None

    def test_the_env_file_can_be_moved_on_its_own(self, tmp_path: Path) -> None:
        env_file = tmp_path / "custom.env"

        paths = native_app_paths({"SENTINEL_ENV_FILE": str(env_file)}, "linux", CHECKOUT)

        assert paths.env_file == env_file.resolve()
        assert paths.data_directory == CHECKOUT / "data"

    def test_both_overrides_apply_together(self, tmp_path: Path) -> None:
        environment = {
            "SENTINEL_DATA_DIRECTORY": str(tmp_path / "data"),
            "SENTINEL_ENV_FILE": str(tmp_path / "elsewhere.env"),
        }

        paths = native_app_paths(environment, "darwin", CHECKOUT)

        assert paths.data_directory == (tmp_path / "data").resolve()
        assert paths.env_file == (tmp_path / "elsewhere.env").resolve()
        # The log folder stays the checkout's.
        assert paths.log_directory == CHECKOUT / "logs"

    def test_blank_overrides_are_ignored(self) -> None:
        environment = {"SENTINEL_DATA_DIRECTORY": "  ", "SENTINEL_ENV_FILE": ""}

        assert native_app_paths(environment, "linux", CHECKOUT) == default_paths("linux", CHECKOUT)

    def test_overrides_expand_the_home_folder(self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
        monkeypatch.setenv("HOME", str(tmp_path))

        paths = native_app_paths({"SENTINEL_DATA_DIRECTORY": "~/sentinel-dev"}, "linux", CHECKOUT)

        assert paths.data_directory == (tmp_path / "sentinel-dev").resolve()

    def test_without_a_checkout_argument_it_uses_this_checkout(self) -> None:
        assert native_app_paths({}, "darwin").data_directory == installed_checkout() / "data"

    def test_an_unsupported_platform_is_refused_even_with_overrides(self, tmp_path: Path) -> None:
        with pytest.raises(UnsupportedPlatformError):
            native_app_paths({"SENTINEL_DATA_DIRECTORY": str(tmp_path)}, "win32", CHECKOUT)
