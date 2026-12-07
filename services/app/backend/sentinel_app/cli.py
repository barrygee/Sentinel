"""The `sentinel` command (ADR 0009).

So far it has one command, `sentinel run`, which runs one process in the
foreground:

- `sentinel run app`: the main app on its three listeners (`listeners.py`):
  HTTP on :8080 and HTTPS on :8444 on every address, and the service listener
  on 127.0.0.1:8081;
- `sentinel run decoder <kind>`: one decoder (`sentinel_app.decoders`).

The service manager runs the same commands; `install`, `start`, `status` and
the rest come later.

This module imports neither `backend` nor uvicorn at the top: the launcher
must set the environment before `backend`'s settings are built.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence

from sentinel_app.decoders import DECODER_PROGRAMS, run_decoder
from sentinel_app.launcher import (
    DEFAULT_HOST,
    DEFAULT_HTTPS_PORT,
    DEFAULT_PORT,
    DEFAULT_SERVICE_PORT,
    prepare_process,
)
from sentinel_app.native_paths import UnsupportedPlatformError, native_app_paths

APP_PROCESS = "app"
DECODER_PROCESS = "decoder"
RUNNABLE_PROCESSES = (APP_PROCESS, DECODER_PROCESS)


def build_parser() -> argparse.ArgumentParser:
    """The command line: `sentinel run app [--host HOST] [--port PORT] [--https-port PORT | --no-https]
    [--service-port PORT]` or `sentinel run decoder KIND`."""
    parser = argparse.ArgumentParser(prog="sentinel", description="Run Sentinel without Docker.")
    commands = parser.add_subparsers(dest="command", required=True)
    run_command = commands.add_parser("run", help="run one Sentinel process in the foreground")
    run_command.add_argument("process", choices=RUNNABLE_PROCESSES, help="the process to run")
    run_command.add_argument(
        "kind", nargs="?", choices=tuple(DECODER_PROGRAMS), help="the decoder to run (decoder only)"
    )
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
    """Parse the command line; a decoder needs a kind and the app takes none (usage error, exit 2)."""
    parser = build_parser()
    parsed = parser.parse_args(arguments)
    if parsed.process == DECODER_PROCESS and parsed.kind is None:
        parser.error(f"`run decoder` needs a kind: one of {', '.join(DECODER_PROGRAMS)}")
    if parsed.process == APP_PROCESS and parsed.kind is not None:
        parser.error("`run app` takes no decoder kind")
    return parsed


def run_app(host: str, port: int, https_port: int | None, service_port: int) -> int:
    """Prepare the environment, then serve the main app on its listeners until SIGINT or SIGTERM;
    returns the exit code.

    The app is imported first (it sets up logging), then the native
    credentials are brought up to date for the HTTPS certificate. Without one
    the page is served over HTTP only.
    """
    paths = native_app_paths()
    prepare_process(paths, port)

    from sentinel_app.asgi import app
    from sentinel_app.https_certificate import ensure_app_certificate
    from sentinel_app.listeners import app_listeners
    from sentinel_app.multi_server import run_listeners

    tls = ensure_app_certificate(paths.credentials_directory) if https_port is not None else None
    return run_listeners(app, app_listeners(host, port, https_port, service_port, tls))


def main(arguments: Sequence[str] | None = None) -> int:
    """Entry point of the `sentinel` script; returns the exit code."""
    parsed = parse(arguments)
    try:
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
