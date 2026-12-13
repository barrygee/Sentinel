"""A file listing the `rtl_tcp`/relay processes this service started, kept across restarts.

Every pair is started in its own session (`AsyncioProcessSpawner`,
`start_new_session=True`) so the supervisor can stop it as one process group.
The other side of that is that nothing else stops it: if this service is killed
before `SupervisorService.stop_all()` finishes (a `SIGKILL` from a service
manager or the dev launcher after its stop timeout, or a crash), its children
carry on, re-parented to init. A leftover `rtl_tcp` then keeps the dongle
and its loopback port, and the next start's `rtl_tcp` cannot bind that port —
which it reports only on stderr before listening on a random port instead, so
the relay quietly connects to the leftover process and streams nothing.

This ledger is how the next start finds them: the supervisor records each pid
it spawns and drops it once the process has exited, and `reap_leftovers()`
(run once at startup, before the first spawn) stops every recorded process
that is still alive. A pid can be reused by an unrelated program after a
reboot, so a process is only stopped while its command line still names the
program that was recorded for it.
"""

from __future__ import annotations

import contextlib
import json
import logging
import os
import signal
import subprocess
from collections.abc import Callable
from pathlib import Path

_logger = logging.getLogger(__name__)

LEDGER_FILE_NAME = "supervised-processes.json"
"""Kept beside this service's database, in its own data folder."""

_PROCESS_LOOKUP_TIMEOUT_S = 5.0


def read_process_command_line(pid: int) -> str | None:
    """Return the running process `pid`'s command line, or `None` if there is no such process.

    `ps -o args=` behaves the same on Linux and macOS, which `/proc` does not.
    """
    try:
        completed = subprocess.run(
            ["ps", "-o", "args=", "-p", str(pid)],
            capture_output=True,
            text=True,
            timeout=_PROCESS_LOOKUP_TIMEOUT_S,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    command_line = completed.stdout.strip()
    return command_line or None


def kill_process_group(pid: int) -> None:
    """`SIGKILL` the process group `pid` leads, or `pid` alone if it leads none.

    The pair's processes lead their own sessions, so the group is the process
    plus anything it forked.
    """
    try:
        os.killpg(pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        with contextlib.suppress(ProcessLookupError, PermissionError):
            os.kill(pid, signal.SIGKILL)


class SupervisedProcessLedger:
    """Records the supervisor's live child processes in a file, and stops leftovers at startup."""

    def __init__(
        self,
        ledger_path: Path | None,
        read_command_line: Callable[[int], str | None] = read_process_command_line,
        kill_process: Callable[[int], None] = kill_process_group,
    ) -> None:
        """`ledger_path=None` keeps the ledger in memory only (tests, and any run without a data folder)."""
        self._ledger_path = ledger_path
        self._read_command_line = read_command_line
        self._kill_process = kill_process
        self._program_by_pid: dict[int, str] = {}

    def record(self, pid: int, program: str) -> None:
        """Remember that this service started `pid`, running `program` (a word its command line contains)."""
        self._program_by_pid[pid] = program
        self._write()

    def forget(self, pid: int) -> None:
        """Drop `pid` once it has exited; a no-op for a pid that was never recorded."""
        if self._program_by_pid.pop(pid, None) is not None:
            self._write()

    def reap_leftovers(self) -> list[int]:
        """Stop every process a previous run recorded that is still running; return their pids.

        Call once at startup, before anything is spawned: every pid in the
        file then belongs to a previous run of this service, which no longer
        exists to stop it.
        """
        stopped_pids: list[int] = []
        for pid, program in self._read_previous_run().items():
            command_line = self._read_command_line(pid)
            if command_line is None or program not in command_line:
                continue  # exited, or the pid now belongs to something else
            _logger.warning(
                "stopping %s (pid %d) left running by a previous run of SDR Manager: %s", program, pid, command_line
            )
            self._kill_process(pid)
            stopped_pids.append(pid)
        self._program_by_pid.clear()
        self._write()
        return stopped_pids

    def _read_previous_run(self) -> dict[int, str]:
        if self._ledger_path is None:
            return {}
        try:
            entries = json.loads(self._ledger_path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return {}
        except (OSError, ValueError) as error:
            _logger.warning("ignoring unreadable %s: %s", self._ledger_path, error)
            return {}
        if not isinstance(entries, list):
            return {}
        previous_run: dict[int, str] = {}
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            pid, program = entry.get("pid"), entry.get("program")
            # Never pid 0/1 or negatives: `killpg` would reach far more than a leftover.
            if isinstance(pid, int) and pid > 1 and isinstance(program, str) and program:
                previous_run[pid] = program
        return previous_run

    def _write(self) -> None:
        if self._ledger_path is None:
            return
        entries = [{"pid": pid, "program": program} for pid, program in sorted(self._program_by_pid.items())]
        temporary_path = self._ledger_path.with_suffix(".tmp")
        try:
            temporary_path.write_text(json.dumps(entries), encoding="utf-8")
            # Atomic, so a kill mid-write never leaves half a file for the next start.
            temporary_path.replace(self._ledger_path)
        except OSError as error:
            # Losing the ledger only loses the leftover clean-up; streaming must go on.
            _logger.warning("could not write %s: %s", self._ledger_path, error)
