"""The LaunchAgents of a native Sentinel on macOS (ADR 0009).

One LaunchAgent per process, run as the installing user in their `gui/<uid>`
domain: `uk.sentinel.app`, `uk.sentinel.sdr-manager-local` and
`uk.sentinel.decoder.<kind>` for each enabled decoder. launchd has no target,
so `sentinel start` / `stop` load or unload each one.

This is the general form of `sentinel_sdr_manager_local.launch_agent`, which
it replaces: SDR Manager keeps that label, so installing this one takes the
older agent's place.

launchd neither rotates logs nor restarts on a clean exit; each process writes
`~/Library/Logs/Sentinel/<name>.log`.
"""

from __future__ import annotations

import plistlib
from collections.abc import Iterable
from pathlib import Path

from sentinel_app.service_units.layout import (
    APP_PROCESS,
    DECODER_KINDS,
    DECODER_PROCESS,
    SDR_MANAGER_LOCAL_PROCESS,
    ServiceLayout,
    run_arguments,
)

LABEL_PREFIX = "uk.sentinel"
LAUNCH_AGENTS_FOLDER = Path("Library") / "LaunchAgents"

RESTART_THROTTLE_S = 10
"""launchd waits this long before restarting a process, so a crash at start can't spin the CPU."""

MACOS_SEARCH_PATH = ("/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin")
"""launchd starts processes with a bare PATH: Homebrew's folders (Apple Silicon, then Intel) and the system's."""


def process_name(process: str, decoder_kind: str | None = None) -> str:
    """The short name of a process, for its label and log file: `app`, `sdr-manager-local`, `decoder.aprs`.

    Raises:
        ValueError: an unknown process or decoder kind.
    """
    arguments = run_arguments(process, decoder_kind)
    return ".".join(arguments[1:])


def launch_agent_label(process: str, decoder_kind: str | None = None) -> str:
    """The LaunchAgent's label, e.g. `uk.sentinel.decoder.aprs`."""
    return f"{LABEL_PREFIX}.{process_name(process, decoder_kind)}"


def launch_agent_plist(layout: ServiceLayout, process: str, decoder_kind: str | None = None) -> bytes:
    """One process's LaunchAgent property list (keys sorted, so the bytes are stable).

    Raises:
        ValueError: an unknown process or decoder kind, or `layout` has no log
            folder (Linux paths, where journald keeps the logs).
    """
    if layout.paths.log_directory is None:
        raise ValueError("LaunchAgents need a log folder; these are Linux paths")
    log_file = layout.paths.log_directory / f"{process_name(process, decoder_kind)}.log"
    agent = {
        "Label": launch_agent_label(process, decoder_kind),
        "ProgramArguments": [str(layout.sentinel_executable), *run_arguments(process, decoder_kind)],
        "WorkingDirectory": str(layout.paths.data_directory),
        "RunAtLoad": True,
        # Restart after a crash, not after a clean stop (`sentinel stop`, or a
        # shutdown signal).
        "KeepAlive": {"SuccessfulExit": False},
        "ThrottleInterval": RESTART_THROTTLE_S,
        "StandardOutPath": str(log_file),
        "StandardErrorPath": str(log_file),
        "EnvironmentVariables": {
            # Passed explicitly so a moved data folder is still found.
            "SENTINEL_DATA_DIRECTORY": str(layout.paths.data_directory),
            "SENTINEL_ENV_FILE": str(layout.paths.env_file),
            # The checkout's own decoder builds first, then Homebrew (rtl_tcp).
            "PATH": ":".join([str(layout.native_binaries), *MACOS_SEARCH_PATH]),
        },
    }
    return plistlib.dumps(agent)


def launch_agents(layout: ServiceLayout, decoder_kinds: Iterable[str] = DECODER_KINDS) -> dict[str, bytes]:
    """Every LaunchAgent, keyed by its file name in `~/Library/LaunchAgents/`: app, SDR Manager, then each decoder.

    Raises:
        ValueError: as `launch_agent_plist`.
    """
    processes: list[tuple[str, str | None]] = [
        (APP_PROCESS, None),
        (SDR_MANAGER_LOCAL_PROCESS, None),
        *((DECODER_PROCESS, kind) for kind in decoder_kinds),
    ]
    return {
        f"{launch_agent_label(process, kind)}.plist": launch_agent_plist(layout, process, kind)
        for process, kind in processes
    }


def launch_agents_directory(home: Path) -> Path:
    """Where `launch_agents` files go for the user whose home folder is `home`."""
    return home / LAUNCH_AGENTS_FOLDER
