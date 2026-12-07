"""`sentinel guard …`: the request guard's operator commands, for the native app (ADR 0008, 0009; task 2.8b).

It runs `backend.platform.security.cli` with the main app's environment, so the
policy file and `GUARD_PROFILE` (`sentinel`) are the ones the app uses, and
`routes` lists the main app's routes unless another `module:attribute` is given.

The native app keeps its bans in its own memory (no Redis), out of this
process's reach, so `bans`, `ban` and `unban` say so instead of failing.
"""

from __future__ import annotations

import sys
from collections.abc import Callable, Sequence

from sentinel_app.launcher import DEFAULT_PORT, prepare_process
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_commands import EXIT_FAILED

APP_REFERENCE = "sentinel_app.asgi:app"
BAN_COMMANDS = frozenset({"bans", "ban", "unban"})
NATIVE_BANS_MESSAGE = (
    "sentinel: the native app keeps its bans in its own memory, which this command can't reach. "
    "Each ban ends by itself; `sentinel restart` lifts them all at once."
)


def guard_arguments(arguments: Sequence[str]) -> list[str]:
    """`arguments` with the main app added to a bare `routes`."""
    given = list(arguments)
    if given[:1] == ["routes"] and not any(":" in argument for argument in given[1:] if not argument.startswith("-")):
        return ["routes", APP_REFERENCE, *given[1:]]
    return given


def _security_cli(arguments: list[str]) -> int:
    """The guard's own command line; imported only now, after the environment is set."""
    from backend.platform.security.cli import main

    return main(arguments, prog="sentinel guard")


def run_guard(
    arguments: Sequence[str],
    paths: NativeAppPaths,
    prepare: Callable[[NativeAppPaths, int], None] = prepare_process,
    security_cli: Callable[[list[str]], int] = _security_cli,
) -> int:
    """Run one guard command against the native app's policy and profile; returns its exit code."""
    if arguments[:1] and arguments[0] in BAN_COMMANDS:
        print(NATIVE_BANS_MESSAGE, file=sys.stderr)
        return EXIT_FAILED
    prepare(paths, DEFAULT_PORT)
    return security_cli(guard_arguments(arguments))
