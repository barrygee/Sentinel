"""The `sentinel` command (ADR 0009).

So far it has one command, `sentinel run`, which runs one process in the
foreground:

- `sentinel run app`: the main app on one HTTP listener (127.0.0.1:8080
  unless told otherwise);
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
from sentinel_app.launcher import DEFAULT_HOST, DEFAULT_PORT, prepare_process
from sentinel_app.native_paths import UnsupportedPlatformError, native_app_paths

APP_PROCESS = "app"
DECODER_PROCESS = "decoder"
RUNNABLE_PROCESSES = (APP_PROCESS, DECODER_PROCESS)


def build_parser() -> argparse.ArgumentParser:
    """The command line: `sentinel run app [--host HOST] [--port PORT]` or `sentinel run decoder KIND`."""
    parser = argparse.ArgumentParser(prog="sentinel", description="Run Sentinel without Docker.")
    commands = parser.add_subparsers(dest="command", required=True)
    run_command = commands.add_parser("run", help="run one Sentinel process in the foreground")
    run_command.add_argument("process", choices=RUNNABLE_PROCESSES, help="the process to run")
    run_command.add_argument(
        "kind", nargs="?", choices=tuple(DECODER_PROGRAMS), help="the decoder to run (decoder only)"
    )
    run_command.add_argument("--host", default=DEFAULT_HOST, help=f"address to listen on (default {DEFAULT_HOST})")
    run_command.add_argument(
        "--port", type=int, default=DEFAULT_PORT, help=f"port to listen on (default {DEFAULT_PORT})"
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
    parsed = parse(arguments)
    try:
        if parsed.process == DECODER_PROCESS:
            # Replaces this process; returns only when exec is replaced (tests).
            run_decoder(parsed.kind, native_app_paths())
        else:
            run_app(parsed.host, parsed.port)
    except UnsupportedPlatformError as error:
        print(f"sentinel: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":  # pragma: no cover - `python -m sentinel_app.cli`
    sys.exit(main())
