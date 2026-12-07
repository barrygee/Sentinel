"""Driving a native Sentinel's systemd units on Linux (`service_units.systemd` writes them).

Everything goes through `sentinel.target`: each service is `WantedBy=` and
`PartOf=` it, so starting the target starts every *enabled* service, and
stopping or restarting it does the same to all of them. Which services are
enabled is read back from the target's `.wants/` folder, where `systemctl
enable` puts its links, so a decoder enabled later (`sentinel decoders
enable`) is started, stopped, shown and uninstalled with the rest.

Every step needs root, as `systemctl` does for system units.
"""

from __future__ import annotations

from pathlib import Path

from sentinel_app.service_control.commands import CommandResult, CommandRunner, run_command
from sentinel_app.service_control.control import ProcessStatus, ServiceControlError
from sentinel_app.service_units.layout import APP_PROCESS, DECODER_PROCESS, SDR_MANAGER_LOCAL_PROCESS, ServiceLayout
from sentinel_app.service_units.systemd import (
    ADSB_ANY_ADDRESS_DROP_IN,
    APP_UNIT,
    DECODER_TEMPLATE_UNIT,
    SDR_MANAGER_LOCAL_UNIT,
    SYSTEMD_UNIT_DIRECTORY,
    TARGET_UNIT,
    decoder_instance_unit,
    systemd_units,
)
from sentinel_app.service_units.unit_files import write_unit_files

INSTALLED_UNITS = (TARGET_UNIT, APP_UNIT, SDR_MANAGER_LOCAL_UNIT)
"""Enabled by `install`: the target (so it starts at boot), the app and SDR Manager. Decoders are opt-in."""

UNIT_FILE_NAMES = (TARGET_UNIT, APP_UNIT, SDR_MANAGER_LOCAL_UNIT, DECODER_TEMPLATE_UNIT, ADSB_ANY_ADDRESS_DROP_IN)
"""Every file `install` writes, relative to the unit folder (`systemd_units`' keys)."""

ALL_SENTINEL_UNITS = "sentinel-*"
"""journalctl's pattern for every process's log."""

DECODER_UNIT_PREFIX = DECODER_TEMPLATE_UNIT.removesuffix(".service")
"""`sentinel-decoder@`: what each decoder's instance name starts with (`decoder_instance_unit`)."""


class SystemdControl:
    """`ServiceControl` for systemd's system units in `unit_directory`."""

    def __init__(self, unit_directory: Path = SYSTEMD_UNIT_DIRECTORY, runner: CommandRunner = run_command) -> None:
        self.unit_directory = unit_directory
        self.runner = runner

    @property
    def wants_directory(self) -> Path:
        """Where `systemctl enable` links each service the target pulls in."""
        return self.unit_directory / f"{TARGET_UNIT}.wants"

    def _systemctl(self, *arguments: str) -> CommandResult:
        """Run `systemctl` and fail with its own message when it refuses."""
        result = self.runner(["systemctl", *arguments])
        if not result.succeeded:
            message = (result.error_output or result.output).strip() or f"exit code {result.exit_code}"
            raise ServiceControlError(f"`systemctl {' '.join(arguments)}` failed: {message}")
        return result

    def enabled_services(self) -> list[str]:
        """The services the target starts, sorted: the app, SDR Manager and every enabled decoder."""
        if not self.wants_directory.is_dir():
            return []
        return sorted(entry.name for entry in self.wants_directory.iterdir() if entry.name.endswith(".service"))

    def is_installed(self) -> bool:
        return (self.unit_directory / APP_UNIT).is_file()

    def install(self, layout: ServiceLayout, start: bool) -> list[Path]:
        written = write_unit_files(self.unit_directory, systemd_units(layout))
        self._systemctl("daemon-reload")
        self._systemctl("enable", *INSTALLED_UNITS)
        if start:
            # `restart`, not `start`: a reinstall (an update) must pick up the new code.
            self._systemctl("restart", TARGET_UNIT)
        return written

    def uninstall(self) -> list[Path]:
        if self.is_installed():
            self._systemctl("disable", "--now", TARGET_UNIT, *self.enabled_services())
        removed: list[Path] = []
        for relative_name in UNIT_FILE_NAMES:
            unit_file = self.unit_directory / relative_name
            if unit_file.is_file():
                unit_file.unlink()
                removed.append(unit_file)
        drop_in_folder = (self.unit_directory / ADSB_ANY_ADDRESS_DROP_IN).parent
        if drop_in_folder.is_dir() and not any(drop_in_folder.iterdir()):
            drop_in_folder.rmdir()
        self._systemctl("daemon-reload")
        return removed

    def start(self) -> None:
        self._systemctl("start", TARGET_UNIT)

    def stop(self) -> None:
        # The services by name too: stopping only the target returns while
        # they are still shutting down, so `status` straight after shows them
        # "deactivating".
        self._systemctl("stop", TARGET_UNIT, *self.enabled_services())

    def restart(self) -> None:
        self._systemctl("restart", TARGET_UNIT)

    def statuses(self) -> list[ProcessStatus]:
        statuses = []
        for unit in self.enabled_services():
            # `is-active` exits non-zero for anything but active, with the state on stdout.
            state = self.runner(["systemctl", "is-active", unit]).output.strip() or "unknown"
            statuses.append(ProcessStatus(unit, state == "active", state))
        return statuses

    def enabled_decoder_kinds(self) -> list[str]:
        """Each `sentinel-decoder@<kind>.service` the target pulls in, by kind."""
        return [
            unit.removeprefix(DECODER_UNIT_PREFIX).removesuffix(".service")
            for unit in self.enabled_services()
            if unit.startswith(DECODER_UNIT_PREFIX)
        ]

    def enable_decoder(self, layout: ServiceLayout, decoder_kind: str, start: bool) -> list[Path]:
        """`systemctl enable` the template's instance: `install` already wrote the template, so nothing is written."""
        unit = decoder_instance_unit(decoder_kind)
        now = ["--now"] if start else []
        self._systemctl("enable", *now, unit)
        return []

    def disable_decoder(self, decoder_kind: str) -> list[Path]:
        """`systemctl disable --now` the instance; the template stays for the other decoders."""
        self._systemctl("disable", "--now", decoder_instance_unit(decoder_kind))
        return []

    def logs_command(self, process: str | None, decoder_kind: str | None, follow: bool, lines: int) -> list[str]:
        command = ["journalctl", "--unit", unit_for_process(process, decoder_kind), "--lines", str(lines)]
        return [*command, "--follow"] if follow else command


def unit_for_process(process: str | None, decoder_kind: str | None) -> str:
    """journalctl's `--unit` value for a process: its unit, or every Sentinel unit when None.

    Raises:
        ValueError: an unknown process or decoder kind.
    """
    if process is None:
        return ALL_SENTINEL_UNITS
    if process == APP_PROCESS:
        return APP_UNIT
    if process == SDR_MANAGER_LOCAL_PROCESS:
        return SDR_MANAGER_LOCAL_UNIT
    if process == DECODER_PROCESS and decoder_kind is not None:
        return decoder_instance_unit(decoder_kind)
    raise ValueError(f"unknown process {process!r}")
