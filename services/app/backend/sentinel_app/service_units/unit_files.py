"""Writing a rendered set of unit or LaunchAgent files into their folder."""

from __future__ import annotations

import os
from collections.abc import Mapping
from pathlib import Path, PurePosixPath

UNIT_FILE_MODE = 0o644
"""World-readable, owner-writable: systemd and launchd refuse agents others can write."""


def write_unit_files(directory: Path, files: Mapping[str, str | bytes]) -> list[Path]:
    """Write each of `files` (relative path → text or bytes) under `directory`; returns the paths written.

    Each file is written beside its target and renamed into place, so a
    service manager never reads half a unit. Subfolders (a drop-in's
    `<unit>.d/`) are created.

    Raises:
        ValueError: a name that is absolute or climbs out of `directory`.
    """
    written: list[Path] = []
    for relative_name, contents in files.items():
        relative = PurePosixPath(relative_name)
        if relative.is_absolute() or ".." in relative.parts or not relative.parts:
            raise ValueError(f"unit file name {relative_name!r} must stay inside {directory}")
        target = directory.joinpath(*relative.parts)
        target.parent.mkdir(parents=True, exist_ok=True)
        staging = target.with_name(f".{target.name}.tmp")
        staging.write_bytes(contents.encode("utf-8") if isinstance(contents, str) else contents)
        os.chmod(staging, UNIT_FILE_MODE)
        os.replace(staging, target)
        written.append(target)
    return written
