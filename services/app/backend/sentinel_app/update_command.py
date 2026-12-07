"""`sentinel update`: pull the checkout, then let `install.sh --update` bring everything up to date (task 2.9).

The pull is the only step here. Everything that follows it (uv, the backend's
packages, the decoder builds whose pins moved, the Linux system files, the
shim and `sentinel install`, which restarts the services on the new code) is
`install.sh --update`, run as a fresh process so the pulled version of the
script does the work, not this already-loaded copy of the code.

It runs as the checkout's owner, like `install.sh`: git and uv then leave the
checkout's files with their owner, and the script asks for sudo when a step
needs it.
"""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from sentinel_app.service_commands import EXIT_OK, CommandContext, CommandFailure
from sentinel_app.service_control.commands import CommandRunner, run_command
from sentinel_app.service_units.systemd import APP_UNIT, SYSTEMD_UNIT_DIRECTORY

INSTALL_SCRIPT = "install.sh"


def installed_service_user(unit_directory: Path = SYSTEMD_UNIT_DIRECTORY) -> str | None:
    """The account the installed app unit runs as (its `User=`), or None when there is no unit."""
    unit_file = unit_directory / APP_UNIT
    if not unit_file.is_file():
        return None
    for line in unit_file.read_text().splitlines():
        if line.startswith("User="):
            return line.removeprefix("User=").strip() or None
    return None


def install_script_arguments(context: CommandContext, service_user: str | None) -> list[str]:
    """`install.sh --update`, with the installed account on Linux, or `--no-services` when nothing is installed."""
    arguments = [str(context.checkout / INSTALL_SCRIPT), "--update"]
    if not context.control.is_installed():
        arguments.append("--no-services")
    elif context.is_linux and service_user:
        arguments += ["--user", service_user]
    return arguments


def _git(context: CommandContext, run: CommandRunner, *arguments: str) -> str:
    result = run(["git", "-C", str(context.checkout), *arguments])
    if not result.succeeded:
        detail = (result.error_output or result.output).strip()
        raise CommandFailure(f"`git {' '.join(arguments)}` failed: {detail}")
    return result.output


def update(
    context: CommandContext,
    run: CommandRunner = run_command,
    checkout_owner: Callable[[Path], int] = lambda path: path.stat().st_uid,
    service_user: Callable[[], str | None] = installed_service_user,
) -> int:
    """Pull the checkout fast-forward only, then become `install.sh --update`; returns only when a test replaced it.

    Refuses (and changes nothing) when run as root on someone else's checkout,
    when the checkout is not a git clone, or when tracked files have local
    changes a pull could clash with.
    """
    owner = checkout_owner(context.checkout)
    if context.is_root and owner != 0:
        raise CommandFailure(
            f"run `sentinel update` as the checkout's owner (uid {owner}), without sudo: it asks for sudo when it "
            "needs it"
        )
    if not (context.checkout / ".git").exists():
        raise CommandFailure(f"{context.checkout} is not a git checkout, so there is nothing to pull")
    changed = _git(context, run, "status", "--porcelain", "--untracked-files=no").strip()
    if changed:
        raise CommandFailure(
            f"the checkout has local changes; commit or undo them first (git -C {context.checkout} status):\n{changed}"
        )
    print(f"Pulling the latest Sentinel into {context.checkout} …")
    print(_git(context, run, "pull", "--ff-only").strip())
    arguments = install_script_arguments(context, service_user() if context.is_linux else None)
    context.become(arguments)
    return EXIT_OK
