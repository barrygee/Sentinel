"""Moving an older install's data into the checkout, once, during `sentinel install`.

Sentinel used to keep its data, `sentinel.env` and (on macOS) its logs in the
OS's own places (`native_paths.LegacyPaths`); they now live in the checkout.
An install over an older one moves them in, so nothing is lost: the database,
credentials, SDR Manager's settings and console password, recordings and tiles.

It moves rather than copies, so the old folder can't be picked up again later,
and it never overwrites: a data folder that already holds anything in the
checkout is kept, and the old one is left where it is for the operator to deal
with. The services must be stopped first, as they hold the database open.
"""

from __future__ import annotations

import shutil
from pathlib import Path

from sentinel_app.native_paths import LegacyPaths, NativeAppPaths


def _is_empty_folder(path: Path) -> bool:
    return path.is_dir() and not any(path.iterdir())


def _move_contents(source: Path, destination: Path) -> None:
    """Move everything in `source` into `destination` (made if missing), then remove the emptied `source`."""
    destination.mkdir(parents=True, exist_ok=True)
    for entry in source.iterdir():
        shutil.move(entry, destination / entry.name)
    source.rmdir()


def _remove_if_empty(path: Path) -> None:
    if _is_empty_folder(path):
        path.rmdir()


def legacy_data_to_move(paths: NativeAppPaths, legacy: LegacyPaths) -> bool:
    """Whether there is an older install's data folder to move in: it exists, holds something, isn't the data
    folder in use (`SENTINEL_DATA_DIRECTORY` may point at it), and the checkout's data folder is still empty."""
    if legacy.data_directory.resolve() == paths.data_directory.resolve():
        return False
    if not legacy.data_directory.is_dir() or _is_empty_folder(legacy.data_directory):
        return False
    return not paths.data_directory.exists() or _is_empty_folder(paths.data_directory)


def move_legacy_data(paths: NativeAppPaths, legacy: LegacyPaths) -> list[str]:
    """Move the older install's data folder, `sentinel.env` and logs into `paths`; returns a line for each move.

    Only call it when `legacy_data_to_move` says so. `sentinel.env` (inside the
    old data folder on macOS, in `/etc/sentinel/` on Linux) is moved to where
    `paths` keeps it unless one is already there. Old logs go only into an
    empty log folder.
    """
    moves = [f"moved {legacy.data_directory} to {paths.data_directory}"]
    _move_contents(legacy.data_directory, paths.data_directory)

    # On macOS the old sentinel.env was inside the data folder, so it has just
    # arrived in the new one; it still belongs where `paths` keeps it.
    if legacy.env_file.is_relative_to(legacy.data_directory):
        env_source = paths.data_directory / legacy.env_file.relative_to(legacy.data_directory)
        described_source = legacy.env_file
    else:
        env_source = described_source = legacy.env_file
    if env_source.is_file() and env_source != paths.env_file and not paths.env_file.exists():
        paths.env_file.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(env_source, paths.env_file)
        moves.append(f"moved {described_source} to {paths.env_file}")
        if env_source == legacy.env_file:
            _remove_if_empty(legacy.env_file.parent)

    old_logs, new_logs = legacy.log_directory, paths.log_directory
    if old_logs is not None and new_logs is not None and old_logs.is_dir():
        if not new_logs.exists() or _is_empty_folder(new_logs):
            _move_contents(old_logs, new_logs)
            moves.append(f"moved {old_logs} to {new_logs}")
    return moves


def leftover_legacy_data(paths: NativeAppPaths, legacy: LegacyPaths) -> Path | None:
    """An older install's data folder that was not moved because the checkout already has data, so the operator
    can be told it is still there; None when there is nothing left behind."""
    if legacy.data_directory.resolve() == paths.data_directory.resolve():
        return None
    if legacy.data_directory.is_dir() and not _is_empty_folder(legacy.data_directory):
        return legacy.data_directory
    return None
