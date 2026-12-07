"""The one interface `sentinel` drives either service manager through, and choosing it for this OS."""

from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from sentinel_app.native_paths import UnsupportedPlatformError
from sentinel_app.service_units.layout import ServiceLayout


@dataclass(frozen=True)
class ProcessStatus:
    """One installed process as the service manager sees it."""

    name: str
    """The unit or LaunchAgent label, as the operator would type it to the tool."""
    running: bool
    detail: str
    """The manager's own word for its state (`active`, `failed`, `running`, `not loaded`…), plus a pid if known."""


class ServiceControlError(RuntimeError):
    """The service manager refused a step; the message says which, with its output."""


class ServiceControl(Protocol):
    """What `sentinel install`, `uninstall`, `start`, `stop`, `restart`, `status`, `logs` and `decoders` need from
    the OS."""

    def is_installed(self) -> bool:
        """Whether the app's unit or LaunchAgent is in place."""
        ...

    def install(self, layout: ServiceLayout, start: bool) -> list[Path]:
        """Write the service files, register them to start at boot or login, and start them when `start` is set;
        returns the files written."""
        ...

    def uninstall(self) -> list[Path]:
        """Stop every process, unregister it and delete its files; returns the files removed."""
        ...

    def start(self) -> None: ...

    def stop(self) -> None: ...

    def restart(self) -> None: ...

    def statuses(self) -> list[ProcessStatus]:
        """Every installed process: the app, SDR Manager and each enabled decoder."""
        ...

    def logs_command(self, process: str | None, decoder_kind: str | None, follow: bool, lines: int) -> list[str]:
        """The command that shows the last `lines` lines of `process`'s log (every process's when None),
        and keeps printing new ones when `follow` is set."""
        ...

    def enabled_decoder_kinds(self) -> list[str]:
        """The decoders that start with the rest, sorted."""
        ...

    def enable_decoder(self, layout: ServiceLayout, decoder_kind: str, start: bool) -> list[Path]:
        """Make one decoder start with the rest, and start it now when `start` is set; returns the files written."""
        ...

    def disable_decoder(self, decoder_kind: str) -> list[Path]:
        """Stop one decoder and keep it from starting again; returns the files removed."""
        ...


def service_control_for(platform_name: str = sys.platform, home: Path | None = None) -> ServiceControl:
    """systemd on Linux, launchd (for the user whose home is `home`) on macOS.

    Raises:
        UnsupportedPlatformError: neither.
    """
    if platform_name.startswith("linux"):
        from sentinel_app.service_control.systemd_control import SystemdControl

        return SystemdControl()
    if platform_name == "darwin":
        from sentinel_app.service_control.launchd_control import LaunchdControl

        return LaunchdControl(home or Path.home())
    raise UnsupportedPlatformError(f"native Sentinel runs on Linux and macOS, not {platform_name!r}")
