"""Preparing the process environment for the native main app, before `backend` is imported.

Under Docker, compose gives the `app` container its variables. Natively the
launcher does the same job, in this order:

1. read `sentinel.env` (the operator's settings, `native_paths`);
2. lay the fixed values for one process on top (`fixed_environment`): the data
   folder's paths, no NATS, no gateway, no Redis, the combined guard profile;
3. keep anything already exported in the real environment (the systemd unit,
   launchd plist or shell), so one value can be overridden for a single run;
4. create the data folders and change into the data folder. `backend.config`
   reads `.env` from the working directory, so a leftover Docker `.env` in the
   checkout is never picked up;
5. put the checkout on `sys.path`: `backend` is the checkout's own folder, not
   an installed package (in the image it is importable because `/app` is the
   working directory).

Only then may `backend` be imported: its settings object is built at import.
"""

from __future__ import annotations

import os
import sys
from collections.abc import Mapping, MutableMapping
from pathlib import Path

from dotenv import dotenv_values

from sentinel_app.native_paths import NativeAppPaths

# The browser ports listen on every address, so the LAN reaches the page (as
# Caddy's published :8080 and :8444 do under Docker). The service listener is
# for processes on this machine only, so it is loopback whatever the host.
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = 8080
DEFAULT_HTTPS_PORT = 8444
SERVICE_HOST = "127.0.0.1"
DEFAULT_SERVICE_PORT = 8081
GUARD_PROFILE = "sentinel"

# Where the native ADS-B decoder serves `/data/aircraft.json` (`sentinel_app.decoders`): loopback only, as
# only Air reads it, and 8090, the port Docker publishes it on, because the app holds 8080.
ADSB_DECODER_HOST = "127.0.0.1"
ADSB_DECODER_PORT = 8090

# The files `backend.scripts.native_credentials` writes under `<data>/credentials/` that the main app reads.
# Spelled out here rather than imported: that module imports `backend`, which must wait for the environment.
APP_CREDENTIALS_FOLDER = "app"
SDR_MANAGER_REMOTE_CREDENTIALS_FOLDER = "sdr-manager-remote"
HTTP_CREDENTIALS_FILE = "http-credentials.json"
ACCEPTED_CALLERS_FILE = "accepted-callers.json"
CERTIFICATE_AUTHORITY_FILE = "certificate-authority.pem"


def find_checkout(module_file: Path = Path(__file__)) -> Path:
    """The Sentinel checkout this package runs from.

    The package is installed editable from `services/app/backend/`, so the
    checkout is four folders above the package's. It holds the SPA build,
    the bundled tiles and the getting-started guides the app serves.
    """
    return module_file.resolve().parent.parents[3]


def read_env_file(env_file: Path) -> dict[str, str]:
    """`sentinel.env` as a dict, or empty when there is none; a blank value reads as `""`."""
    if not env_file.is_file():
        return {}
    return {key: value or "" for key, value in dotenv_values(env_file).items()}


def fixed_environment(paths: NativeAppPaths, checkout: Path, port: int) -> dict[str, str]:
    """The values every native main app runs with, whatever `sentinel.env` says.

    They are what make it one process: the Docker values they replace (NATS,
    Caddy's admin API, Redis, the compose subnets) point at things that do not
    exist outside Docker, and a stale copy in `sentinel.env` would break it.
    """
    core_url = f"http://127.0.0.1:{port}"
    app_credentials = paths.credentials_directory / APP_CREDENTIALS_FOLDER
    sdr_manager_remote_credentials = paths.credentials_directory / SDR_MANAGER_REMOTE_CREDENTIALS_FOLDER
    return {
        "PYTHONUNBUFFERED": "1",
        "DB_PATH": str(paths.database),
        "APP_CONFIG_PATH": str(paths.live_config_file),
        "OFFLINE_TILES_DIR": str(paths.tiles_directory),
        "RECORDINGS_DIRECTORY": str(paths.recordings_directory),
        # Edited data files go to the data folder, not the checkout: under
        # systemd the checkout is read-only, and `sentinel update` refuses a
        # checkout with changed files.
        "SENTINEL_DATA_FILES_DIR": str(paths.data_files_directory),
        "DOCS_SOURCE_DIRECTORY": str(checkout),
        # Every section and the hub are in this process: settings are read
        # locally, there is no monolith database to import from, and the hub
        # registers (and tells decoders to dial) the app's own address.
        "SENTINEL_CORE_URL": "",
        "SERVICE_INTERNAL_URL": "",
        "CORE_INTERNAL_URL": core_url,
        # The hub's raw PCM and voice-audio sockets for decoders (7355-7358,
        # 7370) carry no credential: natively every decoder dials them on
        # loopback (the hub's address above), so nothing else may reach them.
        # The code's default, 0.0.0.0, is for containers on a compose network.
        "DECODER_SOCKETS_BIND_HOST": "127.0.0.1",
        "LEGACY_DB_PATH": "",
        # The callers the hub and core accept (decoders, sdr-manager-local) by
        # token hash: without the file every decoder endpoint answers 503.
        # Core's own token, sdr-manager-remote's own one (so "This machine" is
        # never managed with core's), and the CA that sdr-manager-local's
        # HTTPS certificate is checked against.
        "ACCEPTED_CALLERS_FILE": str(app_credentials / ACCEPTED_CALLERS_FILE),
        "SERVICE_HTTP_CREDENTIALS_FILE": str(app_credentials / HTTP_CREDENTIALS_FILE),
        "SDR_MANAGER_REMOTE_HTTP_CREDENTIALS_FILE": str(sdr_manager_remote_credentials / HTTP_CREDENTIALS_FILE),
        "INTERNAL_CERTIFICATE_AUTHORITY_FILE": str(app_credentials / CERTIFICATE_AUTHORITY_FILE),
        # No event bus broker and no gateway: events stay in-process.
        "NATS_URL": "",
        "GATEWAY_ADMIN_URL": "",
        # The request guard (ADR 0008) with the combined app's route rules,
        # bans in memory, and no Docker networks: loopback is internal, and
        # nothing is a trusted proxy, as uvicorn runs without proxy headers.
        "GUARD_PROFILE": GUARD_PROFILE,
        "GUARD_REDIS_URL": "",
        "GUARD_REDIS_PASSWORD_FILE": "",
        "GUARD_TRUSTED_PROXIES": "",
        "GUARD_INTERNAL_NETWORKS": "",
        "GUARD_CONTAINER_NETWORKS": "",
        "GUARD_OPERATOR_IPS": "127.0.0.1/32,::1/128",
    }


def default_environment() -> dict[str, str]:
    """Native defaults that `sentinel.env` may change, unlike `fixed_environment`'s.

    The code's `ADSB_OFFGRID_URL` default is the Docker service name
    (`adsb-decoder:8080`); natively the decoder is on this machine. An operator
    with readsb on another box points Air there instead.
    """
    return {"ADSB_OFFGRID_URL": f"http://{ADSB_DECODER_HOST}:{ADSB_DECODER_PORT}/data/aircraft.json"}


def native_environment(
    paths: NativeAppPaths, env_values: Mapping[str, str], checkout: Path, port: int
) -> dict[str, str]:
    """The defaults, then `sentinel.env`'s values, then the fixed values on top, as compose's `environment:`
    beats `env_file:`."""
    return {**default_environment(), **env_values, **fixed_environment(paths, checkout, port)}


def prepare_process(
    paths: NativeAppPaths,
    port: int,
    target: MutableMapping[str, str] = os.environ,
    checkout: Path | None = None,
) -> None:
    """Set the native environment in `target`, create the data folders, move into the data folder
    and make the checkout's `backend` importable.

    A variable already in `target` wins. Must run before anything imports
    `backend`.
    """
    checkout = checkout or find_checkout()
    for key, value in native_environment(paths, read_env_file(paths.env_file), checkout, port).items():
        target.setdefault(key, value)
    for directory in paths.writable_directories():
        directory.mkdir(parents=True, exist_ok=True)
    os.chdir(paths.data_directory)
    if str(checkout) not in sys.path:
        sys.path.insert(0, str(checkout))
