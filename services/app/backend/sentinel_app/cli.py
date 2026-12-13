"""The `sentinel` command (ADR 0009).

    sentinel install [--user NAME] [--group NAME] [--no-start]
                                         set up the services and start them at boot or login
    sentinel uninstall [--keep-data] [--yes]
                                         remove the services (and the data, settings and logs)
    sentinel start | stop | restart      every installed process at once
    sentinel status                      one line per process; exit 3 unless all are running
    sentinel logs [PROCESS [KIND]] [-f] [-n LINES]
                                         journald on Linux, ~/Library/Logs/Sentinel on macOS
    sentinel run app | sdr-manager-local | decoder KIND
                                         one process in the foreground, as the services run it
    sentinel dev [--host HOST] [--port PORT] [--data-directory PATH]
                 [--with-local-sdrs [--sdr-manager-port PORT]]
                                         the main app for development, reloaded on code changes
    sentinel doctor                      check every part, with a fix for each problem
    sentinel decoders list | enable KIND [--no-start] | disable KIND
                                         choose which decoders run with the rest
    sentinel reset-password              clear a forgotten SDR Manager console password
    sentinel guard check-policy | routes [MODULE:APP] | …
                                         the request guard's operator commands
    sentinel config path | edit          where sentinel.env is; open it in $EDITOR
    sentinel update                      pull the checkout and run install.sh again
    sentinel import-docker [--from CHECKOUT] [--project NAME] [--image IMAGE]
                           [--user NAME] [--group NAME] [--force]
                                         bring a Docker install's data into the native data folder

`run` starts one process:

- `app`: the main app on its three listeners (`listeners.py`): HTTP on :8080
  and HTTPS on :8444 on every address, and the service listener on
  127.0.0.1:8081;
- `sdr-manager-local`: SDR Manager for this machine's dongles
  (`sentinel_sdr_manager_local.native`);
- `decoder <kind>`: one decoder (`sentinel_app.decoders`).

`dev` is `run app` for working on the code (`dev_server`): one loopback
listener, reloaded when the Python changes, with a dev data folder.

The service commands drive the OS service manager (`service_commands`,
`decoder_commands`); `doctor`, `reset-password`, `guard`, `config`, `update`
and `import-docker` are in modules of their own.

This module imports neither `backend` nor uvicorn at the top: the launcher
must set the environment before `backend`'s settings are built.
"""

from __future__ import annotations

import argparse
import os
import sys
from collections.abc import Callable, Sequence
from functools import partial
from pathlib import Path

from sentinel_app import config_commands, decoder_commands, service_commands
from sentinel_app.decoder_tools import program_finder
from sentinel_app.decoders import DECODER_PROGRAMS, run_decoder
from sentinel_app.dev_server import DEFAULT_SDR_MANAGER_PORT, DEV_HOST, DEV_PORT, run_dev
from sentinel_app.guard_command import run_guard
from sentinel_app.launcher import (
    DEFAULT_HOST,
    DEFAULT_HTTPS_PORT,
    DEFAULT_PORT,
    DEFAULT_SERVICE_PORT,
    find_checkout,
    prepare_process,
)
from sentinel_app.native_paths import UnsupportedPlatformError, native_app_paths
from sentinel_app.service_commands import CommandContext, run_service_command
from sentinel_app.service_control.control import service_control_for
from sentinel_app.service_control.installation import (
    InstallationError,
    find_service_owner,
    sdr_manager_local_directory,
)
from sentinel_app.service_units.layout import (
    APP_PROCESS,
    DECODER_KINDS,
    DECODER_PROCESS,
    DEFAULT_SERVICE_USER,
    SDR_MANAGER_LOCAL_PROCESS,
    ServiceLayout,
)
from sentinel_app.update_command import UpdateContext, run_update

RUNNABLE_PROCESSES = (APP_PROCESS, SDR_MANAGER_LOCAL_PROCESS, DECODER_PROCESS)
SERVICE_COMMANDS = ("install", "uninstall", "start", "stop", "restart", "status", "logs")
GUARD_COMMAND = "guard"
IMPORT_DOCKER_COMMAND = "import-docker"
DEFAULT_LOG_LINES = 100


def _add_process_arguments(command: argparse.ArgumentParser, process_help: str, required: bool) -> None:
    """The `PROCESS [KIND]` pair `run` and `logs` share."""
    command.add_argument(
        "process", choices=RUNNABLE_PROCESSES, nargs=None if required else "?", default=None, help=process_help
    )
    command.add_argument("kind", nargs="?", choices=tuple(DECODER_PROGRAMS), help="the decoder's kind (decoder only)")


def _add_service_commands(commands: argparse._SubParsersAction) -> None:  # type: ignore[type-arg]
    install_command = commands.add_parser("install", help="set up the services and start them at boot or login")
    install_command.add_argument(
        "--user",
        default=DEFAULT_SERVICE_USER,
        help=f"Linux account the processes run as (default {DEFAULT_SERVICE_USER})",
    )
    install_command.add_argument(
        "--group", default=None, help="that account's group (default: the same name as --user)"
    )
    install_command.add_argument(
        "--no-start", dest="start", action="store_false", help="install without starting anything now"
    )
    uninstall_command = commands.add_parser(
        "uninstall", help="remove the services, and the data, settings and logs unless --keep-data"
    )
    uninstall_command.add_argument(
        "--keep-data", action="store_true", help="keep the data folder, sentinel.env and the logs"
    )
    uninstall_command.add_argument("--yes", action="store_true", help="delete the data without asking")
    commands.add_parser("start", help="start every installed process")
    commands.add_parser("stop", help="stop every process")
    commands.add_parser("restart", help="restart every process (after an update or a change to sentinel.env)")
    commands.add_parser("status", help="show whether each process is running")
    logs_command = commands.add_parser("logs", help="show the logs of every process, or of one")
    _add_process_arguments(logs_command, "the process whose log to show (default: every process)", required=False)
    logs_command.add_argument("-f", "--follow", action="store_true", help="keep printing new lines")
    logs_command.add_argument(
        "-n",
        "--lines",
        type=int,
        default=DEFAULT_LOG_LINES,
        help=f"how many of the last lines to show (default {DEFAULT_LOG_LINES})",
    )


def _add_dev_command(commands: argparse._SubParsersAction) -> None:  # type: ignore[type-arg]
    dev_command = commands.add_parser(
        "dev", help="run the main app for development: one listener, reloaded when the Python code changes"
    )
    dev_command.add_argument("--host", default=DEV_HOST, help=f"address to listen on (default {DEV_HOST})")
    dev_command.add_argument(
        "--port", type=int, default=DEV_PORT, help=f"port to listen on (default {DEV_PORT}, which Vite proxies to)"
    )
    dev_command.add_argument(
        "--data-directory",
        type=Path,
        default=None,
        help="the dev data folder (default: SENTINEL_DATA_DIRECTORY, else .dev-data in the checkout)",
    )
    dev_command.add_argument(
        "--with-local-sdrs",
        action="store_true",
        help="also run SDR Manager for this machine's dongles (not reloaded)",
    )
    dev_command.add_argument(
        "--sdr-manager-port",
        type=int,
        default=DEFAULT_SDR_MANAGER_PORT,
        help=f"SDR Manager's HTTPS port with --with-local-sdrs (default {DEFAULT_SDR_MANAGER_PORT})",
    )


def _add_maintenance_commands(commands: argparse._SubParsersAction) -> None:  # type: ignore[type-arg]
    commands.add_parser("doctor", help="check every part of this install, with a fix for each problem")
    decoders_command = commands.add_parser("decoders", help="choose which decoders run with the rest")
    decoder_actions = decoders_command.add_subparsers(dest="decoder_action", required=True)
    decoder_actions.add_parser("list", help="show which decoders are enabled")
    enable_command = decoder_actions.add_parser("enable", help="run a decoder with the rest, starting it now")
    enable_command.add_argument("kind", choices=DECODER_KINDS)
    enable_command.add_argument(
        "--no-start", dest="start", action="store_false", help="enable it without starting it now"
    )
    disable_command = decoder_actions.add_parser("disable", help="stop a decoder and no longer run it")
    disable_command.add_argument("kind", choices=DECODER_KINDS)
    commands.add_parser("reset-password", help="clear a forgotten SDR Manager console password (asks first)")
    # Listed for --help only: `main` hands everything after `guard` to the guard's own command line.
    commands.add_parser(
        GUARD_COMMAND,
        help="the request guard's commands: check-policy, routes (`sentinel guard --help` lists them)",
        add_help=False,
    )
    config_command = commands.add_parser("config", help="find or change sentinel.env")
    config_actions = config_command.add_subparsers(dest="config_action", required=True)
    config_actions.add_parser("path", help="print where sentinel.env is")
    config_actions.add_parser("edit", help="open sentinel.env in $VISUAL, $EDITOR or vi")
    commands.add_parser(
        "update", help="pull the checkout, then run install.sh again with its last options (not with sudo)"
    )
    _add_import_docker_command(commands)


def _add_import_docker_command(commands: argparse._SubParsersAction) -> None:  # type: ignore[type-arg]
    import_command = commands.add_parser(
        IMPORT_DOCKER_COMMAND, help="bring a Docker install's data into the native data folder (Docker is only read)"
    )
    import_command.add_argument(
        "--from",
        dest="docker_checkout",
        type=Path,
        default=None,
        help="the checkout `docker compose` ran from (default: this checkout)",
    )
    import_command.add_argument(
        "--project",
        default=None,
        help="the compose project name the volumes start with (default: COMPOSE_PROJECT_NAME, else the folder's name)",
    )
    import_command.add_argument(
        "--image", default=None, help="the image to read the volumes with (default: the stack's backend image)"
    )
    import_command.add_argument(
        "--user",
        default=DEFAULT_SERVICE_USER,
        help=f"Linux account the processes run as, given the files (default {DEFAULT_SERVICE_USER})",
    )
    import_command.add_argument("--group", default=None, help="that account's group (default: the same name as --user)")
    import_command.add_argument(
        "--force",
        action="store_true",
        help="replace data the native install already has (each replaced file is kept as *.before-import-docker)",
    )


def build_parser() -> argparse.ArgumentParser:
    """The command line: the service commands, then `sentinel run app [--host HOST] [--port PORT]
    [--https-port PORT | --no-https] [--service-port PORT]`, `sentinel run sdr-manager-local` or
    `sentinel run decoder KIND`, and `sentinel dev`."""
    parser = argparse.ArgumentParser(prog="sentinel", description="Run Sentinel without Docker.")
    commands = parser.add_subparsers(dest="command", required=True)
    _add_service_commands(commands)
    _add_dev_command(commands)
    _add_maintenance_commands(commands)
    run_command = commands.add_parser("run", help="run one Sentinel process in the foreground")
    _add_process_arguments(run_command, "the process to run", required=True)
    run_command.add_argument(
        "--host", default=DEFAULT_HOST, help=f"address the web page listens on, HTTP and HTTPS (default {DEFAULT_HOST})"
    )
    run_command.add_argument(
        "--port", type=int, default=DEFAULT_PORT, help=f"the web page's HTTP port (default {DEFAULT_PORT})"
    )
    https_options = run_command.add_mutually_exclusive_group()
    https_options.add_argument(
        "--https-port",
        type=int,
        default=DEFAULT_HTTPS_PORT,
        help=f"the web page's HTTPS port (default {DEFAULT_HTTPS_PORT})",
    )
    https_options.add_argument(
        "--no-https", dest="https_port", action="store_const", const=None, help="serve the web page over HTTP only"
    )
    run_command.add_argument(
        "--service-port",
        type=int,
        default=DEFAULT_SERVICE_PORT,
        help=f"port of the loopback listener for decoders and SDR Manager (default {DEFAULT_SERVICE_PORT})",
    )
    return parser


def parse(arguments: Sequence[str] | None = None) -> argparse.Namespace:
    """Parse the command line; a decoder needs a kind and no other process takes one (usage error, exit 2)."""
    parser = build_parser()
    parsed = parser.parse_args(arguments)
    process = getattr(parsed, "process", None)
    if process == DECODER_PROCESS and parsed.kind is None:
        parser.error(f"`{parsed.command} decoder` needs a kind: one of {', '.join(DECODER_PROGRAMS)}")
    if process not in (None, DECODER_PROCESS) and parsed.kind is not None:
        parser.error(f"`{parsed.command} {process}` takes no decoder kind")
    if parsed.command == "logs" and parsed.lines < 1:
        parser.error("--lines must be at least 1")
    return parsed


def run_app(host: str, port: int, https_port: int | None, service_port: int) -> int:
    """Prepare the environment, then serve the main app on its listeners until SIGINT or SIGTERM;
    returns the exit code.

    The app is imported first (it sets up logging), then the native
    credentials are brought up to date, with or without HTTPS: the decoders'
    and SDR Manager's tokens are among them, and without the accepted callers
    the hub answers every decoder 503. Without a certificate the page is
    served over HTTP only.
    """
    paths = native_app_paths()
    prepare_process(paths, port)

    from sentinel_app.asgi import app
    from sentinel_app.https_certificate import ensure_app_certificate
    from sentinel_app.listeners import app_listeners
    from sentinel_app.multi_server import run_listeners

    tls = ensure_app_certificate(paths.credentials_directory)
    return run_listeners(app, app_listeners(host, port, https_port, service_port, tls))


def run_sdr_manager_local() -> int:
    """Run SDR Manager for this machine's dongles in the foreground, with the native layout.

    Its folder is created first: under systemd the unit may write only there,
    and `sentinel install` / `start` make it before the unit starts; this
    covers a run by hand on a fresh data folder.
    """
    sdr_manager_local_directory(native_app_paths()).mkdir(parents=True, exist_ok=True)
    from sentinel_sdr_manager_local.native import run_in_foreground

    return run_in_foreground(Path.home())


def build_context() -> CommandContext:
    """This machine's paths, checkout and service manager, with programs looked up where the services look."""
    paths = native_app_paths()
    checkout = find_checkout()
    return CommandContext(
        paths=paths,
        checkout=checkout,
        control=service_control_for(sys.platform),
        is_linux=sys.platform.startswith("linux"),
        find_program=program_finder(ServiceLayout(checkout, paths)),
    )


def run_service(parsed: argparse.Namespace) -> int:
    """One of the service-manager commands, on this machine."""
    context = build_context()
    if parsed.command == "install":
        action = partial(service_commands.install, context, parsed.user, parsed.group or parsed.user, parsed.start)
    elif parsed.command == "uninstall":
        action = partial(service_commands.uninstall, context, parsed.keep_data, parsed.yes)
    elif parsed.command == "logs":
        action = partial(service_commands.logs, context, parsed.process, parsed.kind, parsed.follow, parsed.lines)
    else:
        action = partial(getattr(service_commands, parsed.command), context)
    return run_service_command(action)


def run_decoders(parsed: argparse.Namespace) -> int:
    """`sentinel decoders list | enable | disable` on this machine."""
    context = build_context()
    if parsed.decoder_action == "enable":
        action = partial(decoder_commands.enable_decoder, context, parsed.kind, parsed.start)
    elif parsed.decoder_action == "disable":
        action = partial(decoder_commands.disable_decoder, context, parsed.kind)
    else:
        action = partial(decoder_commands.list_decoders, context)
    return run_service_command(action)


def run_doctor() -> int:
    """`sentinel doctor` on this machine.

    The checks are imported here, as SDR Manager's import uvicorn; the
    checkout goes on `sys.path` first, because the certificate check reads
    the checkout's `backend` (not an installed package).
    """
    context = build_context()
    if str(context.checkout) not in sys.path:
        sys.path.insert(0, str(context.checkout))
    from sentinel_app.doctor import build_doctor_context, doctor

    return doctor(build_doctor_context(context.paths, context.checkout, context.control))


def run_import_docker(parsed: argparse.Namespace, geteuid: Callable[[], int] = os.geteuid) -> int:
    """`sentinel import-docker` on this machine. On Linux it needs root: the data folder is the service user's."""
    from sentinel_app.docker_import import DockerCli, DockerImport, ImportOptions

    context = build_context()
    owner = None
    if context.is_linux:
        if geteuid() != 0:
            print("sentinel: import-docker writes to the service's data folder; run it with sudo", file=sys.stderr)
            return service_commands.EXIT_FAILED
        try:
            owner = find_service_owner(parsed.user, parsed.group or parsed.user)
        except InstallationError as error:
            print(f"sentinel: {error}", file=sys.stderr)
            return service_commands.EXIT_FAILED
    options = ImportOptions(
        docker_checkout=(parsed.docker_checkout or context.checkout).expanduser().resolve(),
        project=parsed.project,
        image=parsed.image,
        force=parsed.force,
    )
    return DockerImport(context, options, DockerCli(), owner).run()


def run_maintenance(parsed: argparse.Namespace) -> int:
    """`doctor`, `decoders`, `reset-password`, `update`, `config` or `import-docker`."""
    if parsed.command == IMPORT_DOCKER_COMMAND:
        return run_import_docker(parsed)
    if parsed.command == "doctor":
        return run_doctor()
    if parsed.command == "decoders":
        return run_decoders(parsed)
    if parsed.command == "reset-password":
        # Imported here: it pulls in SDR Manager's package, which this module keeps off its import path.
        from sentinel_app.password_reset import reset_password

        return reset_password()
    if parsed.command == "update":
        return run_update(UpdateContext(find_checkout()))
    if parsed.config_action == "path":
        return config_commands.config_path(native_app_paths())
    return config_commands.config_edit(native_app_paths())


def main(arguments: Sequence[str] | None = None) -> int:
    """Entry point of the `sentinel` script; returns the exit code."""
    given = list(sys.argv[1:] if arguments is None else arguments)
    try:
        if given[:1] == [GUARD_COMMAND]:
            # Not through argparse: the guard's options (`--help`, `--json`) belong to its own parser.
            return run_guard(given[1:], native_app_paths())
        parsed = parse(given)
        if parsed.command == "dev":
            return run_dev(
                parsed.host, parsed.port, parsed.data_directory, parsed.with_local_sdrs, parsed.sdr_manager_port
            )
        if parsed.command in SERVICE_COMMANDS:
            return run_service(parsed)
        if parsed.command != "run":
            return run_maintenance(parsed)
        if parsed.process == SDR_MANAGER_LOCAL_PROCESS:
            return run_sdr_manager_local()
        if parsed.process == DECODER_PROCESS:
            # Replaces this process; returns only when exec is replaced (tests).
            run_decoder(parsed.kind, native_app_paths())
            return 0
        return run_app(parsed.host, parsed.port, parsed.https_port, parsed.service_port)
    except UnsupportedPlatformError as error:
        print(f"sentinel: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":  # pragma: no cover - `python -m sentinel_app.cli`
    sys.exit(main())
