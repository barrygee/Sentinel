"""`sentinel dev`: the native main app for development, restarted when its Python code changes.

    sentinel dev [--host 127.0.0.1] [--port 8080] [--data-directory PATH]
                 [--with-local-sdrs [--sdr-manager-port 8000]]

Unlike `sentinel run app` it:

- serves ONE listener, `127.0.0.1:8080` over HTTP, in the DEV role
  (`backend/core/front_door.py`): the browser and local services share it, so
  every path is served, `/internal/*` included. There is no HTTPS listener and
  no 8081 service listener;
- reloads: uvicorn's file watcher over the checkout's `backend/` and
  `services/` restarts the worker when a `.py` file changes. The reloader is
  `backend.platform.dev_reload`'s, which also exits when the worker dies,
  rather than holding the port open with nothing behind it;
- keeps its data in a dev data folder, `<checkout>/.dev-data/` (git-ignored)
  unless `--data-directory` or `SENTINEL_DATA_DIRECTORY` says otherwise, with
  its own `sentinel.env` inside, so it never touches an installed Sentinel's
  data or settings;
- with `--with-local-sdrs`, also runs SDR Manager for this machine's dongles
  as a child process (as `sentinel run sdr-manager-local` does, with the
  environment `sentinel dev` was started with, not the app's), pointed at the
  dev listener instead of :8081, and stops it on exit. It is not reloaded.

Like `cli.py`, this module imports neither `backend` nor uvicorn at the top:
the launcher must set the environment first.
"""

from __future__ import annotations

import logging
import os
import subprocess
import sys
from collections.abc import Mapping, MutableMapping
from pathlib import Path

from sentinel_app.launcher import find_checkout, prepare_process
from sentinel_app.native_paths import DATA_DIRECTORY_VARIABLE, native_app_paths

logger = logging.getLogger("sentinel.dev")

DEV_HOST = "127.0.0.1"
DEV_PORT = 8080
DEFAULT_SDR_MANAGER_PORT = 8000
DEV_DATA_FOLDER_NAME = ".dev-data"
DEV_ASGI_APP = "sentinel_app.dev_asgi:app"

# The checkout's folders holding the Python the app runs: core and the
# platform in `backend/`; the composer, sections, hub, docs and SDR Manager
# packages under `services/`.
# uvicorn restarts on `*.py` changes only, so the frontend folders under
# `services/` cost a directory walk, never a restart.
RELOAD_FOLDERS = ("backend", "services")

# Read by `sentinel_sdr_manager_local.native`, where an exported value beats its fixed one.
SDR_MANAGER_CORE_URL_VARIABLE = "SENTINEL_CORE_URL"
SDR_MANAGER_PORT_VARIABLE = "SDR_MANAGER_LOCAL_HTTP_PORT"
# How long SDR Manager has to stop cleanly on SIGTERM before it is killed.
SDR_MANAGER_STOP_SECONDS = 10.0


def dev_data_directory(checkout: Path, requested: Path | None, environment: Mapping[str, str] = os.environ) -> Path:
    """The dev data folder: `--data-directory`, else an exported `SENTINEL_DATA_DIRECTORY`,
    else `<checkout>/.dev-data`.

    Never the OS default: a dev run must not share an installed Sentinel's
    database, credentials or settings.
    """
    if requested is not None:
        return requested.expanduser().resolve()
    exported = environment.get(DATA_DIRECTORY_VARIABLE, "").strip()
    if exported:
        return Path(exported).expanduser().resolve()
    return checkout / DEV_DATA_FOLDER_NAME


def reload_directories(checkout: Path) -> list[str]:
    """The folders the reloader watches. Given explicitly because uvicorn's default, the working
    directory, is the data folder once the launcher has moved into it."""
    return [str(checkout / folder) for folder in RELOAD_FOLDERS if (checkout / folder).is_dir()]


def sdr_manager_environment(
    launch_environment: Mapping[str, str], data_directory: Path, dev_port: int, sdr_manager_port: int
) -> dict[str, str]:
    """The environment for the SDR Manager child: the one `sentinel dev` was started with, NOT the
    app's prepared one, plus the dev data folder, core at the dev listener (there is no :8081
    service listener in dev) and its port.

    The app's values (`DB_PATH`, an empty `SERVICE_INTERNAL_URL`, its guard
    profile...) would otherwise reach SDR Manager as exported variables,
    which beat its own native values.
    """
    return {
        **launch_environment,
        DATA_DIRECTORY_VARIABLE: str(data_directory),
        SDR_MANAGER_CORE_URL_VARIABLE: f"http://{DEV_HOST}:{dev_port}",
        SDR_MANAGER_PORT_VARIABLE: str(sdr_manager_port),
    }


def start_sdr_manager(environment: Mapping[str, str], checkout: Path) -> subprocess.Popen[bytes]:
    """Start `sentinel run sdr-manager-local` as a child process, sharing this terminal's output."""
    return subprocess.Popen(
        [sys.executable, "-m", "sentinel_app.cli", "run", "sdr-manager-local"],
        env=dict(environment),
        cwd=checkout,
    )


def stop_sdr_manager(process: subprocess.Popen[bytes]) -> None:
    """Stop the SDR Manager child: SIGTERM, then SIGKILL if it has not stopped in time."""
    if process.poll() is not None:
        return
    process.terminate()
    try:
        process.wait(timeout=SDR_MANAGER_STOP_SECONDS)
    except subprocess.TimeoutExpired:
        logger.warning("SDR Manager did not stop within %.0f s; killing it", SDR_MANAGER_STOP_SECONDS)
        process.kill()
        process.wait()


def prepare_dev_process(
    data_directory: Path,
    port: int,
    checkout: Path,
    target: MutableMapping[str, str] = os.environ,
) -> None:
    """Point the native layout at the dev data folder, then prepare the process as `sentinel run app` does.

    The data folder is exported, not only used here, so the reloader's
    workers and the SDR Manager child (which inherit the environment) find
    the same one.
    """
    target[DATA_DIRECTORY_VARIABLE] = str(data_directory)
    prepare_process(native_app_paths(target), port, target, checkout)


def serve_with_reload(host: str, port: int, checkout: Path) -> int:
    """Serve the DEV-role app with uvicorn's reloader until Ctrl+C; returns the exit code.

    uvicorn exits the process itself when the worker dies (`dev_reload`'s
    exit code 3); a normal stop returns 0.
    """
    import uvicorn
    from backend.platform.dev_reload import use_worker_watching_reload

    use_worker_watching_reload()
    uvicorn.run(
        DEV_ASGI_APP,
        host=host,
        port=port,
        reload=True,
        reload_dirs=reload_directories(checkout),
        # Nothing sits in front of the dev listener, so no header is trusted.
        proxy_headers=False,
        # `sentinel_app.asgi` sets up logging when the worker imports it.
        log_config=None,
    )
    return 0


def run_dev(host: str, port: int, data_directory: Path | None, with_local_sdrs: bool, sdr_manager_port: int) -> int:
    """Run the dev server (and SDR Manager with `with_local_sdrs`) in the foreground; returns the exit code.

    The native credentials are made first, as `run app` makes them: SDR
    Manager's certificate and token, and the accepted callers the app checks
    them against, are among them.
    """
    checkout = find_checkout()
    resolved_data_directory = dev_data_directory(checkout, data_directory)
    launch_environment = dict(os.environ)
    prepare_dev_process(resolved_data_directory, port, checkout)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    logger.info("Dev data folder: %s", resolved_data_directory)

    from sentinel_app.https_certificate import ensure_app_certificate

    ensure_app_certificate(native_app_paths().credentials_directory)

    sdr_manager = (
        start_sdr_manager(
            sdr_manager_environment(launch_environment, resolved_data_directory, port, sdr_manager_port), checkout
        )
        if with_local_sdrs
        else None
    )
    try:
        return serve_with_reload(host, port, checkout)
    finally:
        if sdr_manager is not None:
            stop_sdr_manager(sdr_manager)
