"""`sentinel reset-transmit-login`: remove a forgotten MeshCore transmit login, which turns transmitting off.

The running app reads the login from the database for every message, so this
works at once, without a restart. Run by root, it first becomes the database's
owner, for the reason given in `password_reset`.
"""

from __future__ import annotations

import os
import sqlite3
import sys
from collections.abc import Callable
from contextlib import closing
from pathlib import Path

from sentinel_app.native_paths import NativeAppPaths, native_app_paths
from sentinel_app.password_reset import become_owner
from sentinel_app.service_commands import EXIT_FAILED

# `sentinel_meshcore.store.tables.MeshSendingLogin`; not imported, so this needs none of the app's settings.
_LOGIN_TABLE = "mesh_sending_login"
_CONFIRMATION_ANSWERS = frozenset({"y", "yes"})
# The app may be writing; wait for it rather than fail.
_DATABASE_WAIT_S = 10


def _remove_login(database: Path) -> bool:
    """Delete the login; False when there was none."""
    with closing(sqlite3.connect(database, timeout=_DATABASE_WAIT_S)) as connection, connection:
        table = connection.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", (_LOGIN_TABLE,))
        if table.fetchone() is None:
            return False
        return connection.execute(f"DELETE FROM {_LOGIN_TABLE}").rowcount > 0


def reset_transmit_login(
    paths: NativeAppPaths | None = None,
    ask: Callable[[str], str] = input,
    is_root: Callable[[], bool] = lambda: os.geteuid() == 0,
    switch_user: Callable[[Path], None] = become_owner,
) -> int:
    """Remove the login after asking; 0 removed or none set, 1 left unchanged or no database."""
    database = (paths or native_app_paths()).database
    if not database.is_file():
        print(f"sentinel: no database at {database}; it is made when Sentinel first starts", file=sys.stderr)
        return EXIT_FAILED
    print(
        "This removes the MeshCore transmit username and password, and turns transmit off. Anyone who can open\n"
        "Sentinel can then set new ones and transmit, so set your own soon."
    )
    try:
        reply = ask("Continue? [y/N] ")
    except EOFError:
        # No terminal attached: never without a yes.
        reply = ""
    if reply.strip().lower() not in _CONFIRMATION_ANSWERS:
        print("Left unchanged.", file=sys.stderr)
        return EXIT_FAILED
    if is_root() and database.stat().st_uid != 0:
        switch_user(database)
    if _remove_login(database):
        print("Login removed. Set a new one in Settings › COMMS › MESH › Transmit.")
    else:
        print("No transmit login was set.")
    return 0
