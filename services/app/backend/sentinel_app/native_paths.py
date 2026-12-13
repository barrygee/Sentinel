"""Where a native Sentinel keeps its config, data and logs (ADR 0009).

Everything lives in the checkout Sentinel is installed from, so deleting that
folder leaves nothing of Sentinel's behind but its service files:

| | Linux (systemd, user `sentinel`) | macOS (launchd, the installing user) |
|---|---|---|
| Config | `<checkout>/sentinel.env` | `<checkout>/sentinel.env` |
| Data | `<checkout>/data/` | `<checkout>/data/` |
| Logs | journald (no log folder) | `<checkout>/logs/` |

All three are git-ignored. `sentinel.env` sits beside `sentinel.env.example`,
not in `data/`: on Linux the service account owns `data/` and could replace
any file in it, but not one in the checkout, so a process can't rewrite its
own settings. Sentinel used to keep them in the OS's own
places (`LegacyPaths`); `sentinel install` moves an old install's data in.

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

# The checkout's folders (both in .gitignore).
DATA_FOLDER_NAME = "data"
LOG_FOLDER_NAME = "logs"

# Where Sentinel kept them before they moved into the checkout.
LEGACY_LINUX_CONFIG_DIRECTORY = Path("/etc/sentinel")
LEGACY_LINUX_DATA_DIRECTORY = Path("/var/lib/sentinel")
LEGACY_MACOS_APPLICATION_FOLDER = Path("Library") / "Application Support" / "Sentinel"
LEGACY_MACOS_LOG_FOLDER = Path("Library") / "Logs" / "Sentinel"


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
        """The live settings file's folder."""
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


@dataclass(frozen=True)
class LegacyPaths:
    """Where an install made before the data moved into the checkout kept it: the OS's own places."""

    data_directory: Path
    # Outside the data folder on Linux (`/etc/sentinel/`), inside it on macOS.
    env_file: Path
    # None on Linux, where journald keeps the logs.
    log_directory: Path | None


def installed_checkout(module_file: Path = Path(__file__)) -> Path:
    """The checkout this package is installed from (editable, from `services/app/backend/`): four folders up."""
    return module_file.resolve().parent.parents[3]


def _require_supported(platform_name: str) -> bool:
    """Whether `platform_name` is Linux (True) or macOS (False).

    Raises:
        UnsupportedPlatformError: neither.
    """
    if platform_name.startswith("linux"):
        return True
    if platform_name == "darwin":
        return False
    raise UnsupportedPlatformError(f"native Sentinel runs on Linux and macOS, not {platform_name!r}")


def default_paths(platform_name: str, checkout: Path) -> NativeAppPaths:
    """The standard paths for `platform_name` (`sys.platform`'s value): all inside `checkout`.

    Raises:
        UnsupportedPlatformError: not Linux or macOS.
    """
    is_linux = _require_supported(platform_name)
    return NativeAppPaths(
        env_file=checkout / ENV_FILE_NAME,
        data_directory=checkout / DATA_FOLDER_NAME,
        log_directory=None if is_linux else checkout / LOG_FOLDER_NAME,
    )


def legacy_paths(platform_name: str, home: Path) -> LegacyPaths:
    """Where an older install kept its data on `platform_name`, for `sentinel install` to move it in.

    Raises:
        UnsupportedPlatformError: not Linux or macOS.
    """
    if _require_supported(platform_name):
        return LegacyPaths(
            data_directory=LEGACY_LINUX_DATA_DIRECTORY,
            env_file=LEGACY_LINUX_CONFIG_DIRECTORY / ENV_FILE_NAME,
            log_directory=None,
        )
    application_folder = home / LEGACY_MACOS_APPLICATION_FOLDER
    return LegacyPaths(
        data_directory=application_folder,
        env_file=application_folder / ENV_FILE_NAME,
        log_directory=home / LEGACY_MACOS_LOG_FOLDER,
    )


def native_app_paths(
    environment: Mapping[str, str] = os.environ,
    platform_name: str = sys.platform,
    checkout: Path | None = None,
) -> NativeAppPaths:
    """This machine's paths: the OS defaults, moved by `SENTINEL_DATA_DIRECTORY` / `SENTINEL_ENV_FILE`.

    A moved data folder brings its own `sentinel.env` unless `SENTINEL_ENV_FILE`
    also says where it is, so a dev or test data folder never picks up the
    installed config.
    """
    defaults = default_paths(platform_name, checkout or installed_checkout())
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
