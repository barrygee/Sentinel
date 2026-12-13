"""Driving the systemd units (`sentinel_app.service_control.systemd_control`) with a fake `systemctl`.

The unit folder is a real temporary folder, so what `install` writes and
`uninstall` removes is checked on disk; only the `systemctl` calls are faked.
"""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

import pytest

from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_control.commands import CommandResult
from sentinel_app.service_control.control import ProcessStatus, ServiceControlError
from sentinel_app.service_control.systemd_control import UNIT_FILE_NAMES, SystemdControl, unit_for_process
from sentinel_app.service_units.layout import ServiceLayout
from sentinel_app.service_units.systemd import systemd_units

LAYOUT = ServiceLayout(
    Path("/opt/sentinel"),
    NativeAppPaths(Path("/opt/sentinel/sentinel.env"), Path("/opt/sentinel/data"), None),
)


class FakeSystemctl:
    """Records each command; answers `is-active` from `states` and fails the commands in `failing`."""

    def __init__(self, states: dict[str, str] | None = None, failing: Sequence[str] = ()) -> None:
        self.calls: list[list[str]] = []
        self.states = states or {}
        self.failing = set(failing)

    def __call__(self, arguments: Sequence[str]) -> CommandResult:
        self.calls.append(list(arguments))
        verb = arguments[1]
        if verb in self.failing:
            return CommandResult(1, "", f"Failed to {verb}: Access denied\n")
        if verb == "is-active":
            state = self.states.get(arguments[2], "inactive")
            return CommandResult(0 if state == "active" else 3, f"{state}\n")
        return CommandResult(0)


def enable(unit_directory: Path, *units: str) -> None:
    """What `systemctl enable` leaves behind: a link per unit in the target's `.wants/` folder."""
    wants = unit_directory / "sentinel.target.wants"
    wants.mkdir(parents=True, exist_ok=True)
    for unit in units:
        (wants / unit).symlink_to(unit_directory / "sentinel-decoder@.service")


@pytest.fixture
def systemctl() -> FakeSystemctl:
    return FakeSystemctl()


@pytest.fixture
def control(tmp_path: Path, systemctl: FakeSystemctl) -> SystemdControl:
    return SystemdControl(tmp_path, runner=systemctl)


class TestInstall:
    def test_writes_every_unit_reloads_enables_and_restarts_the_target(
        self, control: SystemdControl, systemctl: FakeSystemctl, tmp_path: Path
    ) -> None:
        written = control.install(LAYOUT, start=True)

        assert sorted(written) == sorted(tmp_path / name for name in UNIT_FILE_NAMES)
        assert (tmp_path / "sentinel-app.service").read_text() == systemd_units(LAYOUT)["sentinel-app.service"]
        assert systemctl.calls == [
            ["systemctl", "daemon-reload"],
            ["systemctl", "enable", "sentinel.target", "sentinel-app.service", "sentinel-sdr-manager-local.service"],
            # restart, not start, so a reinstall after an update runs the new code.
            ["systemctl", "restart", "sentinel.target"],
        ]

    def test_without_start_nothing_is_started(self, control: SystemdControl, systemctl: FakeSystemctl) -> None:
        control.install(LAYOUT, start=False)

        assert [call[1] for call in systemctl.calls] == ["daemon-reload", "enable"]

    def test_every_written_file_is_in_the_list_uninstall_removes(self) -> None:
        assert set(systemd_units(LAYOUT)) == set(UNIT_FILE_NAMES)

    def test_a_refused_step_raises_with_systemctls_message(self, tmp_path: Path) -> None:
        control = SystemdControl(tmp_path, runner=FakeSystemctl(failing=["enable"]))

        with pytest.raises(ServiceControlError, match=r"`systemctl enable .*` failed: Failed to enable: Access denied"):
            control.install(LAYOUT, start=True)

    def test_a_refusal_with_no_output_names_the_exit_code(self, tmp_path: Path) -> None:
        control = SystemdControl(tmp_path, runner=lambda arguments: CommandResult(4))

        with pytest.raises(ServiceControlError, match="`systemctl daemon-reload` failed: exit code 4"):
            control.install(LAYOUT, start=False)


class TestIsInstalled:
    def test_is_installed_once_the_app_unit_exists(self, control: SystemdControl, tmp_path: Path) -> None:
        assert not control.is_installed()

        (tmp_path / "sentinel-app.service").write_text("[Unit]\n")

        assert control.is_installed()


class TestEnabledServices:
    def test_none_without_a_wants_folder(self, control: SystemdControl) -> None:
        assert control.enabled_services() == []

    def test_lists_the_enabled_services_sorted_and_skips_anything_else(
        self, control: SystemdControl, tmp_path: Path
    ) -> None:
        enable(tmp_path, "sentinel-sdr-manager-local.service", "sentinel-decoder@aprs.service", "sentinel-app.service")
        (tmp_path / "sentinel.target.wants" / "notes.txt").write_text("not a unit")

        assert control.enabled_services() == [
            "sentinel-app.service",
            "sentinel-decoder@aprs.service",
            "sentinel-sdr-manager-local.service",
        ]


class TestUninstall:
    def test_disables_the_target_and_every_enabled_service_then_removes_the_files(
        self, control: SystemdControl, systemctl: FakeSystemctl, tmp_path: Path
    ) -> None:
        control.install(LAYOUT, start=False)
        enable(tmp_path, "sentinel-app.service", "sentinel-decoder@stub.service")
        systemctl.calls.clear()

        removed = control.uninstall()

        assert sorted(removed) == sorted(tmp_path / name for name in UNIT_FILE_NAMES)
        assert not any((tmp_path / name).exists() for name in UNIT_FILE_NAMES)
        # The emptied drop-in folder goes too.
        assert not (tmp_path / "sentinel-decoder@adsb.service.d").exists()
        assert systemctl.calls == [
            [
                "systemctl",
                "disable",
                "--now",
                "sentinel.target",
                "sentinel-app.service",
                "sentinel-decoder@stub.service",
            ],
            ["systemctl", "daemon-reload"],
        ]

    def test_keeps_a_drop_in_folder_holding_the_operators_own_files(
        self, control: SystemdControl, tmp_path: Path
    ) -> None:
        control.install(LAYOUT, start=False)
        own_drop_in = tmp_path / "sentinel-decoder@adsb.service.d" / "local.conf"
        own_drop_in.write_text("[Service]\n")

        control.uninstall()

        assert own_drop_in.is_file()

    def test_with_nothing_installed_only_reloads(self, control: SystemdControl, systemctl: FakeSystemctl) -> None:
        assert control.uninstall() == []
        assert systemctl.calls == [["systemctl", "daemon-reload"]]


class TestStartStopRestart:
    def test_start_and_restart_go_through_the_target(self, control: SystemdControl, systemctl: FakeSystemctl) -> None:
        control.start()
        control.restart()

        assert systemctl.calls == [
            ["systemctl", "start", "sentinel.target"],
            ["systemctl", "restart", "sentinel.target"],
        ]

    def test_stop_names_every_enabled_service_so_it_waits_for_them(
        self, control: SystemdControl, systemctl: FakeSystemctl, tmp_path: Path
    ) -> None:
        enable(tmp_path, "sentinel-app.service", "sentinel-decoder@ais.service")

        control.stop()

        assert systemctl.calls == [
            ["systemctl", "stop", "sentinel.target", "sentinel-app.service", "sentinel-decoder@ais.service"]
        ]

    def test_a_refused_start_raises(self, tmp_path: Path) -> None:
        control = SystemdControl(tmp_path, runner=FakeSystemctl(failing=["start"]))

        with pytest.raises(ServiceControlError, match="Access denied"):
            control.start()


class TestStatuses:
    def test_one_status_per_enabled_service_from_is_active(self, tmp_path: Path) -> None:
        systemctl = FakeSystemctl(states={"sentinel-app.service": "active", "sentinel-decoder@aprs.service": "failed"})
        control = SystemdControl(tmp_path, runner=systemctl)
        enable(tmp_path, "sentinel-app.service", "sentinel-decoder@aprs.service")

        assert control.statuses() == [
            ProcessStatus("sentinel-app.service", True, "active"),
            ProcessStatus("sentinel-decoder@aprs.service", False, "failed"),
        ]

    def test_no_output_reads_as_unknown(self, tmp_path: Path) -> None:
        control = SystemdControl(tmp_path, runner=lambda arguments: CommandResult(1))
        enable(tmp_path, "sentinel-app.service")

        assert control.statuses() == [ProcessStatus("sentinel-app.service", False, "unknown")]


class TestLogs:
    @pytest.mark.parametrize(
        ("process", "kind", "unit"),
        [
            (None, None, "sentinel-*"),
            ("app", None, "sentinel-app.service"),
            ("sdr-manager-local", None, "sentinel-sdr-manager-local.service"),
            ("decoder", "aprs", "sentinel-decoder@aprs.service"),
        ],
    )
    def test_journalctl_for_the_process(
        self, control: SystemdControl, process: str | None, kind: str | None, unit: str
    ) -> None:
        assert control.logs_command(process, kind, follow=False, lines=50) == [
            "journalctl",
            "--unit",
            unit,
            "--lines",
            "50",
        ]

    def test_follow_adds_follow(self, control: SystemdControl) -> None:
        assert control.logs_command("app", None, follow=True, lines=10)[-1] == "--follow"

    @pytest.mark.parametrize(("process", "kind"), [("decoder", None), ("radio", None), ("decoder", "morse")])
    def test_an_unknown_process_or_kind_is_refused(self, process: str, kind: str | None) -> None:
        with pytest.raises(ValueError):
            unit_for_process(process, kind)


class TestDecoders:
    def test_enabled_decoder_kinds_reads_the_instances_in_the_wants_folder(
        self, control: SystemdControl, tmp_path: Path
    ) -> None:
        enable(tmp_path, "sentinel-app.service", "sentinel-decoder@stub.service", "sentinel-decoder@aprs.service")

        assert control.enabled_decoder_kinds() == ["aprs", "stub"]

    def test_no_decoder_enabled(self, control: SystemdControl) -> None:
        assert control.enabled_decoder_kinds() == []

    def test_enable_with_start_enables_and_starts_the_instance_writing_nothing(
        self, control: SystemdControl, systemctl: FakeSystemctl, tmp_path: Path
    ) -> None:
        assert control.enable_decoder(LAYOUT, "aprs", start=True) == []

        assert systemctl.calls == [["systemctl", "enable", "--now", "sentinel-decoder@aprs.service"]]
        assert list(tmp_path.iterdir()) == []

    def test_enable_without_start_only_enables(self, control: SystemdControl, systemctl: FakeSystemctl) -> None:
        control.enable_decoder(LAYOUT, "adsb", start=False)

        assert systemctl.calls == [["systemctl", "enable", "sentinel-decoder@adsb.service"]]

    def test_enable_refuses_an_unknown_kind_before_calling_systemctl(
        self, control: SystemdControl, systemctl: FakeSystemctl
    ) -> None:
        with pytest.raises(ValueError, match="unknown decoder kind"):
            control.enable_decoder(LAYOUT, "radio", start=True)
        assert systemctl.calls == []

    def test_disable_stops_and_disables_the_instance(self, control: SystemdControl, systemctl: FakeSystemctl) -> None:
        assert control.disable_decoder("stub") == []

        assert systemctl.calls == [["systemctl", "disable", "--now", "sentinel-decoder@stub.service"]]

    def test_a_refusal_is_reported_with_systemctls_message(self, tmp_path: Path) -> None:
        control = SystemdControl(tmp_path, runner=FakeSystemctl(failing=["enable"]))

        with pytest.raises(ServiceControlError, match="Access denied"):
            control.enable_decoder(LAYOUT, "ais", start=True)
