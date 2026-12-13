"""`sentinel guard …` (`sentinel_app.guard_command`)."""

from __future__ import annotations

from pathlib import Path

import pytest

from sentinel_app import guard_command
from sentinel_app.guard_command import APP_REFERENCE, guard_arguments, run_guard
from sentinel_app.launcher import DEFAULT_PORT
from sentinel_app.native_paths import NativeAppPaths

PATHS = NativeAppPaths(Path("/opt/sentinel/sentinel.env"), Path("/opt/sentinel/data"), None)


class TestGuardArguments:
    def test_a_bare_routes_lists_the_main_app(self) -> None:
        assert guard_arguments(["routes"]) == ["routes", APP_REFERENCE]

    def test_options_after_routes_keep_their_place_after_the_app(self) -> None:
        assert guard_arguments(["routes", "--json", "--profile", "core"]) == [
            "routes",
            APP_REFERENCE,
            "--json",
            "--profile",
            "core",
        ]

    def test_a_named_app_is_kept(self) -> None:
        assert guard_arguments(["routes", "backend.main:app"]) == ["routes", "backend.main:app"]

    def test_other_commands_pass_through(self) -> None:
        assert guard_arguments(["check-policy", "sentinel"]) == ["check-policy", "sentinel"]
        assert guard_arguments([]) == []


class TestRunGuard:
    def test_prepares_the_app_environment_then_runs_the_guard_cli(self) -> None:
        order: list[object] = []

        exit_code = run_guard(
            ["routes"],
            PATHS,
            prepare=lambda paths, port: order.append(("prepare", paths, port)),
            security_cli=lambda arguments: order.append(("cli", arguments)) or 4,
        )

        assert exit_code == 4
        assert order == [("prepare", PATHS, DEFAULT_PORT), ("cli", ["routes", APP_REFERENCE])]

    @pytest.mark.parametrize("command", ["bans", "ban", "unban"])
    def test_ban_commands_explain_that_the_bans_are_in_the_apps_memory(
        self, command: str, capsys: pytest.CaptureFixture[str]
    ) -> None:
        def must_not_run(*arguments: object) -> int:
            raise AssertionError("ran")

        assert run_guard([command, "192.0.2.1"], PATHS, must_not_run, must_not_run) == 1
        assert "`sentinel restart` lifts them all" in capsys.readouterr().err

    def test_no_arguments_reach_the_guard_cli_for_its_usage_message(self) -> None:
        seen: list[list[str]] = []

        run_guard(
            [], PATHS, prepare=lambda paths, port: None, security_cli=lambda arguments: seen.append(arguments) or 2
        )

        assert seen == [[]]


def test_the_guard_cli_is_named_sentinel_guard_in_its_help(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    with pytest.raises(SystemExit) as stopped:
        guard_command._security_cli(["--help"])

    assert stopped.value.code == 0
    assert capsys.readouterr().out.startswith("usage: sentinel guard ")
