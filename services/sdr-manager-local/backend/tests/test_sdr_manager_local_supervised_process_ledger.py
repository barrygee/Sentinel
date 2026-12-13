"""`SupervisedProcessLedger`: the file of supervised pids, and stopping a previous run's leftovers.

The two OS helpers run against real short-lived `sleep` processes: what they
must get right is how `ps` and process-group signals actually behave, which a
fake would only restate.
"""

from __future__ import annotations

import json
import logging
import os
import signal
import subprocess
from collections.abc import Iterator
from pathlib import Path

import pytest

from sentinel_sdr_manager_local.services import supervised_process_ledger
from sentinel_sdr_manager_local.services.supervised_process_ledger import (
    LEDGER_FILE_NAME,
    SupervisedProcessLedger,
    kill_process_group,
    read_process_command_line,
)

LOGGER_NAME = "sentinel_sdr_manager_local.services.supervised_process_ledger"


@pytest.fixture
def sleeper() -> Iterator[subprocess.Popen[bytes]]:
    """A real process in its own session, as the supervisor starts its pairs; always reaped."""
    process = subprocess.Popen(
        ["sleep", "300"], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    )
    yield process
    if process.poll() is None:
        process.kill()
    process.wait()


class FakeProcessTable:
    """Scripted command lines per pid, recording every kill instead of sending it."""

    def __init__(self, command_line_by_pid: dict[int, str]) -> None:
        self._command_line_by_pid = command_line_by_pid
        self.killed: list[int] = []

    def read_command_line(self, pid: int) -> str | None:
        return self._command_line_by_pid.get(pid)

    def kill(self, pid: int) -> None:
        self.killed.append(pid)


def write_previous_run(ledger_path: Path, entries: object) -> None:
    ledger_path.write_text(json.dumps(entries), encoding="utf-8")


def ledger_entries(ledger_path: Path) -> object:
    return json.loads(ledger_path.read_text(encoding="utf-8"))


class TestReadProcessCommandLine:
    def test_returns_a_running_processes_command_line(self, sleeper: subprocess.Popen[bytes]) -> None:
        assert read_process_command_line(sleeper.pid) == "sleep 300"

    def test_returns_none_for_a_process_that_has_exited(self, sleeper: subprocess.Popen[bytes]) -> None:
        sleeper.kill()
        sleeper.wait()

        assert read_process_command_line(sleeper.pid) is None

    def test_returns_none_when_ps_cannot_run(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def missing_ps(*_args: object, **_kwargs: object) -> subprocess.CompletedProcess[str]:
            raise FileNotFoundError("ps")

        monkeypatch.setattr(supervised_process_ledger.subprocess, "run", missing_ps)

        assert read_process_command_line(os.getpid()) is None

    def test_returns_none_when_ps_hangs(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def hung_ps(*_args: object, **_kwargs: object) -> subprocess.CompletedProcess[str]:
            raise subprocess.TimeoutExpired("ps", 5.0)

        monkeypatch.setattr(supervised_process_ledger.subprocess, "run", hung_ps)

        assert read_process_command_line(os.getpid()) is None


class TestKillProcessGroup:
    def test_kills_a_process_that_leads_its_own_group(self, sleeper: subprocess.Popen[bytes]) -> None:
        kill_process_group(sleeper.pid)

        assert sleeper.wait(timeout=5) == -signal.SIGKILL

    def test_falls_back_to_the_lone_pid_when_it_leads_no_group(
        self, sleeper: subprocess.Popen[bytes], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def no_such_group(_pid: int, _signal: int) -> None:
            raise ProcessLookupError

        monkeypatch.setattr(supervised_process_ledger.os, "killpg", no_such_group)

        kill_process_group(sleeper.pid)

        assert sleeper.wait(timeout=5) == -signal.SIGKILL

    def test_a_process_that_is_already_gone_is_not_an_error(self, monkeypatch: pytest.MonkeyPatch) -> None:
        sent: list[tuple[str, int]] = []

        def gone_group(pid: int, _signal: int) -> None:
            sent.append(("killpg", pid))
            raise ProcessLookupError

        def gone_process(pid: int, _signal: int) -> None:
            sent.append(("kill", pid))
            raise PermissionError

        monkeypatch.setattr(supervised_process_ledger.os, "killpg", gone_group)
        monkeypatch.setattr(supervised_process_ledger.os, "kill", gone_process)

        kill_process_group(4242)

        assert sent == [("killpg", 4242), ("kill", 4242)]


class TestRecordAndForget:
    def test_the_ledger_file_lives_beside_the_database(self) -> None:
        assert LEDGER_FILE_NAME == "supervised-processes.json"

    def test_record_writes_every_live_pid_in_pid_order(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        ledger = SupervisedProcessLedger(ledger_path)

        ledger.record(2002, "rtl_tcp_relay")
        ledger.record(2001, "rtl_tcp")

        assert ledger_entries(ledger_path) == [
            {"pid": 2001, "program": "rtl_tcp"},
            {"pid": 2002, "program": "rtl_tcp_relay"},
        ]
        assert not ledger_path.with_suffix(".tmp").exists()

    def test_forget_drops_an_exited_pid(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        ledger = SupervisedProcessLedger(ledger_path)
        ledger.record(2001, "rtl_tcp")
        ledger.record(2002, "rtl_tcp_relay")

        ledger.forget(2001)

        assert ledger_entries(ledger_path) == [{"pid": 2002, "program": "rtl_tcp_relay"}]

    def test_forgetting_an_unrecorded_pid_does_not_touch_the_file(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        ledger = SupervisedProcessLedger(ledger_path)

        ledger.forget(2001)

        assert not ledger_path.exists()

    def test_a_ledger_without_a_path_writes_nothing(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.chdir(tmp_path)  # a relative write would land here
        ledger = SupervisedProcessLedger(None)

        ledger.record(2001, "rtl_tcp")
        ledger.forget(2001)

        assert list(tmp_path.rglob(f"*{Path(LEDGER_FILE_NAME).stem}*")) == []
        assert list(tmp_path.rglob("*.tmp")) == []

    def test_an_unwritable_ledger_is_logged_and_streaming_goes_on(
        self, tmp_path: Path, caplog: pytest.LogCaptureFixture
    ) -> None:
        ledger = SupervisedProcessLedger(tmp_path / "missing-folder" / LEDGER_FILE_NAME)

        with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
            ledger.record(2001, "rtl_tcp")

        assert "could not write" in caplog.text


class TestReapLeftovers:
    def test_stops_a_recorded_process_that_is_still_running(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        write_previous_run(ledger_path, [{"pid": 3001, "program": "rtl_tcp"}])
        processes = FakeProcessTable({3001: "/opt/homebrew/bin/rtl_tcp -a 127.0.0.1 -p 14000 -d 0"})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        assert ledger.reap_leftovers() == [3001]
        assert processes.killed == [3001]

    def test_leaves_alone_a_pid_now_running_another_program(self, tmp_path: Path) -> None:
        """Pids are reused, most of all after a reboot: only the recorded program may be stopped."""
        ledger_path = tmp_path / LEDGER_FILE_NAME
        write_previous_run(ledger_path, [{"pid": 3001, "program": "rtl_tcp"}])
        processes = FakeProcessTable({3001: "/usr/bin/some-unrelated-daemon"})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        assert ledger.reap_leftovers() == []
        assert processes.killed == []

    def test_skips_a_recorded_process_that_has_exited(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        write_previous_run(ledger_path, [{"pid": 3001, "program": "rtl_tcp"}])
        processes = FakeProcessTable({})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        assert ledger.reap_leftovers() == []
        assert processes.killed == []

    def test_logs_each_process_it_stops(self, tmp_path: Path, caplog: pytest.LogCaptureFixture) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        write_previous_run(ledger_path, [{"pid": 3002, "program": "rtl_tcp_relay"}])
        processes = FakeProcessTable({3002: "python rtl_tcp_relay.py"})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
            ledger.reap_leftovers()

        assert "stopping rtl_tcp_relay (pid 3002) left running by a previous run" in caplog.text

    def test_empties_the_ledger_and_forgets_what_this_run_recorded_before(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        write_previous_run(ledger_path, [{"pid": 3001, "program": "rtl_tcp"}])
        processes = FakeProcessTable({3001: "rtl_tcp"})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        ledger.reap_leftovers()

        assert ledger_entries(ledger_path) == []
        ledger.record(4001, "rtl_tcp")
        assert ledger_entries(ledger_path) == [{"pid": 4001, "program": "rtl_tcp"}]

    def test_a_real_leftover_is_killed_and_a_reused_pid_survives(
        self, tmp_path: Path, sleeper: subprocess.Popen[bytes]
    ) -> None:
        """End to end with the real helpers: `ps` to recognise it, a group SIGKILL to stop it."""
        bystander = subprocess.Popen(
            ["sleep", "301"], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        try:
            ledger_path = tmp_path / LEDGER_FILE_NAME
            previous_run = SupervisedProcessLedger(ledger_path)
            previous_run.record(sleeper.pid, "sleep 300")
            previous_run.record(bystander.pid, "rtl_tcp")

            stopped = SupervisedProcessLedger(ledger_path).reap_leftovers()

            assert stopped == [sleeper.pid]
            assert sleeper.wait(timeout=5) == -signal.SIGKILL
            assert bystander.poll() is None
        finally:
            bystander.kill()
            bystander.wait()

    def test_a_ledger_without_a_path_has_nothing_to_reap(self) -> None:
        processes = FakeProcessTable({})

        assert SupervisedProcessLedger(None, processes.read_command_line, processes.kill).reap_leftovers() == []

    def test_no_ledger_file_means_a_first_start(self, tmp_path: Path) -> None:
        processes = FakeProcessTable({})
        ledger = SupervisedProcessLedger(tmp_path / LEDGER_FILE_NAME, processes.read_command_line, processes.kill)

        assert ledger.reap_leftovers() == []

    @pytest.mark.parametrize("contents", ["{not json", ""])
    def test_an_unreadable_ledger_is_logged_and_ignored(
        self, tmp_path: Path, caplog: pytest.LogCaptureFixture, contents: str
    ) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        ledger_path.write_text(contents, encoding="utf-8")
        processes = FakeProcessTable({})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
            assert ledger.reap_leftovers() == []

        assert "ignoring unreadable" in caplog.text

    def test_a_ledger_path_that_cannot_be_read_is_ignored(
        self, tmp_path: Path, caplog: pytest.LogCaptureFixture
    ) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        ledger_path.mkdir()  # reading a folder raises an OSError other than FileNotFoundError
        processes = FakeProcessTable({})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
            assert ledger.reap_leftovers() == []

        assert "ignoring unreadable" in caplog.text

    def test_a_ledger_that_is_not_a_list_is_ignored(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / LEDGER_FILE_NAME
        write_previous_run(ledger_path, {"pid": 3001, "program": "rtl_tcp"})
        processes = FakeProcessTable({3001: "rtl_tcp"})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        assert ledger.reap_leftovers() == []
        assert processes.killed == []

    @pytest.mark.parametrize(
        "entry",
        [
            "3001",
            {"pid": 1, "program": "rtl_tcp"},
            {"pid": 0, "program": "rtl_tcp"},
            {"pid": -3001, "program": "rtl_tcp"},
            {"pid": "3001", "program": "rtl_tcp"},
            {"pid": 3001, "program": ""},
            {"pid": 3001, "program": 7},
            {"program": "rtl_tcp"},
        ],
    )
    def test_a_malformed_or_dangerous_entry_is_never_signalled(self, tmp_path: Path, entry: object) -> None:
        """pid 1, 0 and negatives would make `killpg`/`kill` reach far beyond one leftover."""
        ledger_path = tmp_path / LEDGER_FILE_NAME
        write_previous_run(ledger_path, [entry, {"pid": 3002, "program": "rtl_tcp"}])
        processes = FakeProcessTable({1: "rtl_tcp", 0: "rtl_tcp", -3001: "rtl_tcp", 3001: "rtl_tcp", 3002: "rtl_tcp"})
        ledger = SupervisedProcessLedger(ledger_path, processes.read_command_line, processes.kill)

        assert ledger.reap_leftovers() == [3002]
        assert processes.killed == [3002]
