"""`sentinel config path` and `sentinel config edit`: find and change `sentinel.env` (ADR 0009, plan task 2.8b)."""

from __future__ import annotations

import os
import shlex
import subprocess
import sys
from collections.abc import Callable, Mapping, Sequence

from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_commands import EXIT_FAILED, EXIT_OK

DEFAULT_EDITOR = "vi"
"""On every Linux and macOS; `$VISUAL` or `$EDITOR` choose another."""

EditorRunner = Callable[[Sequence[str]], int]


def _run_editor(arguments: Sequence[str]) -> int:
    """Run the editor on this terminal and wait for it; its exit code."""
    return subprocess.call(list(arguments))


def config_path(paths: NativeAppPaths) -> int:
    """Print where `sentinel.env` is, alone on its line so a script can use it."""
    print(paths.env_file)
    return EXIT_OK


def config_edit(
    paths: NativeAppPaths,
    environment: Mapping[str, str] = os.environ,
    run_editor: EditorRunner = _run_editor,
    can_write: Callable[[str], bool] = lambda path: os.access(path, os.W_OK),
) -> int:
    """Open `sentinel.env` in `$VISUAL`, `$EDITOR` or vi, then say how to apply the change."""
    env_file = paths.env_file
    if not env_file.is_file():
        print(f"sentinel: there is no {env_file} yet; `sentinel install` creates it", file=sys.stderr)
        return EXIT_FAILED
    if not can_write(str(env_file)):
        print(f"sentinel: you can't change {env_file}; run it with sudo", file=sys.stderr)
        return EXIT_FAILED
    editor = shlex.split(environment.get("VISUAL") or environment.get("EDITOR") or DEFAULT_EDITOR)
    try:
        exit_code = run_editor([*editor, str(env_file)])
    except FileNotFoundError:
        print(f"sentinel: the editor `{editor[0]}` is not installed; set $EDITOR to one that is", file=sys.stderr)
        return EXIT_FAILED
    if exit_code != 0:
        print(f"sentinel: the editor exited with code {exit_code}", file=sys.stderr)
        return EXIT_FAILED
    print("Run `sentinel restart` so every process reads the change.")
    return EXIT_OK
