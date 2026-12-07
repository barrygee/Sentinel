"""What `sentinel uninstall` deletes unless `--keep-data`: the data folder, `sentinel.env` and the log folder.

Never the checkout: it holds the code and may hold the operator's own work.
"""

from __future__ import annotations

import shutil
from pathlib import Path

from sentinel_app.native_paths import NativeAppPaths


def removable_paths(paths: NativeAppPaths) -> list[Path]:
    """The folders and files that exist and would be deleted, `sentinel.env` only when outside the data folder."""
    candidates = [paths.data_directory]
    if paths.data_directory not in paths.env_file.parents:
        candidates.append(paths.env_file)
    if paths.log_directory is not None:
        candidates.append(paths.log_directory)
    return [candidate for candidate in candidates if candidate.exists()]


def remove_data(paths: NativeAppPaths) -> list[Path]:
    """Delete `removable_paths`, plus `sentinel.env`'s folder when that leaves it empty; returns what was deleted."""
    removed = removable_paths(paths)
    for target in removed:
        if target.is_dir() and not target.is_symlink():
            shutil.rmtree(target)
        else:
            target.unlink()
    config_directory = paths.env_file.parent
    if config_directory.is_dir() and paths.data_directory not in (config_directory, *config_directory.parents):
        if not any(config_directory.iterdir()):
            config_directory.rmdir()
            removed.append(config_directory)
    return removed
