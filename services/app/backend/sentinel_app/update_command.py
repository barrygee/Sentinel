"""`sentinel update`: pull the checkout, then run `install.sh` again with the options it was last given.

`install.sh` does the rest: it syncs the venv, rebuilds any decoder program
whose pin moved, rewrites the service units and restarts everything (through
`sentinel install`). This process is replaced by it rather than waiting, as
this process's own code is the old checkout's.

Run as the checkout's owner, never with sudo: `git pull` and the builds would
otherwise leave root-owned files in the checkout. `install.sh` asks for sudo
itself when a step needs it.

Exit codes: 0 updated (or already up to date), 1 a step failed.
"""

from __future__ import annotations

import os
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from sentinel_app.service_control.commands import (
    CommandNotFoundError,
    CommandRunner,
    ProcessReplacer,
    replace_process,
    run_command,
)

EXIT_OK = 0
EXIT_FAILED = 1

INSTALL_SCRIPT = "install.sh"
SAVED_OPTIONS_FILE = Path(".native") / "install-options"
"""Where `install.sh` saves its options, relative to the checkout."""


def path_owner_id(path: Path) -> int:
    """The user id that owns `path`."""
    return path.stat().st_uid


@dataclass
class UpdateContext:
    """The checkout to update and the seams tests replace."""

    checkout: Path
    run: CommandRunner = run_command
    become: ProcessReplacer = replace_process
    user_id: Callable[[], int] = os.geteuid
    owner_id: Callable[[Path], int] = path_owner_id


class UpdateFailure(RuntimeError):
    """A step of the update failed; the message says which and what to do."""


def _git(context: UpdateContext, *arguments: str) -> str:
    """Run git in the checkout and return its output, or fail with git's own message."""
    result = context.run(["git", "-C", str(context.checkout), *arguments])
    if not result.succeeded:
        message = (result.error_output or result.output).strip() or f"exit code {result.exit_code}"
        raise UpdateFailure(f"`git {' '.join(arguments)}` failed: {message}")
    return result.output.strip()


def _check_can_update(context: UpdateContext) -> None:
    """Refuse an update `install.sh --reuse-options` couldn't finish, before pulling anything."""
    if context.user_id() == 0 and context.owner_id(context.checkout) != 0:
        raise UpdateFailure(
            "run `sentinel update` as the checkout's owner, not with sudo: install.sh asks for sudo when it needs it"
        )
    if not (context.checkout / SAVED_OPTIONS_FILE).is_file():
        raise UpdateFailure(
            f"{context.checkout} was not installed with install.sh (no {SAVED_OPTIONS_FILE}); "
            f"run {context.checkout / INSTALL_SCRIPT} with your options once"
        )


def update(context: UpdateContext) -> int:
    """Fast-forward the checkout to its upstream branch, then become `install.sh --reuse-options`.

    Nothing is reinstalled or restarted when the pull brought no new commit.
    A checkout with local commits or a detached HEAD is refused by git's
    fast-forward-only pull, and the message says why.
    """
    _check_can_update(context)
    before = _git(context, "rev-parse", "HEAD")
    print(f"Updating {context.checkout} …")
    _git(context, "pull", "--ff-only")
    after = _git(context, "rev-parse", "HEAD")
    if after == before:
        print(f"Already up to date ({before[:8]}).")
        return EXIT_OK
    # Flushed: exec discards whatever is still buffered, and a redirected stdout is.
    print(f"Pulled {before[:8]}..{after[:8]}; installing it (install.sh --reuse-options)", flush=True)
    context.become([str(context.checkout / INSTALL_SCRIPT), "--reuse-options"])
    return EXIT_OK


def run_update(context: UpdateContext) -> int:
    """`update`, with an expected failure turned into its message and exit code 1."""
    try:
        return update(context)
    except (UpdateFailure, CommandNotFoundError) as error:
        print(f"sentinel: {error}", file=sys.stderr)
        return EXIT_FAILED
