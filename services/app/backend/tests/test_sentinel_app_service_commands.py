"""`sentinel install`, `uninstall`, `start`, `stop`, `restart`, `status` and `logs` (`sentinel_app.service_commands`).

Each command gets a fake service manager and real temporary folders; the
credentials step and the account lookup are replaced, and `chown` recorded.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from sentinel_app import decoder_commands, service_commands
from sentinel_app.native_paths import LegacyPaths, NativeAppPaths
from sentinel_app.service_commands import CommandContext, CommandFailure, ask_on_terminal, run_service_command
from sentinel_app.service_control import installation
from sentinel_app.service_control.commands import CommandNotFoundError
from sentinel_app.service_control.control import ProcessStatus, ServiceControlError
from sentinel_app.service_control.installation import InstallationError, ServiceOwner
from sentinel_app.service_units.layout import ServiceLayout

OWNER = ServiceOwner("sentinel", "sentinel", 990, 991)


class FakeControl:
    """A service manager that records what it was asked to do."""

    def __init__(self, installed: bool = True, statuses: list[ProcessStatus] | None = None) -> None:
        self.installed = installed
        self.calls: list[tuple] = []
        self.status_list = statuses or []
        self.written = [Path("/etc/systemd/system/sentinel-app.service")]
        self.decoders: list[str] = []

    def is_installed(self) -> bool:
        return self.installed

    def install(self, layout: ServiceLayout, start: bool) -> list[Path]:
        self.calls.append(("install", layout, start))
        return self.written

    def uninstall(self) -> list[Path]:
        self.calls.append(("uninstall",))
        return self.written

    def start(self) -> None:
        self.calls.append(("start",))

    def stop(self) -> None:
        self.calls.append(("stop",))

    def restart(self) -> None:
        self.calls.append(("restart",))

    def statuses(self) -> list[ProcessStatus]:
        return self.status_list

    def logs_command(self, process: str | None, decoder_kind: str | None, follow: bool, lines: int) -> list[str]:
        if process == "radio":
            raise ValueError("unknown process 'radio'")
        return ["journalctl", str(process), str(decoder_kind), str(follow), str(lines)]

    def enabled_decoder_kinds(self) -> list[str]:
        return self.decoders

    def enable_decoder(self, layout: ServiceLayout, decoder_kind: str, start: bool) -> list[Path]:
        self.calls.append(("enable_decoder", layout, decoder_kind, start))
        return self.written

    def disable_decoder(self, decoder_kind: str) -> list[Path]:
        self.calls.append(("disable_decoder", decoder_kind))
        return self.written


@pytest.fixture(autouse=True)
def chowned(monkeypatch: pytest.MonkeyPatch) -> list[tuple[Path, int, int]]:
    calls: list[tuple[Path, int, int]] = []
    monkeypatch.setattr(
        installation.os,
        "chown",
        lambda path, user_id, group_id, follow_symlinks=True: calls.append((Path(path), user_id, group_id)),
    )
    return calls


def make_context(
    tmp_path: Path, control: FakeControl, *, is_linux: bool = True, is_root: bool = True, **extra
) -> CommandContext:
    paths = NativeAppPaths(
        tmp_path / "etc" / "sentinel.env", tmp_path / "data", None if is_linux else tmp_path / "logs"
    )
    return CommandContext(
        paths=paths,
        checkout=tmp_path / "checkout",
        control=control,
        is_linux=is_linux,
        is_root=is_root,
        confirm=extra.pop("confirm", lambda question: pytest.fail("asked a question")),
        make_credentials=extra.pop("make_credentials", lambda paths, checkout: None),
        find_owner=extra.pop("find_owner", lambda user, group: OWNER),
        become=extra.pop("become", lambda command: pytest.fail("ran a command")),
        **extra,
    )


class TestInstall:
    def test_prepares_the_machine_installs_and_starts_as_the_named_account(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        control = FakeControl(installed=False)
        looked_up: list[tuple[str, str]] = []

        def find_owner(user: str, group: str) -> ServiceOwner:
            looked_up.append((user, group))
            return OWNER

        context = make_context(tmp_path, control, find_owner=find_owner)

        assert service_commands.install(context, "radio", "radio", start=True) == 0

        assert looked_up == [("radio", "radio")]
        assert control.calls == [("install", ServiceLayout(context.checkout, context.paths, "radio", "radio"), True)]
        assert context.paths.env_file.is_file()
        output = capsys.readouterr()
        assert "wrote /etc/systemd/system/sentinel-app.service" in output.out
        assert f"created {context.paths.env_file}" in output.out
        assert "Sentinel is running and starts at boot." in output.out
        # The checkout has no venv here, so the operator is told the units can't start yet.
        assert "does not exist yet" in output.err

    def test_no_start_says_how_to_start_and_an_existing_env_file_is_not_mentioned(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        control = FakeControl(installed=False)
        context = make_context(tmp_path, control)
        context.paths.env_file.parent.mkdir(parents=True)
        context.paths.env_file.write_text("")
        executable = context.checkout / "backend" / ".venv" / "bin" / "sentinel"
        executable.parent.mkdir(parents=True)
        executable.write_text("")

        service_commands.install(context, "sentinel", "sentinel", start=False)

        output = capsys.readouterr()
        assert control.calls[0][2] is False
        assert "start it with `sentinel start`" in output.out
        assert "created" not in output.out
        assert output.err == ""

    def test_macos_looks_up_no_account(self, tmp_path: Path) -> None:
        control = FakeControl(installed=False)
        context = make_context(
            tmp_path, control, is_linux=False, is_root=False, find_owner=lambda user, group: pytest.fail("looked up")
        )

        assert service_commands.install(context, "sentinel", "sentinel", start=True) == 0
        assert control.calls[0][0] == "install"

    def test_linux_without_root_is_refused_before_anything_changes(self, tmp_path: Path) -> None:
        control = FakeControl(installed=False)
        context = make_context(tmp_path, control, is_root=False)

        with pytest.raises(CommandFailure, match=r"`sentinel install` changes system services; run it with sudo"):
            service_commands.install(context, "sentinel", "sentinel", start=True)
        assert control.calls == [] and not context.paths.data_directory.exists()

    def test_a_credentials_failure_stops_before_the_units_are_written(self, tmp_path: Path) -> None:
        def refuse(paths: NativeAppPaths, checkout: Path) -> None:
            raise InstallationError("the credentials could not be made: boom")

        control = FakeControl(installed=False)

        with pytest.raises(InstallationError):
            service_commands.install(
                make_context(tmp_path, control, make_credentials=refuse), "sentinel", "sentinel", True
            )
        assert control.calls == []


class TestInstallMovesAnOlderInstallsDataIn:
    @staticmethod
    def legacy_with_data(tmp_path: Path) -> LegacyPaths:
        legacy = LegacyPaths(tmp_path / "var-lib-sentinel", tmp_path / "etc-sentinel" / "sentinel.env", None)
        legacy.data_directory.mkdir()
        (legacy.data_directory / "sentinel.db").write_text("old database")
        return legacy

    def test_stops_the_running_services_then_moves_the_data_before_preparing_and_installing(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        legacy = self.legacy_with_data(tmp_path)
        control = FakeControl(installed=True)
        context = make_context(tmp_path, control, legacy=legacy)

        service_commands.install(context, "sentinel", "sentinel", start=True)

        assert [call[0] for call in control.calls] == ["stop", "install"]
        assert (context.paths.data_directory / "sentinel.db").read_text() == "old database"
        assert not legacy.data_directory.exists()
        assert f"moved {legacy.data_directory} to {context.paths.data_directory}" in capsys.readouterr().out

    def test_nothing_installed_yet_means_nothing_to_stop(self, tmp_path: Path) -> None:
        control = FakeControl(installed=False)
        context = make_context(tmp_path, control, legacy=self.legacy_with_data(tmp_path))

        service_commands.install(context, "sentinel", "sentinel", start=True)

        assert [call[0] for call in control.calls] == ["install"]
        assert (context.paths.data_directory / "sentinel.db").is_file()

    def test_data_already_in_the_checkout_is_kept_and_the_old_folder_named(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        legacy = self.legacy_with_data(tmp_path)
        control = FakeControl(installed=True)
        context = make_context(tmp_path, control, legacy=legacy)
        context.paths.data_directory.mkdir()
        (context.paths.data_directory / "sentinel.db").write_text("new database")

        service_commands.install(context, "sentinel", "sentinel", start=True)

        assert [call[0] for call in control.calls] == ["install"]
        assert (context.paths.data_directory / "sentinel.db").read_text() == "new database"
        assert (legacy.data_directory / "sentinel.db").read_text() == "old database"
        error = capsys.readouterr().err
        assert f"note: {legacy.data_directory} holds an older install's data" in error
        assert "so it was left where it is" in error

    def test_with_no_old_data_nothing_is_moved_or_said(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        legacy = LegacyPaths(tmp_path / "var-lib-sentinel", tmp_path / "etc-sentinel" / "sentinel.env", None)
        context = make_context(tmp_path, FakeControl(installed=True), legacy=legacy)

        service_commands.install(context, "sentinel", "sentinel", start=True)

        output = capsys.readouterr()
        assert "moved" not in output.out
        assert "note:" not in output.err


class TestUninstall:
    def prepared(self, tmp_path: Path, control: FakeControl, **extra) -> CommandContext:
        context = make_context(tmp_path, control, **extra)
        context.paths.data_directory.mkdir(parents=True)
        context.paths.env_file.parent.mkdir(parents=True)
        context.paths.env_file.write_text("")
        return context

    def test_keep_data_removes_only_the_services(self, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
        control = FakeControl()
        context = self.prepared(tmp_path, control)

        assert service_commands.uninstall(context, keep_data=True, assume_yes=False) == 0

        assert control.calls == [("uninstall",)]
        assert context.paths.data_directory.is_dir() and context.paths.env_file.is_file()
        assert f"Its data is kept in {context.paths.data_directory}" in capsys.readouterr().out

    def test_a_yes_deletes_the_data_after_removing_the_services(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        control = FakeControl()
        context = self.prepared(tmp_path, control, confirm=lambda question: True)

        assert service_commands.uninstall(context, keep_data=False, assume_yes=False) == 0

        assert control.calls == [("uninstall",)]
        assert not context.paths.data_directory.exists() and not context.paths.env_file.exists()
        output = capsys.readouterr().out
        assert f"  {context.paths.data_directory}\n" in output
        assert f"deleted {context.paths.data_directory}" in output

    def test_yes_on_the_command_line_asks_nothing(self, tmp_path: Path) -> None:
        context = self.prepared(tmp_path, FakeControl())

        service_commands.uninstall(context, keep_data=False, assume_yes=True)

        assert not context.paths.data_directory.exists()

    def test_a_no_leaves_everything_as_it_was(self, tmp_path: Path) -> None:
        control = FakeControl()
        context = self.prepared(tmp_path, control, confirm=lambda question: False)

        with pytest.raises(CommandFailure, match="nothing removed; pass --keep-data"):
            service_commands.uninstall(context, keep_data=False, assume_yes=False)
        assert control.calls == []
        assert context.paths.data_directory.is_dir()

    def test_with_no_data_left_nothing_is_asked(self, tmp_path: Path) -> None:
        control = FakeControl()

        assert service_commands.uninstall(make_context(tmp_path, control), keep_data=False, assume_yes=False) == 0
        assert control.calls == [("uninstall",)]

    def test_linux_without_root_is_refused(self, tmp_path: Path) -> None:
        with pytest.raises(CommandFailure, match="run it with sudo"):
            service_commands.uninstall(make_context(tmp_path, FakeControl(), is_root=False), True, False)


class TestStartStopRestart:
    @pytest.mark.parametrize("command", ["start", "restart"])
    def test_recreates_a_missing_sdr_manager_folder_for_the_data_folders_owner_first(
        self, tmp_path: Path, chowned: list[tuple[Path, int, int]], command: str
    ) -> None:
        control = FakeControl()
        context = make_context(tmp_path, control)
        context.paths.data_directory.mkdir(parents=True)
        status = context.paths.data_directory.stat()

        assert getattr(service_commands, command)(context) == 0

        assert control.calls == [(command,)]
        sdr_manager_folder = context.paths.data_directory / "sdr-manager-local"
        assert sdr_manager_folder.is_dir()
        assert (sdr_manager_folder, status.st_uid, status.st_gid) in chowned

    def test_macos_hands_nothing_over(self, tmp_path: Path, chowned: list[tuple[Path, int, int]]) -> None:
        context = make_context(tmp_path, FakeControl(), is_linux=False, is_root=False)

        service_commands.start(context)

        assert chowned == []
        assert (context.paths.data_directory / "sdr-manager-local").is_dir()

    def test_stop(self, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
        control = FakeControl()

        assert service_commands.stop(make_context(tmp_path, control)) == 0
        assert control.calls == [("stop",)]
        assert "Sentinel is stopped" in capsys.readouterr().out

    @pytest.mark.parametrize("command", ["start", "stop", "restart"])
    def test_not_installed_says_to_install(self, tmp_path: Path, command: str) -> None:
        control = FakeControl(installed=False)

        with pytest.raises(CommandFailure, match="run `sentinel install` first"):
            getattr(service_commands, command)(make_context(tmp_path, control))
        assert control.calls == []

    @pytest.mark.parametrize("command", ["start", "stop", "restart"])
    def test_linux_without_root_is_refused(self, tmp_path: Path, command: str) -> None:
        with pytest.raises(CommandFailure, match=f"`sentinel {command}` changes system services"):
            getattr(service_commands, command)(make_context(tmp_path, FakeControl(), is_root=False))


class TestStatus:
    def test_all_running_exits_zero_with_one_aligned_line_each(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        control = FakeControl(
            statuses=[ProcessStatus("sentinel-app.service", True, "active"), ProcessStatus("short", True, "active")]
        )

        assert service_commands.status(make_context(tmp_path, control, is_root=False)) == 0
        assert capsys.readouterr().out == "● sentinel-app.service  active\n● short                 active\n"

    def test_one_not_running_exits_three(self, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
        control = FakeControl(
            statuses=[ProcessStatus("app", True, "active"), ProcessStatus("decoder", False, "failed")]
        )

        assert service_commands.status(make_context(tmp_path, control)) == 3
        assert "○ decoder  failed" in capsys.readouterr().out

    def test_installed_with_nothing_enabled_exits_three(self, tmp_path: Path) -> None:
        assert service_commands.status(make_context(tmp_path, FakeControl(statuses=[]))) == 3

    def test_not_installed_says_so_and_exits_three(self, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
        assert service_commands.status(make_context(tmp_path, FakeControl(installed=False))) == 3
        assert "not installed" in capsys.readouterr().out


class TestLogs:
    def test_becomes_the_service_managers_log_command(self, tmp_path: Path) -> None:
        became: list[list[str]] = []
        context = make_context(tmp_path, FakeControl(), is_root=False, become=became.append)

        assert service_commands.logs(context, "decoder", "aprs", follow=True, lines=20) == 0
        assert became == [["journalctl", "decoder", "aprs", "True", "20"]]

    def test_an_unknown_process_is_a_failure_with_its_message(self, tmp_path: Path) -> None:
        with pytest.raises(CommandFailure, match="unknown process 'radio'"):
            service_commands.logs(make_context(tmp_path, FakeControl()), "radio", None, follow=False, lines=5)


class TestRunServiceCommand:
    def test_passes_the_exit_code_through(self) -> None:
        assert run_service_command(lambda: 3) == 3

    @pytest.mark.parametrize(
        "error",
        [
            CommandFailure("run it with sudo"),
            InstallationError("no such user"),
            ServiceControlError("systemctl failed"),
            CommandNotFoundError("`journalctl` is not installed"),
        ],
    )
    def test_an_expected_failure_prints_its_message_and_exits_one(
        self, error: Exception, capsys: pytest.CaptureFixture[str]
    ) -> None:
        def fail() -> int:
            raise error

        assert run_service_command(fail) == 1
        assert capsys.readouterr().err == f"sentinel: {error}\n"

    def test_an_unexpected_error_is_not_swallowed(self) -> None:
        def crash() -> int:
            raise KeyError("bug")

        with pytest.raises(KeyError):
            run_service_command(crash)


class FakeStdin:
    def __init__(self, is_terminal: bool) -> None:
        self.is_terminal = is_terminal

    def isatty(self) -> bool:
        return self.is_terminal


class TestAskOnTerminal:
    def test_no_terminal_is_no(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(service_commands.sys, "stdin", FakeStdin(False))
        monkeypatch.setattr("builtins.input", lambda prompt: pytest.fail("asked without a terminal"))

        assert ask_on_terminal("Delete them?") is False

    @pytest.mark.parametrize(("answer", "expected"), [("y", True), (" YES ", True), ("", False), ("no", False)])
    def test_only_y_or_yes_is_yes(self, monkeypatch: pytest.MonkeyPatch, answer: str, expected: bool) -> None:
        prompts: list[str] = []
        monkeypatch.setattr(service_commands.sys, "stdin", FakeStdin(True))

        def fake_input(prompt: str) -> str:
            prompts.append(prompt)
            return answer

        monkeypatch.setattr("builtins.input", fake_input)

        assert ask_on_terminal("Delete them?") is expected
        assert prompts == ["Delete them? [y/N] "]


class TestDecoderCommands:
    """`sentinel decoders list | enable | disable` (`sentinel_app.decoder_commands`)."""

    def test_list_marks_each_enabled_kind(self, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
        control = FakeControl()
        control.decoders = ["aprs", "stub"]

        assert decoder_commands.list_decoders(make_context(tmp_path, control)) == 0

        lines = capsys.readouterr().out.splitlines()
        assert lines == [
            "○ voice   not enabled",
            "● aprs    enabled",
            "○ ais     not enabled",
            "○ adsb    not enabled",
            "● stub    enabled",
        ]

    def test_list_needs_an_installation(self, tmp_path: Path) -> None:
        with pytest.raises(CommandFailure, match="not installed"):
            decoder_commands.list_decoders(make_context(tmp_path, FakeControl(installed=False)))

    def test_enable_hands_the_layout_kind_and_start_to_the_service_manager(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        control = FakeControl()
        context = make_context(tmp_path, control, find_program=lambda name: f"/usr/bin/{name}")

        assert decoder_commands.enable_decoder(context, "aprs", True) == 0

        ((verb, layout, kind, start),) = control.calls
        assert (verb, kind, start) == ("enable_decoder", "aprs", True)
        assert layout == ServiceLayout(context.checkout, context.paths)
        output = capsys.readouterr()
        assert "wrote /etc/systemd/system/sentinel-app.service" in output.out
        assert "The aprs decoder is starting" in output.out
        assert output.err == ""

    def test_enable_without_start_says_when_it_will_start(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        context = make_context(tmp_path, FakeControl(), find_program=lambda name: "/found")

        decoder_commands.enable_decoder(context, "stub", False)

        assert "starts with the rest at the next `sentinel start`" in capsys.readouterr().out

    def test_enable_warns_about_each_missing_program_but_still_enables(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        control = FakeControl()
        context = make_context(tmp_path, control, find_program=lambda name: None)

        assert decoder_commands.enable_decoder(context, "adsb", True) == 0

        errors = capsys.readouterr().err
        assert "adsb needs readsb, which isn't built yet: scripts/install/decoders/build-readsb.sh" in errors
        assert "adsb needs socat" in errors
        assert control.calls[0][0] == "enable_decoder"

    def test_enable_needs_root_on_linux(self, tmp_path: Path) -> None:
        control = FakeControl()

        with pytest.raises(CommandFailure, match="`sentinel decoders enable` changes system services"):
            decoder_commands.enable_decoder(make_context(tmp_path, control, is_root=False), "ais", True)
        assert control.calls == []

    def test_enable_needs_an_installation(self, tmp_path: Path) -> None:
        with pytest.raises(CommandFailure, match="not installed"):
            decoder_commands.enable_decoder(make_context(tmp_path, FakeControl(installed=False)), "ais", True)

    def test_disable_reports_what_was_removed(self, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
        control = FakeControl()

        assert decoder_commands.disable_decoder(make_context(tmp_path, control), "voice") == 0

        assert control.calls == [("disable_decoder", "voice")]
        output = capsys.readouterr().out
        assert "removed /etc/systemd/system/sentinel-app.service" in output
        assert "The voice decoder is stopped" in output

    def test_disable_needs_root_on_linux_but_not_on_macos(self, tmp_path: Path) -> None:
        with pytest.raises(CommandFailure, match="decoders disable"):
            decoder_commands.disable_decoder(make_context(tmp_path, FakeControl(), is_root=False), "voice")

        control = FakeControl()
        decoder_commands.disable_decoder(make_context(tmp_path, control, is_linux=False, is_root=False), "voice")
        assert control.calls == [("disable_decoder", "voice")]
