"""Preparing a machine for the services, deleting its data, and the command runner (`sentinel_app.service_control`).

Folders are real temporary ones. `chown` is recorded rather than run, since a
test can't hand files to another account without root.
"""

from __future__ import annotations

import grp
import os
import pwd
import subprocess
import sys
from pathlib import Path

import pytest

from sentinel_app.launcher import find_checkout
from sentinel_app.native_paths import NativeAppPaths, UnsupportedPlatformError
from sentinel_app.service_control import commands, installation
from sentinel_app.service_control.commands import CommandNotFoundError, CommandResult, replace_process, run_command
from sentinel_app.service_control.control import service_control_for
from sentinel_app.service_control.data_removal import removable_paths, remove_data
from sentinel_app.service_control.installation import (
    STARTER_ENV_FILE,
    InstallationError,
    ServiceOwner,
    create_data_folders,
    credentials_environment,
    ensure_env_file,
    find_service_owner,
    generate_credentials,
    hand_over_data_folder,
    prepare_installation,
    sdr_manager_local_directory,
)
from sentinel_app.service_control.launchd_control import LaunchdControl
from sentinel_app.service_control.systemd_control import SystemdControl

OWNER = ServiceOwner("sentinel", "sentinel", 990, 991)


def linux_paths(root: Path) -> NativeAppPaths:
    """Linux's shape: `sentinel.env` in its own config folder, no log folder."""
    return NativeAppPaths(root / "etc" / "sentinel" / "sentinel.env", root / "var" / "sentinel", None)


def macos_paths(root: Path) -> NativeAppPaths:
    """macOS's shape: `sentinel.env` inside the data folder, plus a log folder."""
    data = root / "Application Support" / "Sentinel"
    return NativeAppPaths(data / "sentinel.env", data, root / "Logs" / "Sentinel")


@pytest.fixture
def chowned(monkeypatch: pytest.MonkeyPatch) -> list[tuple[Path, int, int]]:
    """Every `chown` the code asks for, in order, instead of running it."""
    calls: list[tuple[Path, int, int]] = []
    monkeypatch.setattr(
        installation.os,
        "chown",
        lambda path, user_id, group_id, follow_symlinks=True: calls.append((Path(path), user_id, group_id)),
    )
    return calls


class TestFindServiceOwner:
    def test_looks_up_an_existing_account(self) -> None:
        user = pwd.getpwuid(os.getuid())
        group = grp.getgrgid(os.getgid())

        assert find_service_owner(user.pw_name, group.gr_name) == ServiceOwner(
            user.pw_name, group.gr_name, user.pw_uid, group.gr_gid
        )

    def test_a_missing_user_says_install_sh_creates_it(self) -> None:
        with pytest.raises(InstallationError, match="the user 'no-such-sentinel-user' does not exist: install.sh"):
            find_service_owner("no-such-sentinel-user", "staff")

    def test_a_missing_group_is_named(self) -> None:
        with pytest.raises(InstallationError, match="the group 'no-such-sentinel-group' does not exist"):
            find_service_owner(pwd.getpwuid(os.getuid()).pw_name, "no-such-sentinel-group")


class TestCreateDataFolders:
    def test_makes_every_writable_folder_and_sdr_managers_with_a_private_data_folder(
        self, tmp_path: Path, chowned: list[tuple[Path, int, int]]
    ) -> None:
        paths = macos_paths(tmp_path)

        create_data_folders(paths, None)

        for folder in (*paths.writable_directories(), sdr_manager_local_directory(paths)):
            assert folder.is_dir()
        assert sdr_manager_local_directory(paths) == paths.data_directory / "sdr-manager-local"
        assert paths.data_directory.stat().st_mode & 0o777 == 0o700
        assert chowned == []

    def test_hands_each_folder_to_the_owner_on_linux(
        self, tmp_path: Path, chowned: list[tuple[Path, int, int]]
    ) -> None:
        paths = linux_paths(tmp_path)

        create_data_folders(paths, OWNER)

        assert {path for path, _user, _group in chowned} == {
            *paths.writable_directories(),
            sdr_manager_local_directory(paths),
        }
        assert {(user, group) for _path, user, group in chowned} == {(990, 991)}


class TestHandOverDataFolder:
    def test_without_an_owner_nothing_changes_hands(self, tmp_path: Path, chowned: list[tuple[Path, int, int]]) -> None:
        hand_over_data_folder(linux_paths(tmp_path), None)

        assert chowned == []

    def test_everything_inside_and_the_folder_itself_go_to_the_owner(
        self, tmp_path: Path, chowned: list[tuple[Path, int, int]]
    ) -> None:
        paths = linux_paths(tmp_path)
        token = paths.credentials_directory / "app" / "http-credentials.json"
        token.parent.mkdir(parents=True)
        token.write_text("{}")

        hand_over_data_folder(paths, OWNER)

        assert [path for path, _user, _group in chowned] == [
            paths.credentials_directory,
            token.parent,
            token,
            paths.data_directory,
        ]

    def test_a_sentinel_env_kept_in_the_data_folder_stays_roots(
        self, tmp_path: Path, chowned: list[tuple[Path, int, int]]
    ) -> None:
        # SENTINEL_DATA_DIRECTORY alone puts sentinel.env in the data folder.
        data_directory = tmp_path / "data"
        paths = NativeAppPaths(data_directory / "sentinel.env", data_directory, None)
        data_directory.mkdir()
        paths.env_file.write_text("")
        (data_directory / "sentinel.db").write_text("")

        hand_over_data_folder(paths, OWNER)

        assert [path for path, _user, _group in chowned] == [data_directory / "sentinel.db", data_directory]


class TestEnsureEnvFile:
    def test_creates_a_starter_file_and_its_config_folder(
        self, tmp_path: Path, chowned: list[tuple[Path, int, int]]
    ) -> None:
        paths = linux_paths(tmp_path)

        assert ensure_env_file(paths, OWNER) is True

        assert paths.env_file.read_text() == STARTER_ENV_FILE
        assert paths.env_file.stat().st_mode & 0o777 == 0o640
        assert paths.env_file.parent.stat().st_mode & 0o777 == 0o755
        # Root keeps it; the service group may only read it.
        assert chowned == [(paths.env_file, 0, 991)]

    def test_an_existing_file_is_left_as_it_is(self, tmp_path: Path, chowned: list[tuple[Path, int, int]]) -> None:
        paths = macos_paths(tmp_path)
        paths.env_file.parent.mkdir(parents=True)
        paths.env_file.write_text("SENTINEL_WEB_HOSTNAMES=pi.local\n")

        assert ensure_env_file(paths, None) is False

        assert paths.env_file.read_text() == "SENTINEL_WEB_HOSTNAMES=pi.local\n"
        assert chowned == []


class TestCredentials:
    def test_the_environment_puts_the_checkout_first_and_takes_the_host_names_from_sentinel_env(self) -> None:
        environment = credentials_environment(
            {"PATH": "/bin", "PYTHONPATH": "/other"}, {"SENTINEL_WEB_HOSTNAMES": "pi.local"}, Path("/co")
        )

        assert environment == {
            "PATH": "/bin",
            "PYTHONPATH": f"/co{os.pathsep}/other",
            "SENTINEL_WEB_HOSTNAMES": "pi.local",
        }

    def test_exported_host_names_win_and_no_pythonpath_means_only_the_checkout(self) -> None:
        environment = credentials_environment(
            {"SENTINEL_WEB_HOSTNAMES": "exported.local"}, {"SENTINEL_WEB_HOSTNAMES": "file.local"}, Path("/co")
        )

        assert environment == {"SENTINEL_WEB_HOSTNAMES": "exported.local", "PYTHONPATH": "/co"}

    def test_runs_the_real_script_and_writes_every_credential(self, tmp_path: Path) -> None:
        paths = macos_paths(tmp_path)
        paths.data_directory.mkdir(parents=True)

        generate_credentials(paths, find_checkout())

        for credential in (
            "app/accepted-callers.json",
            "app/certificate.pem",
            "sdr-manager-local/private-key.pem",
            "stub-decoder/http-credentials.json",
        ):
            assert (paths.credentials_directory / credential).is_file(), credential

    def test_a_failing_script_raises_with_its_output(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        paths = macos_paths(tmp_path)
        recorded: list[dict] = []

        def fake_run(arguments: list[str], **options: object) -> subprocess.CompletedProcess[str]:
            recorded.append({"arguments": arguments, **options})
            return subprocess.CompletedProcess(arguments, 1, "", "openssl: not found\n")

        monkeypatch.setattr(installation.subprocess, "run", fake_run)

        with pytest.raises(InstallationError, match="the credentials could not be made: openssl: not found"):
            generate_credentials(paths, Path("/co"))
        assert recorded[0]["arguments"] == [
            sys.executable,
            "-m",
            "backend.scripts.native_credentials",
            str(paths.credentials_directory),
        ]
        # Run from the data folder, so a `.env` in the checkout is never read.
        assert recorded[0]["cwd"] == paths.data_directory


class TestPrepareInstallation:
    def test_folders_then_env_file_then_credentials_then_ownership(
        self, tmp_path: Path, chowned: list[tuple[Path, int, int]]
    ) -> None:
        paths = linux_paths(tmp_path)
        made_for: list[tuple[NativeAppPaths, Path]] = []

        def fake_credentials(credential_paths: NativeAppPaths, checkout: Path) -> None:
            assert paths.env_file.is_file() and sdr_manager_local_directory(paths).is_dir()
            made_for.append((credential_paths, checkout))
            (paths.credentials_directory / "token").parent.mkdir(parents=True, exist_ok=True)
            (paths.credentials_directory / "token").write_text("x")

        created = prepare_installation(paths, Path("/co"), OWNER, fake_credentials)

        assert created is True
        assert made_for == [(paths, Path("/co"))]
        # What the credential step made is handed over afterwards, the data folder last.
        assert (paths.credentials_directory / "token", 990, 991) in chowned
        assert chowned[-1] == (paths.data_directory, 990, 991)

    def test_a_credentials_failure_stops_it(self, tmp_path: Path) -> None:
        def refuse(credential_paths: NativeAppPaths, checkout: Path) -> None:
            raise InstallationError("the credentials could not be made: boom")

        with pytest.raises(InstallationError, match="boom"):
            prepare_installation(macos_paths(tmp_path), Path("/co"), None, refuse)


class TestDataRemoval:
    def test_linux_lists_the_data_folder_and_sentinel_env_that_exist(self, tmp_path: Path) -> None:
        paths = linux_paths(tmp_path)
        assert removable_paths(paths) == []

        paths.data_directory.mkdir(parents=True)
        paths.env_file.parent.mkdir(parents=True)
        paths.env_file.write_text("")

        assert removable_paths(paths) == [paths.data_directory, paths.env_file]

    def test_macos_lists_the_data_folder_once_and_the_log_folder(self, tmp_path: Path) -> None:
        paths = macos_paths(tmp_path)
        paths.data_directory.mkdir(parents=True)
        paths.env_file.write_text("")
        paths.log_directory.mkdir(parents=True)  # type: ignore[union-attr]

        assert removable_paths(paths) == [paths.data_directory, paths.log_directory]

    def test_linux_removes_the_data_sentinel_env_and_the_emptied_config_folder(self, tmp_path: Path) -> None:
        paths = linux_paths(tmp_path)
        (paths.data_directory / "credentials").mkdir(parents=True)
        paths.env_file.parent.mkdir(parents=True)
        paths.env_file.write_text("")

        removed = remove_data(paths)

        assert removed == [paths.data_directory, paths.env_file, paths.env_file.parent]
        assert not paths.data_directory.exists() and not paths.env_file.parent.exists()

    def test_a_config_folder_holding_other_files_is_kept(self, tmp_path: Path) -> None:
        paths = linux_paths(tmp_path)
        paths.env_file.parent.mkdir(parents=True)
        paths.env_file.write_text("")
        (paths.env_file.parent / "backup.env").write_text("")

        assert remove_data(paths) == [paths.env_file]
        assert (paths.env_file.parent / "backup.env").is_file()

    def test_a_linked_data_folder_is_unlinked_not_emptied(self, tmp_path: Path) -> None:
        real_folder = tmp_path / "elsewhere"
        real_folder.mkdir()
        (real_folder / "keep.txt").write_text("")
        paths = macos_paths(tmp_path)
        paths.data_directory.parent.mkdir(parents=True)
        paths.data_directory.symlink_to(real_folder)

        remove_data(paths)

        assert not paths.data_directory.exists()
        assert (real_folder / "keep.txt").is_file()


class TestCommands:
    def test_run_command_captures_the_exit_code_and_both_outputs(self) -> None:
        result = run_command(
            [sys.executable, "-c", "import sys; print('out'); print('err', file=sys.stderr); sys.exit(3)"]
        )

        assert result == CommandResult(3, "out\n", "err\n")
        assert not result.succeeded
        assert CommandResult(0).succeeded

    def test_run_command_names_a_missing_program(self) -> None:
        with pytest.raises(CommandNotFoundError, match="`no-such-sentinel-tool` is not installed"):
            run_command(["no-such-sentinel-tool"])

    def test_replace_process_execs_the_command_on_the_path(self, monkeypatch: pytest.MonkeyPatch) -> None:
        executed: list[tuple[str, list[str]]] = []
        monkeypatch.setattr(commands.os, "execvp", lambda program, arguments: executed.append((program, arguments)))

        replace_process(("journalctl", "--follow"))

        assert executed == [("journalctl", ["journalctl", "--follow"])]

    def test_replace_process_names_a_missing_program(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def missing(program: str, arguments: list[str]) -> None:
            raise FileNotFoundError(program)

        monkeypatch.setattr(commands.os, "execvp", missing)

        with pytest.raises(CommandNotFoundError, match="`journalctl` is not installed"):
            replace_process(["journalctl"])


class TestServiceControlFor:
    def test_linux_is_systemd(self) -> None:
        assert isinstance(service_control_for("linux"), SystemdControl)

    def test_macos_is_launchd_for_the_given_home(self, tmp_path: Path) -> None:
        control = service_control_for("darwin", tmp_path)

        assert isinstance(control, LaunchdControl)
        assert control.home == tmp_path

    def test_macos_defaults_to_this_users_home(self) -> None:
        control = service_control_for("darwin")

        assert isinstance(control, LaunchdControl) and control.home == Path.home()

    def test_anything_else_is_refused(self) -> None:
        with pytest.raises(UnsupportedPlatformError, match="not 'win32'"):
            service_control_for("win32")
