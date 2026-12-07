"""The service-manager writers' behaviour (`sentinel_app.service_units`); the exact text is in the golden tests."""

from __future__ import annotations

import plistlib
import stat
from pathlib import Path

import pytest

from sentinel_app.native_paths import NativeAppPaths, default_paths
from sentinel_app.service_units import launchd, systemd
from sentinel_app.service_units.layout import (
    APP_PROCESS,
    DECODER_KINDS,
    DECODER_PROCESS,
    SDR_MANAGER_LOCAL_PROCESS,
    ServiceLayout,
    run_arguments,
)
from sentinel_app.service_units.unit_files import UNIT_FILE_MODE, write_unit_files

LINUX_PATHS = default_paths("linux", Path("/root"))
MACOS_HOME = Path("/Users/operator")
MACOS_PATHS = default_paths("darwin", MACOS_HOME)


def _linux_layout(checkout: str = "/opt/sentinel", data_directory: str = "/var/lib/sentinel") -> ServiceLayout:
    paths = NativeAppPaths(env_file=LINUX_PATHS.env_file, data_directory=Path(data_directory), log_directory=None)
    return ServiceLayout(checkout=Path(checkout), paths=paths)


def _lines(unit_text: str) -> list[str]:
    return unit_text.splitlines()


class TestServiceLayout:
    def test_paths_inside_the_checkout_and_data_folder(self) -> None:
        layout = _linux_layout()

        assert layout.sentinel_executable == Path("/opt/sentinel/backend/.venv/bin/sentinel")
        assert layout.native_binaries == Path("/opt/sentinel/.native/bin")
        assert layout.sdr_manager_local_data_directory == Path("/var/lib/sentinel/sdr-manager-local")

    def test_runs_as_the_sentinel_user_by_default(self) -> None:
        layout = _linux_layout()

        assert (layout.user, layout.group) == ("sentinel", "sentinel")

    @pytest.mark.parametrize("name", ["", "Sentinel", "9lives", "a b", "x\nExecStart=/bin/sh", "%n", "a" * 33])
    def test_refuses_a_user_that_is_not_a_plain_account_name(self, name: str) -> None:
        with pytest.raises(ValueError, match="service user"):
            ServiceLayout(checkout=Path("/opt/sentinel"), paths=LINUX_PATHS, user=name)

    def test_refuses_such_a_group_too(self) -> None:
        with pytest.raises(ValueError, match="service group"):
            ServiceLayout(checkout=Path("/opt/sentinel"), paths=LINUX_PATHS, group="bad group")

    def test_accepts_underscores_dashes_and_digits(self) -> None:
        layout = ServiceLayout(checkout=Path("/opt/sentinel"), paths=LINUX_PATHS, user="_sentinel-2", group="radio_1")

        assert layout.user == "_sentinel-2"


class TestRunArguments:
    def test_app_and_sdr_manager_take_no_kind(self) -> None:
        assert run_arguments(APP_PROCESS) == ("run", "app")
        assert run_arguments(SDR_MANAGER_LOCAL_PROCESS) == ("run", "sdr-manager-local")

    @pytest.mark.parametrize("kind", DECODER_KINDS)
    def test_each_decoder_kind(self, kind: str) -> None:
        assert run_arguments(DECODER_PROCESS, kind) == ("run", "decoder", kind)

    @pytest.mark.parametrize("kind", [None, "", "%i", "dmr"])
    def test_refuses_a_decoder_without_a_known_kind(self, kind: str | None) -> None:
        with pytest.raises(ValueError, match="unknown decoder kind"):
            run_arguments(DECODER_PROCESS, kind)

    def test_refuses_an_unknown_process(self) -> None:
        with pytest.raises(ValueError, match="unknown process"):
            run_arguments("nats")

    def test_refuses_a_kind_for_a_process_that_takes_none(self) -> None:
        with pytest.raises(ValueError, match="takes no decoder kind"):
            run_arguments(APP_PROCESS, "aprs")


class TestEscapeValue:
    def test_a_plain_value_is_unchanged(self) -> None:
        assert systemd.escape_value("/opt/sentinel/backend/.venv/bin/sentinel") == (
            "/opt/sentinel/backend/.venv/bin/sentinel"
        )

    def test_percent_is_doubled_so_no_specifier_expands(self) -> None:
        assert systemd.escape_value("/srv/100%n") == "/srv/100%%n"

    @pytest.mark.parametrize(
        ("value", "expected"),
        [
            ("/srv/my sentinel", '"/srv/my sentinel"'),
            ("tab\there", '"tab\there"'),
            ('say "hi"', '"say \\"hi\\""'),
            ("back\\slash", '"back\\\\slash"'),
            ("it's", '"it\'s"'),
        ],
    )
    def test_spaces_quotes_and_backslashes_are_quoted(self, value: str, expected: str) -> None:
        assert systemd.escape_value(value) == expected

    @pytest.mark.parametrize("value", ["/srv/x\nExecStartPre=/bin/sh", "/srv/x\rY"])
    def test_refuses_a_line_break(self, value: str) -> None:
        with pytest.raises(ValueError, match="line break"):
            systemd.escape_value(value)


class TestSystemdUnits:
    def test_writes_the_target_three_services_and_the_adsb_drop_in(self) -> None:
        assert list(systemd.systemd_units(_linux_layout())) == [
            "sentinel.target",
            "sentinel-app.service",
            "sentinel-sdr-manager-local.service",
            "sentinel-decoder@.service",
            "sentinel-decoder@adsb.service.d/sdr-hosts-on-lan.conf",
        ]

    @pytest.mark.parametrize(
        "unit_name", ["sentinel-app.service", "sentinel-sdr-manager-local.service", "sentinel-decoder@.service"]
    )
    def test_every_service_is_hardened_restarted_and_part_of_the_target(self, unit_name: str) -> None:
        lines = _lines(systemd.systemd_units(_linux_layout())[unit_name])

        for key, value in systemd.COMMON_HARDENING:
            assert f"{key}={value}" in lines
        assert "User=sentinel" in lines
        assert "Restart=always" in lines
        assert "PartOf=sentinel.target" in lines
        assert "WantedBy=sentinel.target" in lines

    def test_only_sdr_manager_sees_usb_and_joins_plugdev(self) -> None:
        units = systemd.systemd_units(_linux_layout())

        assert "DeviceAllow=char-usb_device rw" in _lines(units["sentinel-sdr-manager-local.service"])
        assert "SupplementaryGroups=plugdev" in _lines(units["sentinel-sdr-manager-local.service"])
        for unit_name in ("sentinel-app.service", "sentinel-decoder@.service"):
            assert "PrivateDevices=yes" in _lines(units[unit_name])
            assert "plugdev" not in units[unit_name]

    def test_each_service_writes_only_where_it_must(self) -> None:
        units = systemd.systemd_units(_linux_layout())

        assert "ReadWritePaths=/var/lib/sentinel" in _lines(units["sentinel-app.service"])
        assert "ReadWritePaths=/var/lib/sentinel/sdr-manager-local" in _lines(
            units["sentinel-sdr-manager-local.service"]
        )
        assert "ReadWritePaths" not in units["sentinel-decoder@.service"]

    def test_decoders_reach_only_this_machine_except_adsb_on_the_lan(self) -> None:
        units = systemd.systemd_units(_linux_layout())
        template = _lines(units["sentinel-decoder@.service"])
        drop_in = _lines(units["sentinel-decoder@adsb.service.d/sdr-hosts-on-lan.conf"])

        assert "IPAddressDeny=any" in template
        assert "IPAddressAllow=localhost" in template
        assert "ExecStart=/opt/sentinel/backend/.venv/bin/sentinel run decoder %i" in template
        assert "[Service]" in drop_in
        allowed = next(line for line in drop_in if line.startswith("IPAddressAllow=")).split("=", 1)[1].split()
        assert allowed == list(systemd.PRIVATE_LAN_ADDRESSES)
        assert "any" not in allowed

    def test_the_target_starts_at_boot(self) -> None:
        lines = _lines(systemd.target_unit())

        assert "WantedBy=multi-user.target" in lines
        assert not any(line.startswith("ExecStart") for line in lines)

    def test_paths_with_spaces_and_percent_are_escaped(self) -> None:
        layout = _linux_layout(checkout="/srv/my sentinel", data_directory="/srv/100%data")
        lines = _lines(systemd.app_unit(layout))

        assert 'ExecStart="/srv/my sentinel/backend/.venv/bin/sentinel" run app' in lines
        assert "Environment=SENTINEL_DATA_DIRECTORY=/srv/100%%data" in lines
        assert 'Environment="PATH=/srv/my sentinel/.native/bin:/usr/local/bin:/usr/bin:/bin"' in lines
        assert "ReadWritePaths=/srv/100%%data" in lines
        assert "WorkingDirectory=/srv/100%%data" in lines

    def test_a_path_with_a_line_break_is_refused(self) -> None:
        with pytest.raises(ValueError, match="line break"):
            systemd.app_unit(_linux_layout(checkout="/srv/x\nExecStartPre=/bin/sh"))

    def test_decoder_instance_names(self) -> None:
        assert systemd.decoder_instance_unit("aprs") == "sentinel-decoder@aprs.service"

    def test_decoder_instance_refuses_an_unknown_kind(self) -> None:
        with pytest.raises(ValueError, match="unknown decoder kind"):
            systemd.decoder_instance_unit("dmr")


class TestLaunchAgents:
    def _layout(self, checkout: str = "/Users/operator/code/Sentinel") -> ServiceLayout:
        return ServiceLayout(checkout=Path(checkout), paths=MACOS_PATHS)

    def test_labels_and_process_names(self) -> None:
        assert launchd.launch_agent_label(APP_PROCESS) == "uk.sentinel.app"
        assert launchd.launch_agent_label(SDR_MANAGER_LOCAL_PROCESS) == "uk.sentinel.sdr-manager-local"
        assert launchd.launch_agent_label(DECODER_PROCESS, "ais") == "uk.sentinel.decoder.ais"
        assert launchd.process_name(DECODER_PROCESS, "ais") == "decoder.ais"

    def test_keeps_sdr_managers_older_label_so_it_takes_its_place(self) -> None:
        from sentinel_sdr_manager_local.launch_agent import LAUNCH_AGENT_LABEL

        assert launchd.launch_agent_label(SDR_MANAGER_LOCAL_PROCESS) == LAUNCH_AGENT_LABEL

    def test_one_agent_per_process_app_first(self) -> None:
        agents = launchd.launch_agents(self._layout())

        assert list(agents) == [
            "uk.sentinel.app.plist",
            "uk.sentinel.sdr-manager-local.plist",
            *(f"uk.sentinel.decoder.{kind}.plist" for kind in DECODER_KINDS),
        ]

    def test_only_the_decoders_asked_for(self) -> None:
        agents = launchd.launch_agents(self._layout(), decoder_kinds=["aprs"])

        assert list(agents) == [
            "uk.sentinel.app.plist",
            "uk.sentinel.sdr-manager-local.plist",
            "uk.sentinel.decoder.aprs.plist",
        ]

    def test_agent_runs_sentinel_and_restarts_only_after_a_crash(self) -> None:
        agent = plistlib.loads(launchd.launch_agent_plist(self._layout(), DECODER_PROCESS, "aprs"))

        assert agent["ProgramArguments"] == [
            "/Users/operator/code/Sentinel/backend/.venv/bin/sentinel",
            "run",
            "decoder",
            "aprs",
        ]
        assert agent["KeepAlive"] == {"SuccessfulExit": False}
        assert agent["RunAtLoad"] is True
        assert agent["ThrottleInterval"] == launchd.RESTART_THROTTLE_S
        assert (
            agent["StandardOutPath"]
            == agent["StandardErrorPath"]
            == str(MACOS_HOME / "Library/Logs/Sentinel/decoder.aprs.log")
        )
        assert agent["WorkingDirectory"] == str(MACOS_PATHS.data_directory)

    def test_environment_names_the_folders_and_puts_native_builds_first(self) -> None:
        environment = plistlib.loads(launchd.launch_agent_plist(self._layout("/Users/operator/my code"), APP_PROCESS))[
            "EnvironmentVariables"
        ]

        assert environment["SENTINEL_DATA_DIRECTORY"] == str(MACOS_PATHS.data_directory)
        assert environment["SENTINEL_ENV_FILE"] == str(MACOS_PATHS.env_file)
        assert environment["PATH"].split(":") == ["/Users/operator/my code/.native/bin", *launchd.MACOS_SEARCH_PATH]

    def test_refuses_linux_paths_which_have_no_log_folder(self) -> None:
        layout = ServiceLayout(checkout=Path("/opt/sentinel"), paths=LINUX_PATHS)

        with pytest.raises(ValueError, match="log folder"):
            launchd.launch_agent_plist(layout, APP_PROCESS)

    def test_refuses_an_unknown_decoder(self) -> None:
        with pytest.raises(ValueError, match="unknown decoder kind"):
            launchd.launch_agents(self._layout(), decoder_kinds=["dmr"])

    def test_agents_folder(self) -> None:
        assert launchd.launch_agents_directory(MACOS_HOME) == MACOS_HOME / "Library/LaunchAgents"


class TestWriteUnitFiles:
    def test_writes_text_and_bytes_with_drop_in_folders(self, tmp_path: Path) -> None:
        written = write_unit_files(tmp_path, {"a.service": "[Unit]\n", "b.service.d/c.conf": b"[Service]\n"})

        assert written == [tmp_path / "a.service", tmp_path / "b.service.d" / "c.conf"]
        assert (tmp_path / "a.service").read_text(encoding="utf-8") == "[Unit]\n"
        assert (tmp_path / "b.service.d" / "c.conf").read_bytes() == b"[Service]\n"

    def test_files_are_world_readable_and_only_owner_writable(self, tmp_path: Path) -> None:
        (path,) = write_unit_files(tmp_path, {"a.service": "x"})

        assert stat.S_IMODE(path.stat().st_mode) == UNIT_FILE_MODE

    def test_replaces_an_older_copy_and_leaves_no_staging_file(self, tmp_path: Path) -> None:
        (tmp_path / "a.service").write_text("old", encoding="utf-8")

        write_unit_files(tmp_path, {"a.service": "new"})

        assert (tmp_path / "a.service").read_text(encoding="utf-8") == "new"
        assert [path.name for path in tmp_path.iterdir()] == ["a.service"]

    @pytest.mark.parametrize("name", ["/etc/passwd", "../a.service", "d/../../a.service", "", "."])
    def test_refuses_a_name_outside_the_folder(self, tmp_path: Path, name: str) -> None:
        with pytest.raises(ValueError, match="must stay inside"):
            write_unit_files(tmp_path / "units", {name: "x"})

        assert not (tmp_path / "units").exists()
