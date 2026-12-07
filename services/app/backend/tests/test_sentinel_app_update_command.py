"""`sentinel update` (`sentinel_app.update_command`): pull the checkout, then become `install.sh --update`.

git runs through a recording fake, and the process replacement is recorded
instead of done.
"""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

import pytest

from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_commands import CommandContext, CommandFailure
from sentinel_app.service_control.commands import CommandResult
from sentinel_app.update_command import install_script_arguments, installed_service_user, update


class FakeControl:
    def __init__(self, installed: bool) -> None:
        self.installed = installed

    def is_installed(self) -> bool:
        return self.installed


class FakeGit:
    """Answers each git command from a table keyed by its subcommand, and records them."""

    def __init__(self, status_output: str = "", pull: CommandResult | None = None) -> None:
        self.calls: list[list[str]] = []
        self.answers = {
            "status": CommandResult(0, status_output),
            "pull": pull or CommandResult(0, "Already up to date.\n"),
        }

    def __call__(self, arguments: Sequence[str]) -> CommandResult:
        self.calls.append(list(arguments))
        return self.answers[arguments[3]]


@pytest.fixture
def checkout(tmp_path: Path) -> Path:
    folder = tmp_path / "sentinel"
    (folder / ".git").mkdir(parents=True)
    return folder


def make_context(checkout: Path, *, installed: bool = True, is_linux: bool = True, is_root: bool = False):
    became: list[list[str]] = []
    context = CommandContext(
        paths=NativeAppPaths(checkout / "env", checkout / "data", None),
        checkout=checkout,
        control=FakeControl(installed),  # type: ignore[arg-type]
        is_linux=is_linux,
        is_root=is_root,
        become=lambda arguments: became.append(list(arguments)),
    )
    return context, became


class TestUpdate:
    def test_pulls_fast_forward_then_becomes_install_sh_update_with_the_installed_user(self, checkout: Path) -> None:
        context, became = make_context(checkout)
        git = FakeGit()

        assert update(context, run=git, checkout_owner=lambda path: 1000, service_user=lambda: "radio") == 0

        assert git.calls == [
            ["git", "-C", str(checkout), "status", "--porcelain", "--untracked-files=no"],
            ["git", "-C", str(checkout), "pull", "--ff-only"],
        ]
        assert became == [[str(checkout / "install.sh"), "--update", "--user", "radio"]]

    def test_refuses_sudo_on_someone_elses_checkout_before_touching_it(self, checkout: Path) -> None:
        context, became = make_context(checkout, is_root=True)
        git = FakeGit()

        with pytest.raises(CommandFailure, match="without sudo"):
            update(context, run=git, checkout_owner=lambda path: 1000, service_user=lambda: None)

        assert git.calls == [] and became == []

    def test_root_may_update_roots_own_checkout(self, checkout: Path) -> None:
        context, became = make_context(checkout, is_root=True)

        update(context, run=FakeGit(), checkout_owner=lambda path: 0, service_user=lambda: None)

        assert became == [[str(checkout / "install.sh"), "--update"]]

    def test_refuses_a_folder_that_is_not_a_git_checkout(self, tmp_path: Path) -> None:
        context, _ = make_context(tmp_path)

        with pytest.raises(CommandFailure, match="not a git checkout"):
            update(context, run=FakeGit(), checkout_owner=lambda path: 1000, service_user=lambda: None)

    def test_refuses_local_changes_and_lists_them(self, checkout: Path) -> None:
        context, became = make_context(checkout)
        git = FakeGit(status_output=" M backend/config.py\n")

        with pytest.raises(CommandFailure, match="local changes(.|\n)*backend/config.py"):
            update(context, run=git, checkout_owner=lambda path: 1000, service_user=lambda: None)

        assert len(git.calls) == 1 and became == []

    def test_a_failed_pull_stops_with_gits_message(self, checkout: Path) -> None:
        context, became = make_context(checkout)
        git = FakeGit(pull=CommandResult(128, "", "fatal: Not possible to fast-forward, aborting.\n"))

        with pytest.raises(CommandFailure, match="Not possible to fast-forward"):
            update(context, run=git, checkout_owner=lambda path: 1000, service_user=lambda: None)

        assert became == []

    def test_macos_never_reads_a_systemd_user(self, checkout: Path) -> None:
        context, became = make_context(checkout, is_linux=False)

        def no_systemd() -> str:
            raise AssertionError("macOS has no systemd unit")

        update(context, run=FakeGit(), checkout_owner=lambda path: 501, service_user=no_systemd)

        assert became == [[str(checkout / "install.sh"), "--update"]]


class TestInstallScriptArguments:
    def test_nothing_installed_updates_the_software_only(self, checkout: Path) -> None:
        context, _ = make_context(checkout, installed=False)

        assert install_script_arguments(context, "sentinel") == [
            str(checkout / "install.sh"),
            "--update",
            "--no-services",
        ]

    def test_no_known_user_leaves_install_sh_its_default(self, checkout: Path) -> None:
        context, _ = make_context(checkout)

        assert install_script_arguments(context, None) == [str(checkout / "install.sh"), "--update"]


class TestInstalledServiceUser:
    def test_reads_the_app_units_user(self, tmp_path: Path) -> None:
        (tmp_path / "sentinel-app.service").write_text("[Service]\nUser=radio\nGroup=radio\n")

        assert installed_service_user(tmp_path) == "radio"

    def test_none_without_a_unit(self, tmp_path: Path) -> None:
        assert installed_service_user(tmp_path) is None

    def test_none_when_the_unit_names_no_user(self, tmp_path: Path) -> None:
        (tmp_path / "sentinel-app.service").write_text("[Service]\nExecStart=/bin/true\n")

        assert installed_service_user(tmp_path) is None
