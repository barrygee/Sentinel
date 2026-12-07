"""The `sentinel` command (ADR 0009).

So far it has one command: `sentinel run app`, which runs the main app in the
foreground on one HTTP listener (127.0.0.1:8080 unless told otherwise). The
service manager runs the same command; `install`, `start`, `status` and the
rest come later.

This module imports neither `backend` nor uvicorn at the top: the launcher
must set the environment before `backend`'s settings are built.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence

from sentinel_app.launcher import DEFAULT_HOST, DEFAULT_PORT, prepare_process
from sentinel_app.native_paths import UnsupportedPlatformError, native_app_paths

RUNNABLE_PROCESSES = ("app",)


def build_parser() -> argparse.ArgumentParser:
    """The command line: `sentinel run app [--host HOST] [--port PORT]`."""
    parser = argparse.ArgumentParser(prog="sentinel", description="Run Sentinel without Docker.")
    commands = parser.add_subparsers(dest="command", required=True)
    run_command = commands.add_parser("run", help="run one Sentinel process in the foreground")
    run_command.add_argument("process", choices=RUNNABLE_PROCESSES, help="the process to run")
    run_command.add_argument("--host", default=DEFAULT_HOST, help=f"address to listen on (default {DEFAULT_HOST})")
    run_command.add_argument(
        "--port", type=int, default=DEFAULT_PORT, help=f"port to listen on (default {DEFAULT_PORT})"
    )
    return parser


def run_app(host: str, port: int) -> None:
    """Prepare the environment, then serve the main app until SIGINT or SIGTERM.

    `proxy_headers=False`: nothing sits in front of the app, so no client may
    say where a request came from (the guard decides from the socket's address).
    """
    prepare_process(native_app_paths(), port)

    import uvicorn

    from sentinel_app.asgi import app

    uvicorn.run(app, host=host, port=port, proxy_headers=False, log_config=None)


def main(arguments: Sequence[str] | None = None) -> int:
    """Entry point of the `sentinel` script; returns the exit code."""
    parsed = build_parser().parse_args(arguments)
    try:
        run_app(parsed.host, parsed.port)
    except UnsupportedPlatformError as error:
        print(f"sentinel: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":  # pragma: no cover - `python -m sentinel_app.cli`
    sys.exit(main())
