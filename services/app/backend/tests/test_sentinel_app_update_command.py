"""`sentinel update` (`sentinel_app.update_command`): pull the checkout, then become `install.sh --reuse-options`.

git, the process replacement and the user ids are replaced, so nothing here
runs git or a shell script, or depends on who runs the tests.

Run with:  uv run --project backend pytest services/app/backend/tests/test_sentinel_app_update_command.py
"""

from __future__ import annotations

import os
from collections.abc import Sequence
from pathlib import Path

import pytest

from sentinel_app import update_command
from sentinel_app.service_control.commands import CommandNotFoundError, CommandResult
from sentinel_app.update_command import (
    UpdateContext,
    UpdateFailure,
    path_owner_id,
    run_update,
    update,
)

OLD_COMMIT = "1111111122222222333333334444444455555555"
NEW_COMMIT = "aaaaaaaabbbbbbbbccccccccddddddddeeeeeeee"


class FakeGit:
    """Answers each git command with the next programmed result, and records every command."""

    def __init__(self, *results: CommandResult) -> None:
        self.results = list(results)
        self.commands: list[list[str]] = []

    def __call__(self, arguments: Sequence[str]) -> CommandResult:
        self.commands.append(list(arguments))
        return self.results.pop(0)


def _ok(output: str = "") -> CommandResult:
    return CommandResult(0, output)


@pytest.fixture
def checkout(tmp_path: Path) -> Path:
    """A checkout `install.sh` has run in: it saved its options."""
    folder = tmp_path / "Sentinel"
    (folder / ".native").mkdir(parents=True)
    (folder / ".native" / "install-options").write_text("--no-service\n")
    return folder


def _context(
    checkout: Path, git: FakeGit, became: list[list[str]], *, user_id: int = 1000, owner_id: int = 1000
) -> UpdateContext:
    return UpdateContext(
        checkout=checkout,
        run=git,
        become=lambda arguments: became.append(list(arguments)),
        user_id=lambda: user_id,
        owner_id=lambda path: owner_id if path == checkout else pytest.fail(f"asked the owner of {path}"),
    )


class TestUpdate:
    def test_a_new_commit_becomes_install_sh_with_the_saved_options(
        self, checkout: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        git = FakeGit(_ok(f"{OLD_COMMIT}\n"), _ok("Fast-forward\n"), _ok(f"{NEW_COMMIT}\n"))
        became: list[list[str]] = []

        assert update(_context(checkout, git, became)) == 0

        assert git.commands == [
            ["git", "-C", str(checkout), "rev-parse", "HEAD"],
            ["git", "-C", str(checkout), "pull", "--ff-only"],
            ["git", "-C", str(checkout), "rev-parse", "HEAD"],
        ]
        assert became == [[str(checkout / "install.sh"), "--reuse-options"]]
        assert "Pulled 11111111..aaaaaaaa" in capsys.readouterr().out

    def test_the_progress_lines_are_flushed_before_the_process_is_replaced(
        self, checkout: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        # exec throws away whatever is still buffered, and a redirected stdout is buffered.
        printed: list[tuple[str, bool]] = []
        monkeypatch.setattr(
            "builtins.print", lambda *parts, flush=False, **options: printed.append((" ".join(parts), flush))
        )
        git = FakeGit(_ok(OLD_COMMIT), _ok(), _ok(NEW_COMMIT))

        update(_context(checkout, git, []))

        assert printed[-1][0].startswith("Pulled ")
        assert printed[-1][1] is True

    def test_nothing_is_reinstalled_when_the_pull_brought_nothing(
        self, checkout: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        git = FakeGit(_ok(OLD_COMMIT), _ok("Already up to date.\n"), _ok(OLD_COMMIT))
        became: list[list[str]] = []

        assert update(_context(checkout, git, became)) == 0

        assert became == []
        assert "Already up to date (11111111)." in capsys.readouterr().out

    def test_sudo_on_a_users_checkout_is_refused_before_git_runs(self, checkout: Path) -> None:
        git = FakeGit()
        became: list[list[str]] = []

        with pytest.raises(UpdateFailure, match="not with sudo"):
            update(_context(checkout, git, became, user_id=0, owner_id=1000))

        assert git.commands == []
        assert became == []

    def test_root_may_update_a_checkout_root_owns(self, checkout: Path) -> None:
        git = FakeGit(_ok(OLD_COMMIT), _ok(), _ok(NEW_COMMIT))
        became: list[list[str]] = []

        assert update(_context(checkout, git, became, user_id=0, owner_id=0)) == 0
        assert became == [[str(checkout / "install.sh"), "--reuse-options"]]

    def test_a_user_who_does_not_own_the_checkout_is_left_to_git(self, checkout: Path) -> None:
        # Only root is refused up front: another user's pull fails in git, with git's own message.
        git = FakeGit(_ok(OLD_COMMIT), CommandResult(128, "", "fatal: detected dubious ownership"))

        with pytest.raises(UpdateFailure, match="dubious ownership"):
            update(_context(checkout, git, [], user_id=1001, owner_id=1000))

    def test_a_checkout_install_sh_never_ran_in_is_refused_before_git_runs(self, tmp_path: Path) -> None:
        git = FakeGit()
        checkout = tmp_path / "Sentinel"
        checkout.mkdir()

        with pytest.raises(UpdateFailure, match=r"not installed with install\.sh \(no \.native/install-options\)"):
            update(_context(checkout, git, []))

        assert git.commands == []

    def test_a_folder_named_like_the_options_file_does_not_count(self, tmp_path: Path) -> None:
        checkout = tmp_path / "Sentinel"
        (checkout / ".native" / "install-options").mkdir(parents=True)

        with pytest.raises(UpdateFailure, match="not installed with install.sh"):
            update(_context(checkout, FakeGit(), []))

    def test_a_refused_pull_says_why_and_reinstalls_nothing(self, checkout: Path) -> None:
        git = FakeGit(_ok(OLD_COMMIT), CommandResult(128, "", "fatal: Not possible to fast-forward, aborting.\n"))
        became: list[list[str]] = []

        with pytest.raises(UpdateFailure) as failure:
            update(_context(checkout, git, became))

        assert str(failure.value) == "`git pull --ff-only` failed: fatal: Not possible to fast-forward, aborting."
        assert became == []

    def test_a_failure_with_only_standard_output_reports_that(self, checkout: Path) -> None:
        git = FakeGit(CommandResult(1, "not a git repository\n", ""))

        with pytest.raises(UpdateFailure, match=r"^`git rev-parse HEAD` failed: not a git repository$"):
            update(_context(checkout, git, []))

    def test_a_silent_failure_reports_its_exit_code(self, checkout: Path) -> None:
        git = FakeGit(CommandResult(129, "  \n", ""))

        with pytest.raises(UpdateFailure, match=r"^`git rev-parse HEAD` failed: exit code 129$"):
            update(_context(checkout, git, []))


class TestRunUpdate:
    def test_returns_what_update_returned(self, checkout: Path) -> None:
        git = FakeGit(_ok(OLD_COMMIT), _ok(), _ok(OLD_COMMIT))

        assert run_update(_context(checkout, git, [])) == 0

    def test_an_expected_failure_is_printed_and_exits_one(
        self, checkout: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        git = FakeGit(_ok(OLD_COMMIT), CommandResult(1, "", "There is no tracking information"))

        assert run_update(_context(checkout, git, [])) == 1
        assert capsys.readouterr().err.startswith("sentinel: `git pull --ff-only` failed: There is no tracking")

    def test_git_not_installed_exits_one(self, checkout: Path, capsys: pytest.CaptureFixture[str]) -> None:
        def no_git(arguments: Sequence[str]) -> CommandResult:
            raise CommandNotFoundError("`git` is not installed or not on PATH")

        context = _context(checkout, FakeGit(), [])
        context.run = no_git

        assert run_update(context) == 1
        assert "sentinel: `git` is not installed" in capsys.readouterr().err

    def test_an_unexpected_error_is_not_swallowed(self, checkout: Path) -> None:
        def broken(arguments: Sequence[str]) -> CommandResult:
            raise RuntimeError("bug")

        context = _context(checkout, FakeGit(), [])
        context.run = broken

        with pytest.raises(RuntimeError, match="bug"):
            run_update(context)


class TestDefaults:
    def test_the_real_git_exec_and_user_ids(self, tmp_path: Path) -> None:
        context = UpdateContext(tmp_path)

        assert context.run is update_command.run_command
        assert context.become is update_command.replace_process
        assert context.user_id is os.geteuid
        assert context.owner_id is path_owner_id

    def test_path_owner_id_is_the_files_owner(self, tmp_path: Path) -> None:
        assert path_owner_id(tmp_path) == tmp_path.stat().st_uid == os.getuid()
