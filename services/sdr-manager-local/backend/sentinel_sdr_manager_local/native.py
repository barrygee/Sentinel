"""Running `sdr-manager-local` as a native process on Linux or macOS: where its files live and its environment.

Natively (ADR 0009) Sentinel is one main process plus this one and the
decoders, all on the same machine and all run as the same user. This module
sets, before any `backend` module reads them, the variables it runs with:

  - core at the main process's loopback service listener, `http://127.0.0.1:8081`
    (plain HTTP: it never leaves the machine);
  - this process registered as `https://127.0.0.1:<port>`, which the main
    process dials (and verifies with the deployment CA) to proxy browsers here;
  - the main process as its one trusted proxy: it reaches this process from
    127.0.0.1 and overwrites X-Forwarded-For with the browser's address;
  - its HTTP token, the CA and its TLS certificate and key from
    `<data>/credentials/sdr-manager-local/`, written by
    `backend.scripts.native_credentials`;
  - its database in `<data>/sdr-manager-local/`, the only folder it writes.

`<data>` and `sentinel.env` are the main app's (`sentinel_app.native_paths`):
`/var/lib/sentinel` and `/etc/sentinel/sentinel.env` on Linux,
`~/Library/Application Support/Sentinel/` on macOS, moved by
`SENTINEL_DATA_DIRECTORY` / `SENTINEL_ENV_FILE`.
"""

from __future__ import annotations

import os
import sys
from collections.abc import Mapping, MutableMapping
from dataclasses import dataclass
from pathlib import Path

from dotenv import dotenv_values
from sentinel_app.native_paths import native_app_paths

SERVICE_ID = "sdr-manager-local"
CREDENTIALS_FOLDER = "credentials"
HTTP_CREDENTIALS_FILE = "http-credentials.json"
ACCEPTED_CALLERS_FILE = "accepted-callers.json"
CERTIFICATE_AUTHORITY_FILE = "certificate-authority.pem"
TLS_CERTIFICATE_FILE = "certificate.pem"
TLS_PRIVATE_KEY_FILE = "private-key.pem"
CREDENTIAL_FILES = (
    HTTP_CREDENTIALS_FILE,
    ACCEPTED_CALLERS_FILE,
    CERTIFICATE_AUTHORITY_FILE,
    TLS_CERTIFICATE_FILE,
    TLS_PRIVATE_KEY_FILE,
)
CORE_SERVICE_URL = "http://127.0.0.1:8081"
"""The main process's service listener: loopback only, where `/internal/*` and settings are served."""
LOOPBACK_ADDRESS = "127.0.0.1"
DEFAULT_HTTP_PORT = 8000
GUARD_PROFILE = "sdr_manager_local"
CHECKOUT_MARKER = Path("backend") / "pyproject.toml"
LIBRTLSDR_VARIABLE = "SDR_MANAGER_LOCAL_LIBRTLSDR_PATH"
CHECKOUT_LIBRTLSDR_NAMES = ("librtlsdr.so.0", "librtlsdr.0.dylib")
"""What `scripts/install/decoders/build-librtlsdr.sh` installs in `<checkout>/.native/lib`, on Linux and macOS."""
CREDENTIALS_FIX = (
    "Write them: uv run --project backend python -m backend.scripts.native_credentials "
    "<Sentinel's data folder>/credentials (Sentinel writes them when it starts)"
)
"""How to write missing credential files, quoted when one is missing."""


@dataclass(frozen=True)
class NativePaths:
    """Every file and folder a native `sdr-manager-local` uses."""

    checkout: Path
    sentinel_data_directory: Path
    env_file: Path

    @property
    def data_directory(self) -> Path:
        """Its own folder in Sentinel's data folder: the database, and the only place it writes."""
        return self.sentinel_data_directory / SERVICE_ID

    @property
    def database(self) -> Path:
        return self.data_directory / f"{SERVICE_ID}.db"

    @property
    def credentials_directory(self) -> Path:
        return self.sentinel_data_directory / CREDENTIALS_FOLDER / SERVICE_ID


def find_checkout(module_file: Path = Path(__file__)) -> Path:
    """The Sentinel checkout this package is installed from.

    The package is installed editable from `services/sdr-manager-local/backend/`,
    so the checkout is four folders above the package's; it is recognised by
    `backend/pyproject.toml`. A copy installed anywhere else falls back to the
    current folder.
    """
    candidate = module_file.resolve().parent.parents[3]
    return candidate if (candidate / CHECKOUT_MARKER).is_file() else Path.cwd()


def native_paths(
    home: Path | None = None,
    checkout: Path | None = None,
    environment: Mapping[str, str] = os.environ,
    platform_name: str = sys.platform,
) -> NativePaths:
    """This machine's paths (under `home`, the user's home folder unless a test passes one).

    Raises:
        sentinel_app.native_paths.UnsupportedPlatformError: not Linux or macOS.
    """
    home = home or Path.home()
    app_paths = native_app_paths(environment, platform_name, home)
    return NativePaths(
        checkout=checkout or find_checkout(),
        sentinel_data_directory=app_paths.data_directory,
        env_file=app_paths.env_file,
    )


def read_env_file(paths: NativePaths) -> dict[str, str]:
    """`sentinel.env` as a dict (empty when there is none); blank-valued keys read as `""`."""
    if not paths.env_file.is_file():
        return {}
    return {key: value or "" for key, value in dotenv_values(paths.env_file).items()}


def http_port(env_values: Mapping[str, str]) -> int:
    """`SDR_MANAGER_LOCAL_HTTP_PORT` from the environment or `sentinel.env`, else 8000."""
    raw_port = os.environ.get("SDR_MANAGER_LOCAL_HTTP_PORT") or env_values.get("SDR_MANAGER_LOCAL_HTTP_PORT") or ""
    return int(raw_port) if raw_port.strip().isdigit() else DEFAULT_HTTP_PORT


def fixed_environment(paths: NativePaths, port: int) -> dict[str, str]:
    """The values a native `sdr-manager-local` always runs with, whatever `sentinel.env` says.

    They pin where it reaches core, its credentials and its guard settings, so
    a stale value in `sentinel.env` can't break it.
    """
    credentials = paths.credentials_directory
    return {
        "PYTHONUNBUFFERED": "1",
        "DB_PATH": str(paths.database),
        "SENTINEL_CORE_URL": CORE_SERVICE_URL,
        # The address it registers: the main process dials it to proxy
        # `/api/sdr-manager/local/`, over HTTPS verified with the deployment CA.
        "SERVICE_INTERNAL_URL": f"https://{LOOPBACK_ADDRESS}:{port}",
        "SDR_MANAGER_LOCAL_TLS_CERTIFICATE_FILE": str(credentials / TLS_CERTIFICATE_FILE),
        "SDR_MANAGER_LOCAL_TLS_PRIVATE_KEY_FILE": str(credentials / TLS_PRIVATE_KEY_FILE),
        "SERVICE_HTTP_CREDENTIALS_FILE": str(credentials / HTTP_CREDENTIALS_FILE),
        "ACCEPTED_CALLERS_FILE": str(credentials / ACCEPTED_CALLERS_FILE),
        "INTERNAL_CERTIFICATE_AUTHORITY_FILE": str(credentials / CERTIFICATE_AUTHORITY_FILE),
        # The request guard (ADR 0008): this service's route rules, bans in
        # memory, no Docker networks (loopback already counts as internal).
        # The main process is the one proxy: it connects from loopback and
        # overwrites X-Forwarded-For, so the last hop is the browser's address.
        # Other Sentinels call it directly, and are judged by their own address.
        "GUARD_PROFILE": GUARD_PROFILE,
        "GUARD_TRUSTED_PROXIES": f"{LOOPBACK_ADDRESS}/32",
        "GUARD_TRUSTED_PROXY_DEPTH": "1",
        "GUARD_INTERNAL_NETWORKS": "",
        "GUARD_CONTAINER_NETWORKS": "",
        "GUARD_OPERATOR_IPS": "127.0.0.1/32,::1/128",
    }


def checkout_librtlsdr(checkout: Path) -> Path | None:
    """The librtlsdr `install.sh` built into the checkout, if it did.

    The same build `rtl_tcp` and `rtl_eeprom` link (their rpath), so the
    library SDR Manager enumerates dongles with matches the tools it runs.
    Neither the dynamic loader nor `ctypes.util.find_library` looks in
    `.native/lib` by itself.
    """
    library_directory = checkout / ".native" / "lib"
    return next(
        (library_directory / name for name in CHECKOUT_LIBRTLSDR_NAMES if (library_directory / name).is_file()),
        None,
    )


def default_environment(paths: NativePaths) -> dict[str, str]:
    """Values a native `sdr-manager-local` runs with unless `sentinel.env` sets its own."""
    library = checkout_librtlsdr(paths.checkout)
    return {LIBRTLSDR_VARIABLE: str(library)} if library else {}


def native_environment(paths: NativePaths, env_values: Mapping[str, str]) -> dict[str, str]:
    """The defaults, then `sentinel.env`'s values, then the fixed values on top, as compose's `environment:` beats
    `env_file:`."""
    return {**default_environment(paths), **env_values, **fixed_environment(paths, http_port(env_values))}


def apply_native_environment(paths: NativePaths, target: MutableMapping[str, str] = os.environ) -> None:
    """Set the native environment in `target`, keeping anything already set there.

    A variable exported in the shell (or the systemd unit / LaunchAgent) wins,
    so one setting can be overridden for a single run. Creates its data
    folder and moves into it, so `backend.config` never reads a leftover
    Docker `.env` from the checkout, and puts the checkout on `sys.path`: the
    `backend` package is the checkout's own folder, not an installed one.
    """
    for key, value in native_environment(paths, read_env_file(paths)).items():
        target.setdefault(key, value)
    paths.data_directory.mkdir(parents=True, exist_ok=True)
    os.chdir(paths.data_directory)
    if str(paths.checkout) not in sys.path:
        sys.path.insert(0, str(paths.checkout))


def missing_credential_files(paths: NativePaths) -> list[str]:
    """The credential files `native_credentials` hasn't written yet."""
    return [name for name in CREDENTIAL_FILES if not (paths.credentials_directory / name).is_file()]


def run_in_foreground(home: Path) -> int:
    """Run SDR Manager in the foreground with the native environment, until stopped (`sentinel run sdr-manager-local`)."""
    paths = native_paths(home)
    # Before anything imports `backend.config`, whose settings are read once at import.
    apply_native_environment(paths)
    if missing := missing_credential_files(paths):
        # Without its certificate it can't serve at all (run_server says so and
        # exits); without the rest it serves, but Sentinel can't sign it in.
        consequence = (
            "so SDR Manager can't serve HTTPS"
            if {TLS_CERTIFICATE_FILE, TLS_PRIVATE_KEY_FILE} & set(missing)
            else "so Sentinel can't see this machine's SDRs (other machines still can)"
        )
        print(
            f"sdr-manager-local: {', '.join(missing)} missing from {paths.credentials_directory}, "
            f"{consequence}. {CREDENTIALS_FIX}.",
            file=sys.stderr,
        )
    from sentinel_sdr_manager_local.run_server import main as run_server

    run_server()
    return 0
