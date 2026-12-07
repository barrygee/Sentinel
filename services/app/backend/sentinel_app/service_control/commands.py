"""Running the service manager's command line tools, behind two small seams that tests replace."""

from __future__ import annotations

import os
import subprocess
from collections.abc import Callable, Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class CommandResult:
    """What a finished command returned: its exit code and its output, as text."""

    exit_code: int
    output: str = ""
    error_output: str = ""

    @property
    def succeeded(self) -> bool:
        return self.exit_code == 0


CommandRunner = Callable[[Sequence[str]], CommandResult]
"""Runs one command to the end and returns its result; never raises for a non-zero exit."""

ProcessReplacer = Callable[[Sequence[str]], object]
"""Replaces this process with a command (`logs`, so `--follow` stops on Ctrl-C like the tool itself)."""


class CommandNotFoundError(RuntimeError):
    """The service manager's tool is not on the search path."""


def run_command(arguments: Sequence[str]) -> CommandResult:
    """Run `arguments` and capture its output.

    Raises:
        CommandNotFoundError: the program is not installed.
    """
    try:
        completed = subprocess.run(list(arguments), capture_output=True, text=True, check=False)
    except FileNotFoundError:
        raise CommandNotFoundError(f"`{arguments[0]}` is not installed or not on PATH") from None
    return CommandResult(completed.returncode, completed.stdout, completed.stderr)


def replace_process(arguments: Sequence[str]) -> object:
    """Become `arguments` (searched for on PATH); returns only if a test replaced it.

    Raises:
        CommandNotFoundError: the program is not installed.
    """
    try:
        os.execvp(arguments[0], list(arguments))
    except FileNotFoundError:
        raise CommandNotFoundError(f"`{arguments[0]}` is not installed or not on PATH") from None
    return None  # pragma: no cover - execvp only returns by raising
