"""`sentinel install`, `uninstall`, `start`, `stop`, `restart`, `status` and `logs` (ADR 0009, plan task 2.8a).

Each command is a function of a `CommandContext` returning the exit code, so
tests hand it a fake service manager and fake folders. The service manager
itself is behind `service_control`: systemd on Linux, launchd on macOS.

On Linux the commands that change anything need root, as `systemctl` does for
system units; `status` and `logs` do not.

Exit codes: 0 done, 1 a step failed (the message says which and what to do),
3 `status` found Sentinel not installed or a process not running (as
`systemctl status` does).
"""

from __future__ import annotations

import os
import shutil
import sys
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from sentinel_app.native_paths import LegacyPaths, NativeAppPaths
from sentinel_app.service_control.commands import CommandNotFoundError, ProcessReplacer, replace_process
from sentinel_app.service_control.control import ServiceControl, ServiceControlError
from sentinel_app.service_control.data_migration import (
    leftover_legacy_data,
    legacy_data_to_move,
    move_legacy_data,
)
from sentinel_app.service_control.data_removal import removable_paths, remove_data
from sentinel_app.service_control.installation import (
    CredentialsGenerator,
    InstallationError,
    ServiceOwner,
    create_data_folders,
    find_service_owner,
    generate_credentials,
    prepare_installation,
)
from sentinel_app.service_units.layout import ServiceLayout

EXIT_OK = 0
EXIT_FAILED = 1
EXIT_NOT_RUNNING = 3

NOT_INSTALLED_MESSAGE = "Sentinel is not installed as a service here; run `sentinel install` first"


def ask_on_terminal(question: str) -> bool:
    """Ask a yes/no question on the terminal; anything but y/yes is no, and so is having no terminal."""
    if not sys.stdin.isatty():
        return False
    return input(f"{question} [y/N] ").strip().lower() in ("y", "yes")


@dataclass
class CommandContext:
    """Where Sentinel lives on this machine and how to reach its service manager."""

    paths: NativeAppPaths
    checkout: Path
    control: ServiceControl
    is_linux: bool
    is_root: bool = field(default_factory=lambda: os.geteuid() == 0)
    confirm: Callable[[str], bool] = ask_on_terminal
    make_credentials: CredentialsGenerator = generate_credentials
    find_owner: Callable[[str, str], ServiceOwner] = find_service_owner
    become: ProcessReplacer = replace_process
    find_program: Callable[[str], str | None] = shutil.which
    """Looks a decoder's program up where the services do (`build_context` gives it their search path)."""
    legacy: LegacyPaths | None = None
    """Where an older install kept its data, for `install` to move it into the checkout; None looks nowhere."""


class CommandFailure(RuntimeError):
    """A command stopped early; `main` prints the message and exits 1."""


def _report(message: str) -> None:
    print(f"sentinel: {message}", file=sys.stderr)


def require_root(context: CommandContext, command: str) -> None:
    """Refuse a command that changes system services unless run as root (Linux only: launchd agents are the user's)."""
    if context.is_linux and not context.is_root:
        raise CommandFailure(f"`sentinel {command}` changes system services; run it with sudo")


def require_installed(context: CommandContext) -> None:
    """Refuse a command that needs the services in place."""
    if not context.control.is_installed():
        raise CommandFailure(NOT_INSTALLED_MESSAGE)


def _data_folder_owner(paths: NativeAppPaths) -> ServiceOwner:
    """Whoever owns the data folder (the service user, after `install` on Linux), for a folder made later."""
    status = paths.data_directory.stat()
    return ServiceOwner("", "", status.st_uid, status.st_gid)


def install(context: CommandContext, user: str, group: str, start: bool) -> int:
    """Prepare the folders, `sentinel.env` and credentials, write the service files, and start everything."""
    require_root(context, "install")
    owner = context.find_owner(user, group) if context.is_linux else None
    # launchd ignores the account names: macOS runs every agent as the installing user.
    layout = ServiceLayout(context.checkout, context.paths, user, group)
    if not layout.sentinel_executable.is_file():
        print(
            f"warning: {layout.sentinel_executable} does not exist yet; the services can't start until it does "
            "(install.sh creates it)",
            file=sys.stderr,
        )
    bring_in_legacy_data(context)
    env_file_created = prepare_installation(context.paths, context.checkout, owner, context.make_credentials)
    written = context.control.install(layout, start)
    for written_file in written:
        print(f"wrote {written_file}")
    if env_file_created:
        print(f"created {context.paths.env_file}: put this machine's settings there")
    print(
        "Sentinel is running and starts at boot." if start else "Sentinel is installed; start it with `sentinel start`."
    )
    print("Check it with `sentinel status`; the page is on http://<this machine>:8080")
    return EXIT_OK


def bring_in_legacy_data(context: CommandContext) -> None:
    """Move an older install's data folder into the checkout, stopping its services first (they hold the database
    open); or, when the checkout already has data, say the old folder is still there."""
    if context.legacy is None:
        return
    if legacy_data_to_move(context.paths, context.legacy):
        if context.control.is_installed():
            context.control.stop()
        for move in move_legacy_data(context.paths, context.legacy):
            print(move)
    elif leftover := leftover_legacy_data(context.paths, context.legacy):
        print(
            f"note: {leftover} holds an older install's data; {context.paths.data_directory} already has data, "
            "so it was left where it is. Delete it once you no longer need it.",
            file=sys.stderr,
        )


def uninstall(context: CommandContext, keep_data: bool, assume_yes: bool) -> int:
    """Stop and remove every service; delete the data, `sentinel.env` and logs too unless `keep_data`.

    Deleting asks first (or needs `--yes`), and is decided before anything is
    removed, so a refusal leaves Sentinel exactly as it was.
    """
    require_root(context, "uninstall")
    doomed = [] if keep_data else removable_paths(context.paths)
    if doomed:
        listing = "\n".join(f"  {path}" for path in doomed)
        print(f"This deletes Sentinel's data, settings and logs:\n{listing}")
        if not (assume_yes or context.confirm("Delete them?")):
            raise CommandFailure("nothing removed; pass --keep-data to keep the data, or --yes to delete it")
    for removed_file in context.control.uninstall():
        print(f"removed {removed_file}")
    for removed_path in remove_data(context.paths) if doomed else []:
        print(f"deleted {removed_path}")
    kept = " Its data is kept in " + str(context.paths.data_directory) + "." if keep_data else ""
    print(f"Sentinel's services are removed.{kept} The checkout {context.checkout} is left as it is.")
    return EXIT_OK


def start(context: CommandContext) -> int:
    """Start every installed process, recreating any missing data folder first (systemd won't start a unit whose
    writable folder is missing)."""
    require_root(context, "start")
    require_installed(context)
    create_data_folders(context.paths, _data_folder_owner(context.paths) if context.is_linux else None)
    context.control.start()
    print("Sentinel is starting; `sentinel status` shows each process.")
    return EXIT_OK


def stop(context: CommandContext) -> int:
    require_root(context, "stop")
    require_installed(context)
    context.control.stop()
    print("Sentinel is stopped. It starts again at the next boot or login, or with `sentinel start`.")
    return EXIT_OK


def restart(context: CommandContext) -> int:
    require_root(context, "restart")
    require_installed(context)
    create_data_folders(context.paths, _data_folder_owner(context.paths) if context.is_linux else None)
    context.control.restart()
    print("Sentinel is restarting; `sentinel status` shows each process.")
    return EXIT_OK


def status(context: CommandContext) -> int:
    """One line per installed process; exit 3 unless every one is running."""
    if not context.control.is_installed():
        print(NOT_INSTALLED_MESSAGE)
        return EXIT_NOT_RUNNING
    statuses = context.control.statuses()
    width = max((len(process.name) for process in statuses), default=0)
    for process in statuses:
        print(f"{'●' if process.running else '○'} {process.name:<{width}}  {process.detail}")
    return EXIT_OK if statuses and all(process.running for process in statuses) else EXIT_NOT_RUNNING


def logs(context: CommandContext, process: str | None, decoder_kind: str | None, follow: bool, lines: int) -> int:
    """Become the tool that shows the logs (journalctl or tail); returns only when a test replaced it."""
    try:
        command = context.control.logs_command(process, decoder_kind, follow, lines)
    except ValueError as error:
        raise CommandFailure(str(error)) from None
    context.become(command)
    return EXIT_OK


def run_service_command(action: Callable[[], int]) -> int:
    """Run one command, turning an expected failure into its message and exit code 1."""
    try:
        return action()
    except (CommandFailure, InstallationError, ServiceControlError, CommandNotFoundError) as error:
        _report(str(error))
        return EXIT_FAILED
