"""Getting a machine ready for the service manager: folders, `sentinel.env`, credentials and their owner.

`sentinel install` runs this before it writes and starts the units, and
`sentinel start` repeats the folder step. On Linux it runs as root and the
processes run as the `sentinel` user, so everything in the data folder is
handed to that user; `sentinel.env` stays root's, readable by the user's group,
so the processes can read their settings but not change them. On macOS
everything already belongs to the installing user.

The credentials are made here, before anything starts, so SDR Manager (which
refuses to start without its certificate) and the decoders find them on their
first start rather than after the app has made them.
"""

from __future__ import annotations

import grp
import os
import pwd
import subprocess
import sys
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from pathlib import Path

from sentinel_app.launcher import read_env_file
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_units.layout import SDR_MANAGER_LOCAL_DATA_FOLDER

PRIVATE_DIRECTORY_MODE = 0o700
ENV_FILE_MODE = 0o640
"""Root writes `sentinel.env`; the service group reads it. On macOS the owner is the user, so 0640 is private."""
CONFIG_DIRECTORY_MODE = 0o755

STARTER_ENV_FILE = """\
# Sentinel's settings for this machine, read by every Sentinel process at start.
# One NAME=value per line; `sentinel restart` applies a change.
# docs/configuration.md lists every setting. For example, the names browsers
# open this machine by, so its HTTPS certificate covers them:
# SENTINEL_WEB_HOSTNAMES=sentinel.local,192.168.1.20
"""


class InstallationError(RuntimeError):
    """A step `sentinel install` can't take; the message says what to do."""


@dataclass(frozen=True)
class ServiceOwner:
    """The account every process runs as on Linux: names for the units, ids for `chown`."""

    user: str
    group: str
    user_id: int
    group_id: int


def find_service_owner(user: str, group: str) -> ServiceOwner:
    """Look the account up.

    Raises:
        InstallationError: the user or group does not exist.
    """
    try:
        user_id = pwd.getpwnam(user).pw_uid
    except KeyError:
        raise InstallationError(
            f"the user {user!r} does not exist: install.sh creates it, or pass --user with an existing one"
        ) from None
    try:
        group_id = grp.getgrnam(group).gr_gid
    except KeyError:
        raise InstallationError(f"the group {group!r} does not exist") from None
    return ServiceOwner(user, group, user_id, group_id)


def sdr_manager_local_directory(paths: NativeAppPaths) -> Path:
    """SDR Manager's own folder. Its systemd unit may write only there (`ReadWritePaths=`), and systemd refuses to
    start a unit whose writable path is missing (226/NAMESPACE), so it must exist before the unit starts."""
    return paths.data_directory / SDR_MANAGER_LOCAL_DATA_FOLDER


def _hand_over(path: Path, owner: ServiceOwner | None) -> None:
    if owner is not None:
        os.chown(path, owner.user_id, owner.group_id)


def create_data_folders(paths: NativeAppPaths, owner: ServiceOwner | None) -> None:
    """Make every folder the processes write to, handed to `owner` (Linux) or left with this user (macOS).

    The data folder itself is 0700: it holds the database and the credentials.
    """
    for directory in (*paths.writable_directories(), sdr_manager_local_directory(paths)):
        directory.mkdir(parents=True, exist_ok=True)
        _hand_over(directory, owner)
    paths.data_directory.chmod(PRIVATE_DIRECTORY_MODE)


def hand_over_data_folder(paths: NativeAppPaths, owner: ServiceOwner | None) -> None:
    """Give `owner` everything in the data folder (made by root during install), links left alone.

    Except `sentinel.env`, which lives in the data folder too: it stays root's
    (`ensure_env_file`), so a process can't rewrite its own settings.
    """
    if owner is None:
        return
    for directory, subdirectories, files in os.walk(paths.data_directory):
        for name in (*subdirectories, *files):
            entry = Path(directory, name)
            if entry != paths.env_file:
                os.chown(entry, owner.user_id, owner.group_id, follow_symlinks=False)
    _hand_over(paths.data_directory, owner)


def ensure_env_file(paths: NativeAppPaths, owner: ServiceOwner | None) -> bool:
    """Create `sentinel.env` with a short header when there is none; returns whether it was created.

    An existing file is never touched, except to make sure the processes can read it.
    """
    created = not paths.env_file.exists()
    if paths.env_file.parent != paths.data_directory and not paths.env_file.parent.exists():
        paths.env_file.parent.mkdir(parents=True)
        paths.env_file.parent.chmod(CONFIG_DIRECTORY_MODE)
    if created:
        paths.env_file.write_text(STARTER_ENV_FILE)
        paths.env_file.chmod(ENV_FILE_MODE)
    if owner is not None:
        # Root keeps it, so a compromised process can't rewrite its own settings.
        os.chown(paths.env_file, 0, owner.group_id)
    return created


CredentialsGenerator = Callable[[NativeAppPaths, Path], None]


def generate_credentials(paths: NativeAppPaths, checkout: Path) -> None:
    """Run `backend.scripts.native_credentials` for the data folder's `credentials/`, in a child process.

    A child, because importing `backend` builds its settings from the
    environment and the working folder; this command's own are neither the
    app's. `SENTINEL_WEB_HOSTNAMES` comes from `sentinel.env` unless exported.

    Raises:
        InstallationError: the script failed (its output is in the message).
    """
    environment = credentials_environment(os.environ, read_env_file(paths.env_file), checkout)
    result = subprocess.run(
        [sys.executable, "-m", "backend.scripts.native_credentials", str(paths.credentials_directory)],
        cwd=paths.data_directory,
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise InstallationError(f"the credentials could not be made: {(result.stderr or result.stdout).strip()}")


def credentials_environment(
    inherited: Mapping[str, str], env_values: Mapping[str, str], checkout: Path
) -> dict[str, str]:
    """The credential script's environment: this one, the checkout first on `PYTHONPATH` (`backend` is its folder),
    and `sentinel.env`'s host names unless already exported."""
    environment = dict(inherited)
    environment["PYTHONPATH"] = os.pathsep.join(filter(None, [str(checkout), inherited.get("PYTHONPATH", "")]))
    hostnames = env_values.get("SENTINEL_WEB_HOSTNAMES", "")
    if hostnames and "SENTINEL_WEB_HOSTNAMES" not in inherited:
        environment["SENTINEL_WEB_HOSTNAMES"] = hostnames
    return environment


def prepare_installation(
    paths: NativeAppPaths,
    checkout: Path,
    owner: ServiceOwner | None,
    make_credentials: CredentialsGenerator = generate_credentials,
) -> bool:
    """Folders, `sentinel.env` and credentials, all owned as the processes need; returns whether `sentinel.env`
    was created.

    Raises:
        InstallationError: the credentials could not be made.
    """
    create_data_folders(paths, owner)
    env_file_created = ensure_env_file(paths, owner)
    make_credentials(paths, checkout)
    hand_over_data_folder(paths, owner)
    return env_file_created
