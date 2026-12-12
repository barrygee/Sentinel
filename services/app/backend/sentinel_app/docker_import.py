"""`sentinel import-docker`: move a Docker install's data into the native data folder (ADR 0009, plan task 4.2).

What it carries over, from the compose project's volumes (`<project>_<volume>`)
and the Docker checkout:

| From | To |
|---|---|
| `sentinel_db` (`sentinel.db`) and every section's database | one merged `sentinel.db` (`database_merge`) |
| `sentinel_db`'s `tiles/` (offline map regions) | `<data>/tiles/` |
| `sdr_recordings`, or the host folder `SENTINEL_RECORDINGS_DIRECTORY` | `<data>/recordings/` |
| `sdr_data`'s legacy `recordings/` | `<data>/recordings/` (where `""` points natively too) |
| `radio_data`'s `iq-captures/` (captures the SDR section had not collected) | `<data>/iq-captures/` |
| `sdr_manager_local_data` (`sdr-manager-local.db`) | `<data>/sdr-manager-local/`, copied, not merged |
| `service_credentials`' `certificate-authority/` | `<data>/credentials/certificate-authority/` |
| `./config/sentinel_config.json` | `<data>/config/` |
| data files changed in `./backend/data` | `<data>/data-files/` |
| `.env`, the settings that mean something natively | appended to `sentinel.env` |

The deployment CA comes across so the remote Sentinels that pinned this
machine keep trusting it: the next start reissues every native certificate the
old CA did not sign (`backend.scripts.native_credentials`).

Docker is only read. Volumes are pulled out with a throwaway container
(`docker run --rm … tar`) on the stack's own backend image, read-only and with
no network, and are never removed; the checkout is not changed either.

It refuses, writing nothing, while the Docker stack or native Sentinel is
running, and when the native install already has data, unless `--force`. With
`--force` every file it replaces is kept beside the new one as
`<name>.before-import-docker`, and running it again is safe.
"""

from __future__ import annotations

import filecmp
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tarfile
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import IO, Protocol
from urllib.parse import urlsplit

from sentinel_app.database_merge import DatabaseMergeRefused, MergeReport, merge_docker_databases
from sentinel_app.launcher import read_env_file
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_commands import EXIT_FAILED, EXIT_OK, CommandContext
from sentinel_app.service_control.control import ServiceControlError
from sentinel_app.service_control.installation import (
    PRIVATE_DIRECTORY_MODE,
    InstallationError,
    ServiceOwner,
    create_data_folders,
    ensure_env_file,
    hand_over_data_folder,
    sdr_manager_local_directory,
)

# The compose volumes, by the name compose gives them before the project prefix.
CORE_VOLUME = "sentinel_db"
CORE_DATABASE = "sentinel.db"
SECTION_DATABASES: tuple[tuple[str, str], ...] = (
    ("space_data", "space.db"),
    ("land_data", "land.db"),
    ("air_data", "air.db"),
    ("sea_data", "sea.db"),
    ("radio_data", "radio.db"),
    ("sdr_data", "sdr.db"),
    ("sdr_manager_remote_data", "sdr-manager-remote.db"),
)
CREDENTIALS_VOLUME = "service_credentials"
RECORDINGS_VOLUME = "sdr_recordings"
SDR_MANAGER_LOCAL_VOLUME = "sdr_manager_local_data"
SDR_MANAGER_LOCAL_DATABASE = "sdr-manager-local.db"
VOLUMES: tuple[str, ...] = (
    CORE_VOLUME,
    *(volume for volume, _ in SECTION_DATABASES),
    CREDENTIALS_VOLUME,
    RECORDINGS_VOLUME,
    SDR_MANAGER_LOCAL_VOLUME,
)

DOCKER_RECORDINGS_FOLDER = "/recordings"
"""Where the SDR section saved recordings inside its container; each recording stores it."""
RECORDINGS_DIRECTORY_VARIABLE = "SENTINEL_RECORDINGS_DIRECTORY"
CERTIFICATE_AUTHORITY_FOLDER = "certificate-authority"
CERTIFICATE_AUTHORITY_FILES = ("certificate.pem", "private-key.pem")
IQ_CAPTURES_FOLDER = "iq-captures"
TILES_FOLDER = "tiles"
LEGACY_RECORDINGS_FOLDER = "recordings"
DATA_FILES_FOLDER = Path("backend") / "data"
LIVE_CONFIG_FILE = Path("config") / "sentinel_config.json"

STAGING_FOLDER = ".import-docker"
"""Inside the data folder, so every file moves into place on the same file system."""
BACKUP_SUFFIX = ".before-import-docker"
PRIVATE_FILE_MODE = 0o600

# `.env` settings that mean the same natively. Everything else in a Docker
# `.env` is about compose, its networks, the gateway, NATS or file paths
# inside containers, and natively is fixed by the launcher or meaningless.
CARRIED_ENV_KEYS: frozenset[str] = frozenset(
    {
        "SENTINEL_WEB_HOSTNAMES",
        "SENTINEL_ALLOWED_HOSTS",
        "AISSTREAM_API_KEY",
        "ADSB_OFFGRID_URL",
        "OFFLINE_BASEMAP_SOURCE_URL",
        "OFFLINE_TERRAIN_SOURCE_URL",
        "GUARD_ENABLED",
        "GUARD_PASSIVE_MODE",
        "GUARD_ACCESS_ENFORCEMENT",
        "GUARD_CLIENT_NETWORKS",
        "GUARD_PEER_NETWORKS",
        "GUARD_EXEMPT_IPS",
        "GUARD_IP_ALLOWLIST",
        "GUARD_IP_BLOCKLIST",
        "GUARD_ALLOWED_REFERRER_DOMAINS",
        "GUARD_ENFORCE_HTTPS",
        "GUARD_CORS_ALLOW_ORIGINS",
        "GUARD_IPINFO_TOKEN",
        "GUARD_BLOCKED_COUNTRIES",
        "GUARD_ALLOWED_COUNTRIES",
        "GUARD_BLOCK_CLOUD_PROVIDERS",
        "GUARD_EMERGENCY_MODE",
        "GUARD_EMERGENCY_ALLOWLIST",
        "GUARD_LOG_FORMAT",
        "GUARD_AGENT_API_KEY",
        "GUARD_AGENT_PROJECT_ID",
        "GUARD_AGENT_ENDPOINT",
        "GUARD_ENABLE_DYNAMIC_RULES",
        "GUARD_ENABLE_OTEL",
        "GUARD_OTEL_ENDPOINT",
        "GUARD_ENABLE_LOGFIRE",
        "SDR_MANAGER_LOCAL_HTTP_PORT",
        "SDR_MANAGER_LOCAL_CORS_ORIGINS",
        "SDR_MANAGER_LOCAL_PRIVATE_EXTRA_NETWORKS",
        "SDR_MANAGER_LOCAL_MAX_DEVICES",
        "SDR_MANAGER_LOCAL_RECONCILE_INTERVAL_S",
        "SDR_MANAGER_LOCAL_HARDWARE",
        "SDR_MANAGER_LOCAL_LOCATION_REFRESH_S",
        "SDR_MANAGER_LOCAL_LOG_LEVEL",
        "SDR_MANAGER_LOCAL_HOTSPOT_CONTROL_ENABLED",
        "SDR_MANAGER_LOCAL_HOTSPOT_REQUIRE_AUTH_TOKEN",
        "SDR_MANAGER_LOCAL_HOTSPOT_CONNECTION_NAME",
        "SDR_MANAGER_LOCAL_HOTSPOT_INTERFACE",
        "SDR_MANAGER_LOCAL_HOTSPOT_GATEWAY_CIDR",
        "SDR_MANAGER_LOCAL_HOTSPOT_CONFIRM_TIMEOUT_S",
        "SDR_MANAGER_LOCAL_NMCLI_TIMEOUT_S",
        "SDR_MANAGER_REMOTE_POLL_INTERVAL_S",
        "SDR_MANAGER_REMOTE_POLL_BACKOFF_START_S",
        "SDR_MANAGER_REMOTE_POLL_BACKOFF_MAX_S",
        "SDR_MANAGER_REMOTE_LOCATION_REFRESH_S",
        "SDR_MANAGER_REMOTE_CONNECT_TIMEOUT_S",
        "SDR_MANAGER_REMOTE_READ_TIMEOUT_S",
        "SDR_MANAGER_REMOTE_LOCAL_LINK_INTERVAL_S",
    }
)
COMPOSE_HOSTS = frozenset({"adsb-decoder", "gateway", "app", "radio", "nats", "redis", "host.docker.internal"})
"""A URL to one of these points into the compose network, so it stays behind (the native default applies)."""

_PLAIN_ENV_VALUE = re.compile(r"[A-Za-z0-9_./:,@+=%-]*")
_COMPOSE_NAME_DISALLOWED = re.compile(r"[^a-z0-9_-]")


class ImportRefused(RuntimeError):
    """The import can't go ahead; the message says why and what to do. Nothing was changed."""


class DockerError(RuntimeError):
    """A `docker` command failed; the message has its output."""


# ---------------------------------------------------------------------------
# Docker


CommandRunner = Callable[[Sequence[str]], "subprocess.CompletedProcess[str]"]


def _run_command(arguments: Sequence[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(list(arguments), capture_output=True, text=True, check=False)


class StreamingProcess(Protocol):
    stdout: IO[bytes] | None
    stderr: IO[bytes] | None

    def wait(self) -> int: ...

    def kill(self) -> None: ...


ProcessOpener = Callable[[Sequence[str]], StreamingProcess]


def _open_process(arguments: Sequence[str]) -> StreamingProcess:
    return subprocess.Popen(list(arguments), stdout=subprocess.PIPE, stderr=subprocess.PIPE)


class DockerVolumes(Protocol):
    """What the import needs from Docker."""

    def check_available(self) -> None: ...

    def volume_exists(self, volume: str) -> bool: ...

    def running_containers(self, project: str) -> list[str]: ...

    def backend_image(self, project: str) -> str | None: ...

    def export_volume(self, volume: str, image: str, destination: Path) -> None: ...


@dataclass
class DockerCli:
    """`DockerVolumes` through the `docker` command line."""

    run: CommandRunner = _run_command
    open_process: ProcessOpener = _open_process

    def _checked(self, arguments: Sequence[str]) -> str:
        try:
            result = self.run(["docker", *arguments])
        except FileNotFoundError:
            raise DockerError("the `docker` command is not installed") from None
        if result.returncode != 0:
            raise DockerError(f"`docker {' '.join(arguments)}` failed: {(result.stderr or result.stdout).strip()}")
        return result.stdout

    def check_available(self) -> None:
        """Raises `DockerError` when there is no `docker` command or its daemon doesn't answer."""
        self._checked(["version", "--format", "{{.Server.Version}}"])

    def volume_exists(self, volume: str) -> bool:
        try:
            result = self.run(["docker", "volume", "inspect", volume])
        except FileNotFoundError:
            raise DockerError("the `docker` command is not installed") from None
        return result.returncode == 0

    def running_containers(self, project: str) -> list[str]:
        """The names of the project's running containers."""
        output = self._checked(
            ["ps", "--filter", f"label=com.docker.compose.project={project}", "--format", "{{.Names}}"]
        )
        return sorted(line for line in output.splitlines() if line.strip())

    def backend_image(self, project: str) -> str | None:
        """The image the project's `app` service ran (every section shares it), or compose's default name for it."""
        output = self._checked(
            [
                "ps",
                "--all",
                "--filter",
                f"label=com.docker.compose.project={project}",
                "--filter",
                "label=com.docker.compose.service=app",
                "--format",
                "{{.Image}}",
            ]
        )
        images = [line.strip() for line in output.splitlines() if line.strip()]
        if images:
            return images[0]
        default_name = f"{project}-app"
        result = self.run(["docker", "image", "inspect", default_name])
        return default_name if result.returncode == 0 else None

    def export_volume(self, volume: str, image: str, destination: Path) -> None:
        """Copy the volume's files into `destination` through a read-only, offline, throwaway container.

        The tar stream is unpacked with tarfile's `data` filter, so an entry
        that would land outside `destination` (an absolute path, `..`, a link
        out) is refused.
        """
        destination.mkdir(parents=True, exist_ok=True)
        arguments = [
            "docker",
            "run",
            "--rm",
            "--network",
            "none",
            "--user",
            "0:0",
            "--volume",
            f"{volume}:/from:ro",
            "--entrypoint",
            "tar",
            image,
            "-C",
            "/from",
            "-cf",
            "-",
            ".",
        ]
        process = self.open_process(arguments)
        try:
            if process.stdout is None:
                raise OSError("no output from the container")
            with tarfile.open(fileobj=process.stdout, mode="r|") as archive:
                archive.extractall(destination, filter="data")
        except (tarfile.TarError, OSError) as error:
            process.kill()
            process.wait()
            raise DockerError(f"copying the volume {volume} failed: {error}") from error
        if process.wait() != 0:
            message = process.stderr.read().decode(errors="replace").strip() if process.stderr else ""
            raise DockerError(f"copying the volume {volume} failed: {message}")


# ---------------------------------------------------------------------------
# What to copy


@dataclass(frozen=True)
class ImportOptions:
    docker_checkout: Path
    """The checkout `docker compose` ran from: its `.env`, `./config` and `./backend/data`."""
    project: str | None = None
    """The compose project name; by default `.env`'s `COMPOSE_PROJECT_NAME`, else the checkout folder's name."""
    image: str | None = None
    """The image to read the volumes with; by default the stack's own backend image."""
    force: bool = False


@dataclass(frozen=True)
class FileCopy:
    source: Path
    destination: Path


@dataclass
class ImportReport:
    volumes: list[str] = field(default_factory=list)
    missing_volumes: list[str] = field(default_factory=list)
    copied: int = 0
    unchanged: int = 0
    backed_up: list[Path] = field(default_factory=list)
    env_keys: list[str] = field(default_factory=list)
    env_keys_kept: list[str] = field(default_factory=list)
    data_files: list[str] = field(default_factory=list)


def compose_project_name(checkout: Path, env_values: Mapping[str, str]) -> str:
    """The name compose prefixed the volumes with: `COMPOSE_PROJECT_NAME`, else the folder's name, normalised as
    compose does (lower case, only letters, digits, `-` and `_`)."""
    name = env_values.get("COMPOSE_PROJECT_NAME", "").strip() or checkout.resolve().name
    return _COMPOSE_NAME_DISALLOWED.sub("", name.lower())


def files_under(folder: Path) -> list[Path]:
    """Every regular file under `folder`, sorted; none when it doesn't exist. Links are left out."""
    if not folder.is_dir():
        return []
    return sorted(path for path in folder.rglob("*") if path.is_file() and not path.is_symlink())


def tree_copies(source: Path, destination: Path) -> list[FileCopy]:
    return [FileCopy(path, destination / path.relative_to(source)) for path in files_under(source)]


def changed_data_files(checkout: Path, run: CommandRunner = _run_command) -> list[str]:
    """The JSON data files under `backend/data` that differ from the checkout's commit (edited in the app).

    `safe.directory` names the checkout, because this runs as root on a checkout a user owns.
    """
    try:
        result = run(
            [
                "git",
                "-c",
                f"safe.directory={checkout}",
                "-C",
                str(checkout),
                "diff",
                "--name-only",
                "HEAD",
                "--",
                str(DATA_FILES_FOLDER),
            ]
        )
    except FileNotFoundError:
        return []
    if result.returncode != 0:
        return []
    return sorted(
        name
        for name in (line.strip() for line in result.stdout.splitlines())
        if name.endswith(".json") and (checkout / name).is_file()
    )


def carried_env_values(env_values: Mapping[str, str]) -> dict[str, str]:
    """The `.env` settings that mean the same natively, without blank ones or ones that point into compose."""
    return {
        key: value
        for key, value in sorted(env_values.items())
        if key in CARRIED_ENV_KEYS and value and not _points_into_compose(value)
    }


def _points_into_compose(value: str) -> bool:
    """Whether `value` is a URL whose host is a compose service name (or Docker's name for this machine)."""
    if "://" not in value:
        return False
    try:
        host = urlsplit(value).hostname
    except ValueError:
        return False
    return host in COMPOSE_HOSTS


def env_line(key: str, value: str) -> str:
    """`KEY=value`, double-quoted (python-dotenv's escapes) unless the value needs no quoting."""
    if _PLAIN_ENV_VALUE.fullmatch(value):
        return f"{key}={value}"
    escaped = value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")
    return f'{key}="{escaped}"'


def env_block(values: Mapping[str, str], now: datetime) -> str:
    lines = [f"# Carried over from Docker's .env by `sentinel import-docker` on {now:%Y-%m-%d}."]
    lines += [env_line(key, value) for key, value in values.items()]
    return "\n".join(lines) + "\n"


def _same_file(first: Path, second: Path) -> bool:
    return filecmp.cmp(first, second, shallow=False)


def _backup_path(path: Path) -> Path:
    return path.with_name(path.name + BACKUP_SUFFIX)


def _copy_into_place(copy: FileCopy) -> None:
    """Copy through a temporary file beside the destination, so a reader never sees half a file."""
    copy.destination.parent.mkdir(parents=True, exist_ok=True)
    partial = copy.destination.with_name(copy.destination.name + ".part")
    shutil.copy2(copy.source, partial)
    os.replace(partial, copy.destination)


def _checkpointed_copy(database: Path, destination: Path) -> None:
    """One self-contained copy of an SQLite database (its `-wal` included) with the backup API."""
    source = sqlite3.connect(f"{database.resolve().as_uri()}?mode=ro", uri=True)
    target = sqlite3.connect(destination)
    try:
        source.backup(target)
    finally:
        target.close()
        source.close()


# ---------------------------------------------------------------------------
# The import


@dataclass
class DockerImport:
    """One run of `sentinel import-docker`; `run()` returns the exit code."""

    context: CommandContext
    options: ImportOptions
    docker: DockerVolumes
    owner: ServiceOwner | None
    run_git: CommandRunner = _run_command
    now: Callable[[], datetime] = lambda: datetime.now(UTC)
    report: ImportReport = field(default_factory=ImportReport)

    @property
    def paths(self) -> NativeAppPaths:
        return self.context.paths

    @property
    def staging(self) -> Path:
        return self.paths.data_directory / STAGING_FOLDER

    def run(self) -> int:
        try:
            merge = self._import()
        except (ImportRefused, DockerError, InstallationError, ServiceControlError) as error:
            print(f"sentinel: {error}", file=sys.stderr)
            return EXIT_FAILED
        self._print_report(merge)
        return EXIT_OK

    # -- checks, before anything is written

    def _check_before_writing(self, project: str) -> tuple[list[str], str]:
        """The volumes there are and the image to read them with; refuses when the import can't go ahead."""
        self.docker.check_available()
        running = self.docker.running_containers(project)
        if running:
            raise ImportRefused(
                f"the Docker stack is running ({', '.join(running)}); stop it first with `docker compose stop` "
                f"in {self.options.docker_checkout} (not `down -v`: that deletes the volumes)"
            )
        if self.context.control.is_installed() and any(status.running for status in self.context.control.statuses()):
            raise ImportRefused("native Sentinel is running; stop it first with `sentinel stop`")
        volumes = [volume for volume in VOLUMES if self.docker.volume_exists(f"{project}_{volume}")]
        if CORE_VOLUME not in volumes:
            raise ImportRefused(
                f"there is no Docker volume {project}_{CORE_VOLUME}; `docker volume ls` lists them: "
                "pass the part before `_sentinel_db` as --project"
            )
        if self.paths.database.exists() and not self.options.force:
            raise ImportRefused(
                f"{self.paths.database} already exists; pass --force to replace it "
                f"(the current one is kept as {CORE_DATABASE}{BACKUP_SUFFIX})"
            )
        image = self.options.image or self.docker.backend_image(project)
        if image is None:
            raise ImportRefused(
                "can't find the stack's backend image to read the volumes with; "
                "pass one with --image (`docker image ls` lists them)"
            )
        self.report.volumes = volumes
        self.report.missing_volumes = [volume for volume in VOLUMES if volume not in volumes]
        return volumes, image

    # -- the steps

    def _import(self) -> MergeReport:
        checkout_env = read_env_file(self.options.docker_checkout / ".env")
        project = self.options.project or compose_project_name(self.options.docker_checkout, checkout_env)
        volumes, image = self._check_before_writing(project)

        create_data_folders(self.paths, self.owner)
        shutil.rmtree(self.staging, ignore_errors=True)
        self.staging.mkdir(mode=PRIVATE_DIRECTORY_MODE)
        try:
            for volume in volumes:
                print(f"Copying the volume {project}_{volume}…")
                self.docker.export_volume(f"{project}_{volume}", image, self.staging / volume)
            merged, merge = self._merge()
            copies = self._file_copies(checkout_env)
            if not self.options.force:
                self._refuse_conflicts(copies)
            self._apply(copies)
            self._carry_env(checkout_env)
            # The database last: until it is in place, a run without --force may start again.
            self._apply([FileCopy(merged, self.paths.database)])
            self._secure_certificate_authority()
            hand_over_data_folder(self.paths, self.owner)
        finally:
            shutil.rmtree(self.staging, ignore_errors=True)
        return merge

    def _merge(self) -> tuple[Path, MergeReport]:
        sections = [
            self.staging / volume / file_name
            for volume, file_name in SECTION_DATABASES
            if (self.staging / volume / file_name).is_file()
        ]
        merged = self.staging / CORE_DATABASE
        try:
            merge = merge_docker_databases(
                self.staging / CORE_VOLUME / CORE_DATABASE,
                sections,
                merged,
                recording_directory_moves={DOCKER_RECORDINGS_FOLDER: str(self.paths.recordings_directory)},
            )
        except DatabaseMergeRefused as error:
            raise ImportRefused(f"the databases can't be merged: {error}") from error
        return merged, merge

    def _file_copies(self, checkout_env: Mapping[str, str]) -> list[FileCopy]:
        paths = self.paths
        staging = self.staging
        copies = tree_copies(staging / CORE_VOLUME / TILES_FOLDER, paths.tiles_directory)
        copies += tree_copies(self._recordings_source(checkout_env), paths.recordings_directory)
        copies += tree_copies(staging / "sdr_data" / LEGACY_RECORDINGS_FOLDER, paths.recordings_directory)
        copies += tree_copies(staging / "radio_data" / IQ_CAPTURES_FOLDER, paths.data_directory / IQ_CAPTURES_FOLDER)

        sdr_manager_local_database = staging / SDR_MANAGER_LOCAL_VOLUME / SDR_MANAGER_LOCAL_DATABASE
        if sdr_manager_local_database.is_file():
            checkpointed = staging / SDR_MANAGER_LOCAL_DATABASE
            _checkpointed_copy(sdr_manager_local_database, checkpointed)
            copies.append(FileCopy(checkpointed, sdr_manager_local_directory(paths) / SDR_MANAGER_LOCAL_DATABASE))

        authority = staging / CREDENTIALS_VOLUME / CERTIFICATE_AUTHORITY_FOLDER
        if all((authority / name).is_file() for name in CERTIFICATE_AUTHORITY_FILES):
            copies += [
                FileCopy(authority / name, paths.credentials_directory / CERTIFICATE_AUTHORITY_FOLDER / name)
                for name in CERTIFICATE_AUTHORITY_FILES
            ]

        live_config = self.options.docker_checkout / LIVE_CONFIG_FILE
        if live_config.is_file():
            copies.append(FileCopy(live_config, paths.live_config_file))

        data_files_directory = paths.data_files_directory
        self.report.data_files = changed_data_files(self.options.docker_checkout, self.run_git)
        copies += [
            FileCopy(
                self.options.docker_checkout / name,
                data_files_directory / Path(name).relative_to(DATA_FILES_FOLDER),
            )
            for name in self.report.data_files
        ]
        return copies

    def _recordings_source(self, checkout_env: Mapping[str, str]) -> Path:
        """`sdr_recordings`, or the host folder compose mounted at `/recordings` in its place."""
        host_folder = checkout_env.get(RECORDINGS_DIRECTORY_VARIABLE, "").strip()
        if not host_folder:
            return self.staging / RECORDINGS_VOLUME
        folder = Path(host_folder).expanduser()
        return folder if folder.is_absolute() else self.options.docker_checkout / folder

    def _refuse_conflicts(self, copies: Iterable[FileCopy]) -> None:
        conflicts = [
            copy.destination
            for copy in copies
            if copy.destination.exists() and not _same_file(copy.source, copy.destination)
        ]
        if conflicts:
            listed = "\n  ".join(str(path) for path in conflicts[:10])
            more = f"\n  …and {len(conflicts) - 10} more" if len(conflicts) > 10 else ""
            raise ImportRefused(
                f"these files already exist and differ from Docker's:\n  {listed}{more}\n"
                f"pass --force to replace them (each is kept as <name>{BACKUP_SUFFIX})"
            )

    def _apply(self, copies: Iterable[FileCopy]) -> None:
        for copy in copies:
            if copy.destination.exists():
                if _same_file(copy.source, copy.destination):
                    self.report.unchanged += 1
                    continue
                backup = _backup_path(copy.destination)
                os.replace(copy.destination, backup)
                self.report.backed_up.append(backup)
            _copy_into_place(copy)
            self.report.copied += 1

    def _carry_env(self, checkout_env: Mapping[str, str]) -> None:
        """Append the `.env` settings that mean the same natively; one already in `sentinel.env` is kept."""
        ensure_env_file(self.paths, self.owner)
        existing = read_env_file(self.paths.env_file)
        carried = carried_env_values(checkout_env)
        new = {key: value for key, value in carried.items() if key not in existing}
        self.report.env_keys = list(new)
        self.report.env_keys_kept = [key for key in carried if key in existing]
        if not new:
            return
        text = self.paths.env_file.read_text()
        separator = "" if not text or text.endswith("\n") else "\n"
        self.paths.env_file.write_text(f"{text}{separator}\n{env_block(new, self.now())}")

    def _secure_certificate_authority(self) -> None:
        """The CA's key is the most private file there is: its folder 0700 and its files 0600, like the rest."""
        authority = self.paths.credentials_directory / CERTIFICATE_AUTHORITY_FOLDER
        if not all((authority / name).is_file() for name in CERTIFICATE_AUTHORITY_FILES):
            return
        self.paths.credentials_directory.chmod(PRIVATE_DIRECTORY_MODE)
        authority.chmod(PRIVATE_DIRECTORY_MODE)
        for name in CERTIFICATE_AUTHORITY_FILES:
            (authority / name).chmod(PRIVATE_FILE_MODE)

    # -- output

    def _print_report(self, merge: MergeReport) -> None:
        report = self.report
        print(f"Imported Docker's data into {self.paths.data_directory}.")
        print(
            f"  {CORE_DATABASE}: {len(merge.replaced_tables)} section tables merged in, "
            f"{merge.recordings_moved} recordings pointed at {self.paths.recordings_directory}, "
            f"{merge.host_names_rewritten} host.docker.internal addresses changed to 127.0.0.1"
        )
        print(f"  files: {report.copied} copied, {report.unchanged} already there")
        if report.missing_volumes:
            print(f"  volumes not found (nothing to bring): {', '.join(report.missing_volumes)}")
        for backup in report.backed_up:
            print(f"  kept the old {backup.name.removesuffix(BACKUP_SUFFIX)} as {backup}")
        if report.env_keys:
            print(f"  added to {self.paths.env_file}: {', '.join(report.env_keys)}")
        if report.env_keys_kept:
            print(f"  already in {self.paths.env_file}, left as they are: {', '.join(report.env_keys_kept)}")
        if report.data_files:
            print(
                f"  edited data files copied to {self.paths.data_files_directory}; "
                f"`git checkout -- {DATA_FILES_FOLDER}` in {self.options.docker_checkout} "
                "puts the checkout back, so `sentinel update` can pull"
            )
        print(
            "Next: `sentinel start` (or `sentinel install` if it isn't installed yet). "
            "The Docker volumes are untouched; remove them only once you are happy (`docker compose down -v`)."
        )
