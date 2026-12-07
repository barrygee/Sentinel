"""`sentinel reset-password`: clear a forgotten SDR Manager console password (ADR 0009, plan task 2.8b).

It runs SDR Manager's own `reset_password` (which asks first) against the
native database, with SDR Manager's native environment. Run by root, it first
becomes the database's owner: SQLite may create its journal files beside the
database, and ones owned by root would lock the service out of its own data.
"""

from __future__ import annotations

import os
import sys
from collections.abc import Callable
from pathlib import Path

from sentinel_sdr_manager_local.native import NativePaths, apply_native_environment, native_paths

from sentinel_app.service_commands import EXIT_FAILED


def become_owner(path: Path) -> None:
    """Drop root for the account that owns `path`: groups first, as setuid would forbid it after."""
    status = path.stat()
    os.setgroups([])
    os.setgid(status.st_gid)
    os.setuid(status.st_uid)


def _clear_password() -> int:
    """SDR Manager's own command; imported only now, because it builds `backend`'s settings at import."""
    from sentinel_sdr_manager_local.reset_password import main

    return main()


def reset_password(
    paths: NativePaths | None = None,
    is_root: Callable[[], bool] = lambda: os.geteuid() == 0,
    switch_user: Callable[[Path], None] = become_owner,
    prepare: Callable[[NativePaths], None] = apply_native_environment,
    clear: Callable[[], int] = _clear_password,
) -> int:
    """Clear the password after asking; 0 cleared, 1 left unchanged or no database."""
    paths = paths or native_paths()
    if not paths.database.is_file():
        print(
            f"sentinel: no SDR Manager database at {paths.database}; it is made when SDR Manager first starts",
            file=sys.stderr,
        )
        return EXIT_FAILED
    if is_root() and paths.database.stat().st_uid != 0:
        switch_user(paths.database)
    prepare(paths)
    return clear()
