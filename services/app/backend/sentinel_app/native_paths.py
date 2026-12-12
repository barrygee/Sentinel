"""Where a native Sentinel keeps its config, data and logs on each OS (ADR 0009).

| | Linux (systemd, user `sentinel`) | macOS (launchd, the installing user) |
|---|---|---|
| Config | `/etc/sentinel/sentinel.env` | `~/Library/Application Support/Sentinel/sentinel.env` |
| Data | `/var/lib/sentinel/` | `~/Library/Application Support/Sentinel/` |
| Logs | journald (no log folder) | `~/Library/Logs/Sentinel/` |

`SENTINEL_DATA_DIRECTORY` and `SENTINEL_ENV_FILE` move them, for a dev data
folder, a test, or an install that keeps its data elsewhere. Nothing here
imports `backend`: the launcher works these paths out before the app's
settings are read.
"""

from __future__ import annotations

import os
import sys
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

ENV_FILE_NAME = "sentinel.env"
DATABASE_FILE_NAME = "sentinel.db"
LIVE_CONFIG_FILE_NAME = "sentinel_config.json"

# Environment variables that move the folders, read before anything else.
DATA_DIRECTORY_VARIABLE = "SENTINEL_DATA_DIRECTORY"
ENV_FILE_VARIABLE = "SENTINEL_ENV_FILE"

LINUX_CONFIG_DIRECTORY = Path("/etc/sentinel")
LINUX_DATA_DIRECTORY = Path("/var/lib/sentinel")
MACOS_APPLICATION_FOLDER = Path("Library") / "Application Support" / "Sentinel"
MACOS_LOG_FOLDER = Path("Library") / "Logs" / "Sentinel"


class UnsupportedPlatformError(RuntimeError):
    """Native Sentinel runs on Linux and macOS only."""


@dataclass(frozen=True)
class NativeAppPaths:
    """Every file and folder the native main app uses.

    Only `env_file`, `data_directory` and `log_directory` are chosen; the rest
    sit inside the data folder, so one folder holds everything to back up.
    """

    env_file: Path
    data_directory: Path
    # None where the service manager keeps the logs (journald on Linux).
    log_directory: Path | None

    @property
    def database(self) -> Path:
        return self.data_directory / DATABASE_FILE_NAME

    @property
    def config_directory(self) -> Path:
        """The live settings file's folder (`./config` under Docker)."""
        return self.data_directory / "config"

    @property
    def live_config_file(self) -> Path:
        return self.config_directory / LIVE_CONFIG_FILE_NAME

    @property
    def tiles_directory(self) -> Path:
        return self.data_directory / "tiles"

    @property
    def recordings_directory(self) -> Path:
        return self.data_directory / "recordings"

    @property
    def data_files_directory(self) -> Path:
        """Where the app writes the data files edited in it (`SENTINEL_DATA_FILES_DIR`); the checkout's
        `backend/data` copies are read until then."""
        return self.data_directory / "data-files"

    @property
    def credentials_directory(self) -> Path:
        """The native credentials (`backend/scripts/native_credentials.py`'s layout), 0700."""
        return self.data_directory / "credentials"

    def writable_directories(self) -> tuple[Path, ...]:
        """The folders the app writes to, created before it starts.

        `iq-captures/` (beside the database) and `data-files/` are made by
        their own code when first needed, so they are not listed.
        """
        directories = (
            self.data_directory,
            self.config_directory,
            self.tiles_directory,
            self.recordings_directory,
        )
        return directories if self.log_directory is None else (*directories, self.log_directory)


def default_paths(platform_name: str, home: Path) -> NativeAppPaths:
    """The standard paths for `platform_name` (`sys.platform`'s value).

    Raises:
        UnsupportedPlatformError: not Linux or macOS.
    """
    if platform_name.startswith("linux"):
        return NativeAppPaths(
            env_file=LINUX_CONFIG_DIRECTORY / ENV_FILE_NAME,
            data_directory=LINUX_DATA_DIRECTORY,
            log_directory=None,
        )
    if platform_name == "darwin":
        application_folder = home / MACOS_APPLICATION_FOLDER
        return NativeAppPaths(
            env_file=application_folder / ENV_FILE_NAME,
            data_directory=application_folder,
            log_directory=home / MACOS_LOG_FOLDER,
        )
    raise UnsupportedPlatformError(f"native Sentinel runs on Linux and macOS, not {platform_name!r}")


def native_app_paths(
    environment: Mapping[str, str] = os.environ,
    platform_name: str = sys.platform,
    home: Path | None = None,
) -> NativeAppPaths:
    """This machine's paths: the OS defaults, moved by `SENTINEL_DATA_DIRECTORY` / `SENTINEL_ENV_FILE`.

    A moved data folder brings its own `sentinel.env` unless `SENTINEL_ENV_FILE`
    also says where it is, so a dev or test data folder never picks up the
    installed config.
    """
    defaults = default_paths(platform_name, home or Path.home())
    data_directory_override = environment.get(DATA_DIRECTORY_VARIABLE, "").strip()
    env_file_override = environment.get(ENV_FILE_VARIABLE, "").strip()
    data_directory = Path(data_directory_override).expanduser().resolve() if data_directory_override else None
    if env_file_override:
        env_file = Path(env_file_override).expanduser().resolve()
    elif data_directory is not None:
        env_file = data_directory / ENV_FILE_NAME
    else:
        env_file = defaults.env_file
    return NativeAppPaths(
        env_file=env_file,
        data_directory=data_directory or defaults.data_directory,
        log_directory=defaults.log_directory,
    )
