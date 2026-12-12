"""`sentinel import-docker` (`sentinel_app.docker_import`), against a fake Docker and real SQLite files."""

from __future__ import annotations

import io
import shutil
import sqlite3
import stat
import subprocess
import tarfile
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path

import pytest

from sentinel_app import cli, docker_import
from sentinel_app.docker_import import (
    BACKUP_SUFFIX,
    DockerCli,
    DockerError,
    DockerImport,
    ImportOptions,
    carried_env_values,
    changed_data_files,
    compose_project_name,
    env_block,
    env_line,
    files_under,
)
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_commands import CommandContext
from sentinel_app.service_control import installation
from sentinel_app.service_control.control import ProcessStatus
from sentinel_app.service_control.installation import ServiceOwner

PROJECT = "sentinel"
CA_CERTIFICATE = b"-----BEGIN CERTIFICATE-----\ndocker ca\n"
CA_KEY = b"-----BEGIN PRIVATE KEY-----\ndocker key\n"


# ---------------------------------------------------------------------------
# Fakes


class FakeControl:
    def __init__(self, installed: bool = False, running: bool = False) -> None:
        self.installed = installed
        self.running = running

    def is_installed(self) -> bool:
        return self.installed

    def statuses(self) -> list[ProcessStatus]:
        return [ProcessStatus("sentinel-app.service", self.running, "active" if self.running else "inactive")]


class FakeDocker:
    """Volumes are folders under `root`, named as Docker names them (`<project>_<volume>`)."""

    def __init__(self, root: Path) -> None:
        self.root = root
        self.available_error: str | None = None
        self.running: list[str] = []
        self.image: str | None = "sentinel-app"
        self.exported: list[tuple[str, str]] = []
        self.export_error: str | None = None

    def volume(self, name: str) -> Path:
        folder = self.root / f"{PROJECT}_{name}"
        folder.mkdir(parents=True, exist_ok=True)
        return folder

    def check_available(self) -> None:
        if self.available_error:
            raise DockerError(self.available_error)

    def volume_exists(self, volume: str) -> bool:
        return (self.root / volume).is_dir()

    def running_containers(self, project: str) -> list[str]:
        return self.running

    def backend_image(self, project: str) -> str | None:
        return self.image

    def export_volume(self, volume: str, image: str, destination: Path) -> None:
        if self.export_error:
            raise DockerError(self.export_error)
        self.exported.append((volume, image))
        shutil.copytree(self.root / volume, destination)


class FakeGit:
    def __init__(self, changed: Sequence[str] = ()) -> None:
        self.changed = list(changed)
        self.calls: list[list[str]] = []

    def __call__(self, arguments: Sequence[str]) -> subprocess.CompletedProcess[str]:
        self.calls.append(list(arguments))
        return subprocess.CompletedProcess(arguments, 0, "\n".join(self.changed) + "\n", "")


def make_database(path: Path, statements: Sequence[str]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path)
    try:
        for statement in statements:
            connection.execute(statement)
        connection.commit()
    finally:
        connection.close()
    return path


def rows(database: Path, query: str) -> list[tuple]:
    connection = sqlite3.connect(database)
    try:
        return connection.execute(query).fetchall()
    finally:
        connection.close()


@pytest.fixture
def docker(tmp_path: Path) -> FakeDocker:
    """A Docker install with every volume: core, an SDR section with recordings, the CA, SDR Manager."""
    fake = FakeDocker(tmp_path / "volumes")
    core = fake.volume("sentinel_db")
    make_database(
        core / "sentinel.db",
        [
            "CREATE TABLE user_settings (namespace TEXT, key TEXT, value TEXT)",
            "INSERT INTO user_settings VALUES ('sdr', 'radios', '[{\"host\": \"host.docker.internal\"}]')",
            # The copy frozen in sentinel.db the day SDR moved out: sdr.db's must win.
            "CREATE TABLE sdr_recordings (id TEXT, directory TEXT)",
            "INSERT INTO sdr_recordings VALUES ('stale', '')",
        ],
    )
    (core / "tiles").mkdir()
    (core / "tiles" / "region.pmtiles").write_bytes(b"tiles")
    sdr = fake.volume("sdr_data")
    make_database(
        sdr / "sdr.db",
        [
            "CREATE TABLE sdr_recordings (id TEXT, directory TEXT)",
            "INSERT INTO sdr_recordings VALUES ('new', '/recordings')",
            "INSERT INTO sdr_recordings VALUES ('legacy', '')",
        ],
    )
    (sdr / "recordings").mkdir()
    (sdr / "recordings" / "legacy.wav").write_bytes(b"legacy")
    (fake.volume("sdr_recordings") / "new.wav").write_bytes(b"new")
    (fake.volume("radio_data") / "iq-captures").mkdir()
    (fake.volume("radio_data") / "iq-captures" / "capture.u8").write_bytes(b"iq")
    authority = fake.volume("service_credentials") / "certificate-authority"
    authority.mkdir()
    (authority / "certificate.pem").write_bytes(CA_CERTIFICATE)
    (authority / "private-key.pem").write_bytes(CA_KEY)
    make_database(
        fake.volume("sdr_manager_local_data") / "sdr-manager-local.db",
        ["CREATE TABLE console_auth (id INTEGER)", "INSERT INTO console_auth VALUES (1)"],
    )
    return fake


@pytest.fixture
def checkout(tmp_path: Path) -> Path:
    folder = tmp_path / "Sentinel"
    (folder / "config").mkdir(parents=True)
    (folder / "config" / "sentinel_config.json").write_text('{"app": {}}')
    (folder / "backend" / "data").mkdir(parents=True)
    (folder / "backend" / "data" / "sdr_frequencies.json").write_text("[1]")
    (folder / ".env").write_text(
        "SENTINEL_WEB_HOSTNAMES=sentinel.local,192.168.1.20\n"
        "AISSTREAM_API_KEY=secret key\n"
        "ADSB_OFFGRID_URL=http://adsb-decoder:8080/data/aircraft.json\n"
        "NATS_URL=tls://nats:4222\n"
        "GUARD_ENABLED=true\n"
    )
    return folder


@pytest.fixture
def paths(tmp_path: Path) -> NativeAppPaths:
    return NativeAppPaths(tmp_path / "native" / "sentinel.env", tmp_path / "native", None)


def make_import(
    paths: NativeAppPaths,
    checkout: Path,
    docker: FakeDocker,
    *,
    force: bool = False,
    control: FakeControl | None = None,
    git: FakeGit | None = None,
    project: str | None = None,
) -> DockerImport:
    context = CommandContext(paths=paths, checkout=checkout, control=control or FakeControl(), is_linux=False)
    return DockerImport(
        context,
        ImportOptions(docker_checkout=checkout, project=project, force=force),
        docker,
        owner=None,
        run_git=git or FakeGit(["backend/data/sdr_frequencies.json"]),
        now=lambda: datetime(2026, 12, 12, tzinfo=UTC),
    )


# ---------------------------------------------------------------------------
# The import


class TestImport:
    def test_brings_every_part_across(
        self,
        paths: NativeAppPaths,
        checkout: Path,
        docker: FakeDocker,
        capsys: pytest.CaptureFixture[str],
    ) -> None:
        assert make_import(paths, checkout, docker).run() == 0

        # Merged: sdr.db's rows replace the stale copy, recordings point at the native folder.
        recordings = rows(paths.database, "SELECT id, directory FROM sdr_recordings ORDER BY id")
        assert recordings == [("legacy", ""), ("new", str(paths.recordings_directory))]
        assert rows(paths.database, "SELECT value FROM user_settings") == [('[{"host": "127.0.0.1"}]',)]
        # Files.
        assert (paths.tiles_directory / "region.pmtiles").read_bytes() == b"tiles"
        assert (paths.recordings_directory / "new.wav").read_bytes() == b"new"
        assert (paths.recordings_directory / "legacy.wav").read_bytes() == b"legacy"
        assert (paths.data_directory / "iq-captures" / "capture.u8").read_bytes() == b"iq"
        sdr_manager_local = paths.data_directory / "sdr-manager-local" / "sdr-manager-local.db"
        assert rows(sdr_manager_local, "SELECT id FROM console_auth") == [(1,)]
        assert paths.live_config_file.read_text() == '{"app": {}}'
        assert (paths.data_files_directory / "sdr_frequencies.json").read_text() == "[1]"
        # The CA, private.
        authority = paths.credentials_directory / "certificate-authority"
        assert (authority / "certificate.pem").read_bytes() == CA_CERTIFICATE
        assert (authority / "private-key.pem").read_bytes() == CA_KEY
        assert stat.S_IMODE(authority.stat().st_mode) == 0o700
        assert stat.S_IMODE(paths.credentials_directory.stat().st_mode) == 0o700
        assert stat.S_IMODE((authority / "private-key.pem").stat().st_mode) == 0o600
        assert stat.S_IMODE((authority / "certificate.pem").stat().st_mode) == 0o600
        # The env file: the native settings only, a URL into compose left behind.
        env_text = paths.env_file.read_text()
        assert "SENTINEL_WEB_HOSTNAMES=sentinel.local,192.168.1.20\n" in env_text
        assert 'AISSTREAM_API_KEY="secret key"\n' in env_text
        assert "GUARD_ENABLED=true\n" in env_text
        assert "ADSB_OFFGRID_URL" not in env_text
        assert "NATS_URL" not in env_text
        assert "on 2026-12-12" in env_text
        # Read with the stack's image, and the staging folder is gone.
        assert {image for _, image in docker.exported} == {"sentinel-app"}
        assert not (paths.data_directory / ".import-docker").exists()

        out = capsys.readouterr().out
        assert f"Imported Docker's data into {paths.data_directory}." in out
        assert "1 section tables merged in, 1 recordings pointed at" in out
        assert "files: 10 copied, 0 already there" in out
        assert "volumes not found (nothing to bring): space_data, land_data" in out
        assert "added to" in out and "AISSTREAM_API_KEY, GUARD_ENABLED, SENTINEL_WEB_HOSTNAMES" in out
        assert "git checkout -- backend/data" in out
        assert "kept the old" not in out

    def test_a_second_run_with_force_changes_nothing(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        assert make_import(paths, checkout, docker).run() == 0
        env_text = paths.env_file.read_text()
        capsys.readouterr()

        assert make_import(paths, checkout, docker, force=True).run() == 0

        out = capsys.readouterr().out
        assert "files: 0 copied, 10 already there" in out
        assert "kept the old" not in out
        assert not (paths.data_directory / f"sentinel.db{BACKUP_SUFFIX}").exists()
        assert paths.env_file.read_text() == env_text
        assert "already in" in out and "left as they are" in out

    def test_force_keeps_each_replaced_file(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        paths.live_config_file.parent.mkdir(parents=True)
        paths.live_config_file.write_text("native")
        make_database(paths.database, ["CREATE TABLE native (id INTEGER)"])

        assert make_import(paths, checkout, docker, force=True).run() == 0

        assert paths.live_config_file.read_text() == '{"app": {}}'
        assert Path(f"{paths.live_config_file}{BACKUP_SUFFIX}").read_text() == "native"
        backup = Path(f"{paths.database}{BACKUP_SUFFIX}")
        assert rows(backup, "SELECT name FROM sqlite_master") == [("native",)]
        assert "kept the old sentinel_config.json" in capsys.readouterr().out

    def test_only_the_core_volume_is_needed(
        self, paths: NativeAppPaths, checkout: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        docker = FakeDocker(tmp_path / "bare")
        make_database(docker.volume("sentinel_db") / "sentinel.db", ["CREATE TABLE user_settings (value TEXT)"])
        (checkout / ".env").unlink()
        (checkout / "config" / "sentinel_config.json").unlink()

        assert make_import(paths, checkout, docker, git=FakeGit()).run() == 0

        assert paths.database.is_file()
        assert not (paths.credentials_directory / "certificate-authority").exists()
        out = capsys.readouterr().out
        assert "0 section tables merged in" in out
        assert "added to" not in out and "edited data files" not in out

    def test_hands_the_data_folder_to_the_service_user(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        import os

        owner = ServiceOwner("me", "mine", os.getuid(), os.getgid())
        handed: list[tuple[NativeAppPaths, ServiceOwner | None]] = []
        real = docker_import.hand_over_data_folder

        def hand_over(given_paths: NativeAppPaths, given_owner: ServiceOwner | None) -> None:
            handed.append((given_paths, given_owner))
            real(given_paths, given_owner)

        monkeypatch.setattr(docker_import, "hand_over_data_folder", hand_over)
        # Recorded, not done: `sentinel.env` goes to root, which only root may do.
        chowned: list[tuple[str, int, int]] = []
        monkeypatch.setattr(installation.os, "chown", lambda path, uid, gid, **_: chowned.append((str(path), uid, gid)))
        run = make_import(paths, checkout, docker)
        run.owner = owner

        assert run.run() == 0
        assert handed == [(paths, owner)]
        assert (str(paths.env_file), 0, owner.group_id) in chowned
        assert (str(paths.database), owner.user_id, owner.group_id) in chowned

    def test_every_volume_there(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        for volume, file_name in docker_import.SECTION_DATABASES:
            if volume != "sdr_data":
                make_database(docker.volume(volume) / file_name, [f'CREATE TABLE "{volume}" (id INTEGER)'])

        assert make_import(paths, checkout, docker).run() == 0

        out = capsys.readouterr().out
        assert "7 section tables merged in" in out
        assert "volumes not found" not in out
        assert len(docker.exported) == len(docker_import.VOLUMES)

    def test_an_incomplete_certificate_authority_is_left_behind(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker
    ) -> None:
        (docker.volume("service_credentials") / "certificate-authority" / "private-key.pem").unlink()

        assert make_import(paths, checkout, docker).run() == 0

        assert not (paths.credentials_directory / "certificate-authority").exists()

    @pytest.mark.parametrize("relative", [False, True])
    def test_recordings_from_the_host_folder_compose_mounted(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, relative: bool
    ) -> None:
        host_folder = checkout / "my-recordings"
        host_folder.mkdir()
        (host_folder / "host.wav").write_bytes(b"host")
        setting = "my-recordings" if relative else str(host_folder)
        (checkout / ".env").write_text(f"SENTINEL_RECORDINGS_DIRECTORY={setting}\n")

        assert make_import(paths, checkout, docker).run() == 0

        assert (paths.recordings_directory / "host.wav").read_bytes() == b"host"
        assert not (paths.recordings_directory / "new.wav").exists()

    def test_project_from_the_env_file(self, paths: NativeAppPaths, checkout: Path, tmp_path: Path) -> None:
        docker = FakeDocker(tmp_path / "volumes")
        make_database(docker.volume("sentinel_db") / "sentinel.db", ["CREATE TABLE t (id INTEGER)"])
        renamed = tmp_path / "Elsewhere"
        checkout.rename(renamed)
        (renamed / ".env").write_text(f"COMPOSE_PROJECT_NAME={PROJECT}\n")

        assert make_import(paths, renamed, docker, git=FakeGit()).run() == 0

    def test_env_block_starts_on_its_own_line(self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker) -> None:
        paths.data_directory.mkdir()
        paths.env_file.write_text("A=1")

        assert make_import(paths, checkout, docker).run() == 0

        assert paths.env_file.read_text().startswith("A=1\n\n# Carried over")

    def test_an_empty_env_file_gets_the_block(self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker) -> None:
        paths.data_directory.mkdir()
        paths.env_file.write_text("")

        assert make_import(paths, checkout, docker).run() == 0

        assert paths.env_file.read_text().startswith("\n# Carried over")


class TestRefusals:
    def refused(
        self, docker_import_run: DockerImport, capsys: pytest.CaptureFixture[str], paths: NativeAppPaths
    ) -> str:
        assert docker_import_run.run() == 1
        assert not paths.database.exists()
        assert not (paths.data_directory / ".import-docker").exists()
        return capsys.readouterr().err

    def test_no_docker(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        docker.available_error = "the `docker` command is not installed"
        err = self.refused(make_import(paths, checkout, docker), capsys, paths)
        assert err == "sentinel: the `docker` command is not installed\n"
        assert not paths.data_directory.exists()

    def test_the_stack_is_running(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        docker.running = ["sentinel-app", "sentinel-gateway"]
        err = self.refused(make_import(paths, checkout, docker), capsys, paths)
        assert "the Docker stack is running (sentinel-app, sentinel-gateway)" in err
        assert "`docker compose stop`" in err
        assert not paths.data_directory.exists()

    def test_native_sentinel_is_running(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        control = FakeControl(installed=True, running=True)
        err = self.refused(make_import(paths, checkout, docker, control=control), capsys, paths)
        assert "native Sentinel is running; stop it first with `sentinel stop`" in err

    def test_installed_but_stopped_goes_ahead(self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker) -> None:
        control = FakeControl(installed=True, running=False)
        assert make_import(paths, checkout, docker, control=control).run() == 0

    def test_no_core_volume(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        err = self.refused(make_import(paths, checkout, docker, project="other"), capsys, paths)
        assert "there is no Docker volume other_sentinel_db" in err
        assert "--project" in err

    def test_native_data_without_force(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        make_database(paths.database, ["CREATE TABLE native (id INTEGER)"])
        assert make_import(paths, checkout, docker).run() == 1
        assert "already exists; pass --force" in capsys.readouterr().err
        assert rows(paths.database, "SELECT name FROM sqlite_master") == [("native",)]
        assert docker.exported == []

    def test_no_image(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        docker.image = None
        err = self.refused(make_import(paths, checkout, docker), capsys, paths)
        assert "pass one with --image" in err

    def test_a_given_image_wins(self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker) -> None:
        docker.image = None
        run = make_import(paths, checkout, docker)
        run.options = ImportOptions(docker_checkout=checkout, image="mine:1")
        assert run.run() == 0
        assert {image for _, image in docker.exported} == {"mine:1"}

    def test_a_volume_that_cannot_be_read(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        docker.export_error = "copying the volume sentinel_sentinel_db failed: boom"
        err = self.refused(make_import(paths, checkout, docker), capsys, paths)
        assert err == "sentinel: copying the volume sentinel_sentinel_db failed: boom\n"

    def test_databases_that_cannot_be_merged(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        make_database(
            docker.volume("space_data") / "space.db",
            ["CREATE TABLE sdr_recordings (id TEXT, directory TEXT)", "INSERT INTO sdr_recordings VALUES ('x', '')"],
        )
        err = self.refused(make_import(paths, checkout, docker), capsys, paths)
        assert "the databases can't be merged: both" in err

    def test_files_that_differ_without_force(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        paths.recordings_directory.mkdir(parents=True)
        for index in range(12):
            (docker.volume("sdr_recordings") / f"r{index}.wav").write_bytes(b"docker")
            (paths.recordings_directory / f"r{index}.wav").write_bytes(b"native")

        err = self.refused(make_import(paths, checkout, docker), capsys, paths)

        assert "these files already exist and differ from Docker's" in err
        assert err.count(f"\n  {paths.recordings_directory}") == 10
        assert "…and 2 more" in err
        assert (paths.recordings_directory / "r0.wav").read_bytes() == b"native"
        assert not (paths.tiles_directory / "region.pmtiles").exists()

    def test_a_few_files_that_differ_are_all_listed(
        self, paths: NativeAppPaths, checkout: Path, docker: FakeDocker, capsys: pytest.CaptureFixture[str]
    ) -> None:
        paths.live_config_file.parent.mkdir(parents=True)
        paths.live_config_file.write_text("native")
        err = self.refused(make_import(paths, checkout, docker), capsys, paths)
        assert str(paths.live_config_file) in err
        assert "more" not in err


# ---------------------------------------------------------------------------
# Helpers


@pytest.mark.parametrize(
    ("env_values", "folder", "expected"),
    [
        ({}, "Sentinel", "sentinel"),
        ({}, "My Sentinel.v2", "mysentinelv2"),
        ({"COMPOSE_PROJECT_NAME": " Prod "}, "Sentinel", "prod"),
        ({"COMPOSE_PROJECT_NAME": ""}, "sentinel-dev", "sentinel-dev"),
    ],
)
def test_compose_project_name(tmp_path: Path, env_values: dict[str, str], folder: str, expected: str) -> None:
    checkout = tmp_path / folder
    checkout.mkdir()
    assert compose_project_name(checkout, env_values) == expected


def test_files_under_skips_links_and_a_missing_folder(tmp_path: Path) -> None:
    assert files_under(tmp_path / "missing") == []
    (tmp_path / "a").mkdir()
    (tmp_path / "a" / "file").write_text("x")
    (tmp_path / "link").symlink_to(tmp_path / "a" / "file")
    assert files_under(tmp_path) == [tmp_path / "a" / "file"]


@pytest.mark.parametrize(
    ("value", "line"),
    [
        ("sentinel.local,192.168.1.20", "KEY=sentinel.local,192.168.1.20"),
        ("https://example.com/x?y=1", 'KEY="https://example.com/x?y=1"'),
        ("", "KEY="),
        ("two words", 'KEY="two words"'),
        ('say "hi" \\ there\nnext', 'KEY="say \\"hi\\" \\\\ there\\nnext"'),
    ],
)
def test_env_line(value: str, line: str) -> None:
    assert env_line("KEY", value) == line


def test_env_lines_read_back_as_written(tmp_path: Path) -> None:
    from dotenv import dotenv_values

    values = {"A": 'say "hi" \\ there', "B": "two words", "C": "plain"}
    env_file = tmp_path / "sentinel.env"
    env_file.write_text(env_block(values, datetime(2026, 1, 2, tzinfo=UTC)))
    assert dotenv_values(env_file) == values


def test_carried_env_values() -> None:
    assert carried_env_values(
        {
            "SENTINEL_WEB_HOSTNAMES": "a.local",
            "GUARD_ENABLED": "",
            "COMPOSE_FILE": "docker-compose.yml",
            "ADSB_OFFGRID_URL": "http://adsb-decoder:8080/data/aircraft.json",
            "OFFLINE_BASEMAP_SOURCE_URL": "https://tiles.example/planet.pmtiles",
            "OFFLINE_TERRAIN_SOURCE_URL": "http://[bad",
            "SDR_MANAGER_LOCAL_HOTSPOT_GATEWAY_CIDR": "10.42.0.1/24",
        }
    ) == {
        "OFFLINE_BASEMAP_SOURCE_URL": "https://tiles.example/planet.pmtiles",
        "OFFLINE_TERRAIN_SOURCE_URL": "http://[bad",
        "SDR_MANAGER_LOCAL_HOTSPOT_GATEWAY_CIDR": "10.42.0.1/24",
        "SENTINEL_WEB_HOSTNAMES": "a.local",
    }


class TestChangedDataFiles:
    def test_a_real_checkout(self, tmp_path: Path) -> None:
        checkout = tmp_path / "repo"
        data = checkout / "backend" / "data"
        data.mkdir(parents=True)
        (data / "sdr_frequencies.json").write_text("[]")
        (data / "band_plan.json").write_text("[]")
        (data / "notes.txt").write_text("a")
        git = ["git", "-C", str(checkout), "-c", "user.name=t", "-c", "user.email=t@example.com"]
        subprocess.run([*git, "init", "-q"], check=True)
        subprocess.run([*git, "add", "."], check=True)
        subprocess.run([*git, "commit", "-q", "-m", "seed"], check=True)
        (data / "sdr_frequencies.json").write_text("[1]")
        (data / "notes.txt").write_text("b")
        (data / "band_plan.json").unlink()

        assert changed_data_files(checkout) == ["backend/data/sdr_frequencies.json"]

    def test_not_a_checkout(self, tmp_path: Path) -> None:
        assert changed_data_files(tmp_path) == []

    def test_no_git(self, tmp_path: Path) -> None:
        def missing(arguments: Sequence[str]) -> subprocess.CompletedProcess[str]:
            raise FileNotFoundError("git")

        assert changed_data_files(tmp_path, missing) == []

    def test_trusts_the_checkout_when_run_as_root(self, tmp_path: Path) -> None:
        git = FakeGit()
        changed_data_files(tmp_path, git)
        assert git.calls[0][:3] == ["git", "-c", f"safe.directory={tmp_path}"]


# ---------------------------------------------------------------------------
# The docker command line


class FakeRunner:
    def __init__(self, results: dict[str, tuple[int, str, str]] | None = None, missing: bool = False) -> None:
        self.results = results or {}
        self.missing = missing
        self.calls: list[list[str]] = []

    def __call__(self, arguments: Sequence[str]) -> subprocess.CompletedProcess[str]:
        self.calls.append(list(arguments))
        if self.missing:
            raise FileNotFoundError("docker")
        code, out, err = self.results.get(" ".join(arguments[1:3]), (0, "", ""))
        return subprocess.CompletedProcess(arguments, code, out, err)


class FakeProcess:
    def __init__(self, stdout: bytes | None, exit_code: int = 0, stderr: bytes = b"") -> None:
        self.stdout = io.BytesIO(stdout) if stdout is not None else None
        self.stderr = io.BytesIO(stderr)
        self.exit_code = exit_code
        self.killed = False

    def wait(self) -> int:
        return self.exit_code

    def kill(self) -> None:
        self.killed = True


def tar_of(entries: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w") as archive:
        for name, content in entries.items():
            info = tarfile.TarInfo(name)
            info.size = len(content)
            archive.addfile(info, io.BytesIO(content))
    return buffer.getvalue()


class TestDockerCli:
    def test_check_available(self) -> None:
        runner = FakeRunner()
        DockerCli(run=runner).check_available()
        assert runner.calls == [["docker", "version", "--format", "{{.Server.Version}}"]]

    def test_daemon_not_answering(self) -> None:
        runner = FakeRunner({"version --format": (1, "", "Cannot connect to the Docker daemon\n")})
        with pytest.raises(DockerError, match="failed: Cannot connect to the Docker daemon$"):
            DockerCli(run=runner).check_available()

    def test_no_docker_command(self) -> None:
        cli_ = DockerCli(run=FakeRunner(missing=True))
        with pytest.raises(DockerError, match="not installed"):
            cli_.check_available()
        with pytest.raises(DockerError, match="not installed"):
            cli_.volume_exists("v")

    def test_volume_exists(self) -> None:
        runner = FakeRunner({"volume inspect": (1, "", "no such volume")})
        assert DockerCli(run=runner).volume_exists("sentinel_space_data") is False
        assert runner.calls == [["docker", "volume", "inspect", "sentinel_space_data"]]
        assert DockerCli(run=FakeRunner()).volume_exists("v") is True

    def test_running_containers(self) -> None:
        runner = FakeRunner({"ps --filter": (0, "sentinel-gateway\n\nsentinel-app\n", "")})
        assert DockerCli(run=runner).running_containers("sentinel") == ["sentinel-app", "sentinel-gateway"]
        assert runner.calls[0] == [
            "docker",
            "ps",
            "--filter",
            "label=com.docker.compose.project=sentinel",
            "--format",
            "{{.Names}}",
        ]

    def test_backend_image_from_the_app_container(self) -> None:
        runner = FakeRunner({"ps --all": (0, "sentinel-app:latest\nold\n", "")})
        assert DockerCli(run=runner).backend_image("sentinel") == "sentinel-app:latest"
        assert "label=com.docker.compose.service=app" in runner.calls[0]

    def test_backend_image_by_compose_default_name(self) -> None:
        runner = FakeRunner({"ps --all": (0, "\n", "")})
        assert DockerCli(run=runner).backend_image("sentinel") == "sentinel-app"
        assert runner.calls[1] == ["docker", "image", "inspect", "sentinel-app"]

    def test_no_backend_image(self) -> None:
        runner = FakeRunner({"ps --all": (0, "", ""), "image inspect": (1, "", "no such image")})
        assert DockerCli(run=runner).backend_image("sentinel") is None

    def test_export_volume(self, tmp_path: Path) -> None:
        opened: list[list[str]] = []
        process = FakeProcess(tar_of({"./sentinel.db": b"db", "./tiles/a.pmtiles": b"t"}))

        def open_process(arguments: Sequence[str]) -> FakeProcess:
            opened.append(list(arguments))
            return process

        DockerCli(open_process=open_process).export_volume("sentinel_sentinel_db", "img", tmp_path / "out")

        assert (tmp_path / "out" / "sentinel.db").read_bytes() == b"db"
        assert (tmp_path / "out" / "tiles" / "a.pmtiles").read_bytes() == b"t"
        assert opened == [
            [
                "docker",
                "run",
                "--rm",
                "--network",
                "none",
                "--user",
                "0:0",
                "--volume",
                "sentinel_sentinel_db:/from:ro",
                "--entrypoint",
                "tar",
                "img",
                "-C",
                "/from",
                "-cf",
                "-",
                ".",
            ]
        ]

    def test_export_refuses_an_entry_outside_the_folder(self, tmp_path: Path) -> None:
        process = FakeProcess(tar_of({"../escape": b"x"}))
        with pytest.raises(DockerError, match="copying the volume v failed"):
            DockerCli(open_process=lambda arguments: process).export_volume("v", "img", tmp_path / "out")
        assert process.killed
        assert not (tmp_path / "escape").exists()

    def test_export_with_no_output(self, tmp_path: Path) -> None:
        process = FakeProcess(None)
        with pytest.raises(DockerError, match="no output from the container"):
            DockerCli(open_process=lambda arguments: process).export_volume("v", "img", tmp_path / "out")

    def test_export_container_failure(self, tmp_path: Path) -> None:
        process = FakeProcess(tar_of({}), exit_code=125, stderr=b"Unable to find image 'img'\n")
        with pytest.raises(DockerError, match="failed: Unable to find image 'img'$"):
            DockerCli(open_process=lambda arguments: process).export_volume("v", "img", tmp_path / "out")

    def test_export_container_failure_without_stderr(self, tmp_path: Path) -> None:
        process = FakeProcess(tar_of({}), exit_code=1)
        process.stderr = None  # type: ignore[assignment]
        with pytest.raises(DockerError, match="copying the volume v failed: $"):
            DockerCli(open_process=lambda arguments: process).export_volume("v", "img", tmp_path / "out")


def test_default_runners_run_real_programs(tmp_path: Path) -> None:
    result = docker_import._run_command(["true"])
    assert result.returncode == 0
    process = docker_import._open_process(["printf", "x"])
    assert process.stdout is not None and process.stdout.read() == b"x"
    assert process.wait() == 0


# ---------------------------------------------------------------------------
# The command line


class TestCommandLine:
    def test_parses(self) -> None:
        parsed = cli.parse(["import-docker", "--from", "/srv/Sentinel", "--project", "p", "--image", "i", "--force"])
        assert (parsed.docker_checkout, parsed.project, parsed.image, parsed.force) == (
            Path("/srv/Sentinel"),
            "p",
            "i",
            True,
        )
        defaults = cli.parse(["import-docker"])
        assert (defaults.docker_checkout, defaults.user, defaults.group, defaults.force) == (
            None,
            "sentinel",
            None,
            False,
        )

    def context(self, tmp_path: Path, is_linux: bool) -> CommandContext:
        return CommandContext(
            paths=NativeAppPaths(tmp_path / "sentinel.env", tmp_path / "data", None),
            checkout=tmp_path / "checkout",
            control=FakeControl(),
            is_linux=is_linux,
        )

    def test_linux_needs_root(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        monkeypatch.setattr(cli, "build_context", lambda: self.context(tmp_path, True))
        assert cli.run_import_docker(cli.parse(["import-docker"]), geteuid=lambda: 1000) == 1
        assert "run it with sudo" in capsys.readouterr().err

    def test_linux_needs_the_service_user(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        monkeypatch.setattr(cli, "build_context", lambda: self.context(tmp_path, True))
        parsed = cli.parse(["import-docker", "--user", "no-such-user-here"])
        assert cli.run_import_docker(parsed, geteuid=lambda: 0) == 1
        assert "the user 'no-such-user-here' does not exist" in capsys.readouterr().err

    def test_linux_as_root_hands_the_files_to_the_service_user(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
    ) -> None:
        import grp
        import os
        import pwd

        user = pwd.getpwuid(os.getuid()).pw_name
        group = grp.getgrgid(os.getgid()).gr_name
        monkeypatch.setattr(cli, "build_context", lambda: self.context(tmp_path, True))
        seen: list[DockerImport] = []
        monkeypatch.setattr(DockerImport, "run", lambda self: seen.append(self) or 0)

        parsed = cli.parse(["import-docker", "--user", user, "--group", group])
        assert cli.run_import_docker(parsed, geteuid=lambda: 0) == 0

        assert seen[0].owner is not None and seen[0].owner.user == user
        assert isinstance(seen[0].docker, DockerCli)

    def test_macos_runs_as_the_user_from_this_checkout(self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
        monkeypatch.setattr(cli, "build_context", lambda: self.context(tmp_path, False))
        seen: list[DockerImport] = []
        monkeypatch.setattr(DockerImport, "run", lambda self: seen.append(self) or 0)

        assert cli.main(["import-docker", "--force"]) == 0

        assert seen[0].owner is None
        assert seen[0].options == ImportOptions(docker_checkout=(tmp_path / "checkout").resolve(), force=True)
