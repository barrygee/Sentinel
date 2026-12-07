"""`sentinel config path` and `sentinel config edit` (`sentinel_app.config_commands`)."""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

import pytest

from sentinel_app import config_commands
from sentinel_app.config_commands import config_edit, config_path
from sentinel_app.native_paths import NativeAppPaths


@pytest.fixture
def paths(tmp_path: Path) -> NativeAppPaths:
    return NativeAppPaths(tmp_path / "sentinel.env", tmp_path / "data", None)


class RecordingEditor:
    def __init__(self, exit_code: int = 0) -> None:
        self.exit_code = exit_code
        self.commands: list[list[str]] = []

    def __call__(self, arguments: Sequence[str]) -> int:
        self.commands.append(list(arguments))
        return self.exit_code


def test_path_prints_the_env_file_alone(paths: NativeAppPaths, capsys: pytest.CaptureFixture[str]) -> None:
    assert config_path(paths) == 0
    assert capsys.readouterr().out == f"{paths.env_file}\n"


class TestEdit:
    def test_opens_visual_before_editor_then_says_to_restart(
        self, paths: NativeAppPaths, capsys: pytest.CaptureFixture[str]
    ) -> None:
        paths.env_file.write_text("A=1\n")
        editor = RecordingEditor()

        exit_code = config_edit(paths, {"VISUAL": "code --wait", "EDITOR": "nano"}, editor, lambda path: True)

        assert exit_code == 0
        assert editor.commands == [["code", "--wait", str(paths.env_file)]]
        assert "sentinel restart" in capsys.readouterr().out

    def test_uses_editor_without_visual(self, paths: NativeAppPaths) -> None:
        paths.env_file.write_text("")
        editor = RecordingEditor()

        config_edit(paths, {"EDITOR": "nano"}, editor, lambda path: True)

        assert editor.commands == [["nano", str(paths.env_file)]]

    def test_falls_back_to_vi(self, paths: NativeAppPaths) -> None:
        paths.env_file.write_text("")
        editor = RecordingEditor()

        config_edit(paths, {}, editor, lambda path: True)

        assert editor.commands == [["vi", str(paths.env_file)]]

    def test_refuses_when_there_is_no_env_file(self, paths: NativeAppPaths, capsys: pytest.CaptureFixture[str]) -> None:
        editor = RecordingEditor()

        assert config_edit(paths, {}, editor, lambda path: True) == 1

        assert editor.commands == []
        assert "`sentinel install` creates it" in capsys.readouterr().err

    def test_refuses_a_file_it_cant_write(self, paths: NativeAppPaths, capsys: pytest.CaptureFixture[str]) -> None:
        paths.env_file.write_text("")
        editor = RecordingEditor()

        assert config_edit(paths, {}, editor, lambda path: False) == 1

        assert editor.commands == []
        assert "run it with sudo" in capsys.readouterr().err

    def test_a_missing_editor_is_named(self, paths: NativeAppPaths, capsys: pytest.CaptureFixture[str]) -> None:
        paths.env_file.write_text("")

        def no_such_editor(arguments: Sequence[str]) -> int:
            raise FileNotFoundError(arguments[0])

        assert config_edit(paths, {"EDITOR": "emacs"}, no_such_editor, lambda path: True) == 1
        assert "the editor `emacs` is not installed" in capsys.readouterr().err

    def test_an_editor_failure_is_passed_on_without_the_restart_hint(
        self, paths: NativeAppPaths, capsys: pytest.CaptureFixture[str]
    ) -> None:
        paths.env_file.write_text("")

        assert config_edit(paths, {}, RecordingEditor(exit_code=2), lambda path: True) == 1

        output = capsys.readouterr()
        assert "exited with code 2" in output.err
        assert "sentinel restart" not in output.out

    def test_the_default_write_check_reads_the_real_permissions(self, paths: NativeAppPaths) -> None:
        paths.env_file.write_text("")
        editor = RecordingEditor()

        assert config_edit(paths, {}, editor) == 0
        assert editor.commands


def test_the_real_editor_runner_waits_for_the_command(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[list[str]] = []
    monkeypatch.setattr(config_commands.subprocess, "call", lambda arguments: calls.append(arguments) or 7)

    assert config_commands._run_editor(("vi", "/x")) == 7
    assert calls == [["vi", "/x"]]
