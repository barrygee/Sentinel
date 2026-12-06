"""Shared helpers for the git-tracked JSON data files that seed the database.

Curated reference data (satellite radio frequencies, SDR frequencies/groups/
search-ranges, the SDR band plan) lives in dedicated JSON files. Each file is
the source of truth: it seeds the database on startup and is written back on
every edit. These helpers centralise the read (fail-soft) and atomic-write
logic so every data store behaves identically.

The copies shipped with the code live in `BUNDLED_DATA_DIR` (backend/data/).
Edits are written to `DATA_FILES_DIR`, which is the same folder unless
`SENTINEL_DATA_FILES_DIR` moves it (a native install keeps its data outside
the checkout). Until a file has been written there, `load_data_file` reads the
bundled copy instead.

The runtime DB / UserSettings copy remains authoritative at runtime, so a
read-only filesystem (a baked-image deploy without the backend bind mount) is
tolerated: writes fail soft (log + return False) rather than raising.
"""

from __future__ import annotations

import json
import logging
import os
import tempfile
from pathlib import Path
from typing import Any

from backend.config import resolved_data_files_dir

logger = logging.getLogger(__name__)

# The data files shipped in the checkout: seeds, and read-only references
# such as the bundled UK repeater list.
BUNDLED_DATA_DIR = Path(__file__).resolve().parent.parent / "data"
# Where edited data files are written. Resolved once at import, like the
# module-level file paths built from it.
DATA_FILES_DIR = resolved_data_files_dir()


def load_json_file(path: Path, default: Any = None) -> Any:
    """Parse a JSON data file, returning `default` ({} if unset) on any error.

    Tolerates a missing or malformed file so startup never fails on a bad seed.
    """
    if default is None:
        default = {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        logger.warning("%s unreadable (%s) — treating as empty", path.name, exc)
        return default


def load_data_file(path: Path, seed_path: Path, default: Any = None) -> Any:
    """Parse an editable data file, falling back to its bundled seed copy.

    `path` is where edits are written; while it does not exist yet (a fresh
    data folder) `seed_path`, the copy shipped in backend/data, is read
    instead. Fail-soft like `load_json_file`.
    """
    return load_json_file(path if path.exists() else seed_path, default)


def write_json_file(path: Path, payload: Any) -> bool:
    """Atomically write `payload` as pretty JSON to `path`.

    Writes via a temp file + os.replace so a crash never leaves a half-written
    file. Returns False (and logs a warning) on OSError — e.g. a read-only
    filesystem — so callers can keep the DB copy and still succeed.
    """
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(payload, f, indent=2, ensure_ascii=False)
                f.write("\n")
            os.replace(tmp, path)
        except BaseException:
            os.unlink(tmp)
            raise
    except OSError as exc:
        logger.warning("could not write %s (%s) — DB copy still updated", path, exc)
        return False
    return True
