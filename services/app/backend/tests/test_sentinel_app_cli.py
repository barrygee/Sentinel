"""The `sentinel` command (`sentinel_app.cli`) and the ASGI target it serves (`sentinel_app.asgi`).

`run_app` is tested with the launcher, the certificate, the server and the
app replaced, so nothing here changes the test process's environment or
serves anything;
`test_sentinel_app_boot.py` runs the real command.
"""

from __future__ import annotations

import sys
import types
from pathlib import Path

import pytest
from backend.config import settings
from backend.core.front_door import ListenerRole

from sentinel_app import cli, composition, https_certificate, multi_server
from sentinel_app.components import components_from_settings
from sentinel_app.listeners import Listener, TlsFiles
from sentinel_app.native_paths import NativeAppPaths, UnsupportedPlatformError
from sentinel_app.update_command import UpdateContext

FAKE_PATHS = NativeAppPaths(env_file=Path("/e"), data_directory=Path("/d"), log_directory=None)
FAKE_TLS = TlsFiles(Path("/d/credentials/app/certificate.pem"), Path("/d/credentials/app/private-key.pem"))


class TestParser:
    def test_run_app_defaults_to_every_address_8080_8444_and_service_port_8081(self) -> None:
        parsed = cli.build_parser().parse_args(["run", "app"])

        assert (parsed.command, parsed.process, parsed.host, parsed.port, parsed.https_port, parsed.service_port) == (
            "run",
            "app",
            "0.0.0.0",
            8080,
            8444,
            8081,
        )

    def test_host_and_ports_can_be_given(self) -> None:
        parsed = cli.build_parser().parse_args(
            ["run", "app", "--host", "127.0.0.1", "--port", "9000", "--https-port", "9443", "--service-port", "9081"]
        )

        assert (parsed.host, parsed.port, parsed.https_port, parsed.service_port) == ("127.0.0.1", 9000, 9443, 9081)

    def test_no_https_leaves_no_https_port(self) -> None:
        assert cli.build_parser().parse_args(["run", "app", "--no-https"]).https_port is None

    @pytest.mark.parametrize(
        "arguments",
        [
            [],
            ["run"],
            ["run", "decoder"],
            ["run", "decoder", "morse"],
            ["run", "app", "aprs"],
            ["run", "app", "--port", "eighty"],
            ["run", "app", "--service-port", "eighty"],
            ["run", "app", "--no-https", "--https-port", "9443"],
            ["run", "sdr-manager-local", "aprs"],
            ["install", "--keep-data"],
            ["logs", "decoder"],
            ["logs", "app", "aprs"],
            ["logs", "--lines", "0"],
            ["status", "app"],
        ],
    )
    def test_bad_command_lines_exit_with_usage(self, arguments: list[str]) -> None:
        with pytest.raises(SystemExit) as raised:
            cli.parse(arguments)

        assert raised.value.code == 2

    @pytest.mark.parametrize("kind", ["voice", "aprs", "ais", "adsb", "stub"])
    def test_run_decoder_takes_its_kind(self, kind: str) -> None:
        parsed = cli.parse(["run", "decoder", kind])

        assert (parsed.process, parsed.kind) == ("decoder", kind)

    def test_run_decoder_without_a_kind_names_the_kinds(self, capsys: pytest.CaptureFixture[str]) -> None:
        with pytest.raises(SystemExit):
            cli.parse(["run", "decoder"])

        assert "`run decoder` needs a kind: one of voice, aprs, ais, adsb, stub" in capsys.readouterr().err


class TestRunApp:
    @pytest.fixture
    def fakes(self, monkeypatch: pytest.MonkeyPatch) -> tuple[list[tuple], object]:
        """Replace the launcher, the certificate, the server and the app; returns what run_app asks
        of them, in order, and the app."""
        recorded: list[tuple] = []
        fake_app = object()
        fake_asgi = types.ModuleType("sentinel_app.asgi")
        fake_asgi.app = fake_app  # type: ignore[attr-defined]
        monkeypatch.setitem(sys.modules, "sentinel_app.asgi", fake_asgi)
        monkeypatch.setattr(cli, "native_app_paths", lambda: FAKE_PATHS)
        monkeypatch.setattr(cli, "prepare_process", lambda paths, port: recorded.append(("prepare", paths, port)))

        def fake_certificate(credentials_directory: Path) -> TlsFiles:
            recorded.append(("certificate", credentials_directory))
            return FAKE_TLS

        def fake_run_listeners(app: object, listeners: list[Listener]) -> int:
            recorded.append(("serve", app, listeners))
            return 7

        monkeypatch.setattr(https_certificate, "ensure_app_certificate", fake_certificate)
        monkeypatch.setattr(multi_server, "run_listeners", fake_run_listeners)
        return recorded, fake_app

    def test_prepares_the_process_then_serves_the_app_on_its_three_listeners(
        self, fakes: tuple[list[tuple], object]
    ) -> None:
        recorded, fake_app = fakes

        assert cli.run_app("0.0.0.0", 8080, 8444, 8081) == 7

        assert recorded == [
            ("prepare", FAKE_PATHS, 8080),
            ("certificate", Path("/d/credentials")),
            (
                "serve",
                fake_app,
                [
                    Listener("web", ListenerRole.WEB, "0.0.0.0", 8080),
                    Listener("web-https", ListenerRole.WEB, "0.0.0.0", 8444, tls=FAKE_TLS, required=False),
                    Listener("service", ListenerRole.SERVICE, "127.0.0.1", 8081),
                ],
            ),
        ]

    def test_no_https_still_makes_the_credentials_but_serves_no_https_listener(
        self, fakes: tuple[list[tuple], object]
    ) -> None:
        recorded, fake_app = fakes

        cli.run_app("127.0.0.1", 9000, None, 9081)

        # The decoders' and SDR Manager's tokens and the accepted callers are made either way.
        assert [step[0] for step in recorded] == ["prepare", "certificate", "serve"]
        assert [listener.name for listener in recorded[-1][2]] == ["web", "service"]


class TestMain:
    def test_runs_the_app_and_returns_its_exit_code(self, monkeypatch: pytest.MonkeyPatch) -> None:
        served: list[tuple] = []

        def fake_run_app(host: str, port: int, https_port: int | None, service_port: int) -> int:
            served.append((host, port, https_port, service_port))
            return 3

        monkeypatch.setattr(cli, "run_app", fake_run_app)

        assert cli.main(["run", "app", "--port", "9001", "--no-https"]) == 3
        assert served == [("0.0.0.0", 9001, None, 8081)]

    def test_runs_a_decoder_with_this_machines_paths(self, monkeypatch: pytest.MonkeyPatch) -> None:
        started: list[tuple[str, NativeAppPaths]] = []
        monkeypatch.setattr(cli, "native_app_paths", lambda: FAKE_PATHS)
        monkeypatch.setattr(cli, "run_decoder", lambda kind, paths: started.append((kind, paths)))
        monkeypatch.setattr(cli, "run_app", lambda host, port: pytest.fail("ran the app"))

        assert cli.main(["run", "decoder", "ais"]) == 0
        assert started == [("ais", FAKE_PATHS)]

    def test_a_decoder_on_an_unsupported_platform_exits_two(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def refuse() -> NativeAppPaths:
            raise UnsupportedPlatformError("native Sentinel runs on Linux and macOS, not 'win32'")

        monkeypatch.setattr(cli, "native_app_paths", refuse)

        assert cli.main(["run", "decoder", "stub"]) == 2

    def test_an_unsupported_platform_exits_two_with_a_message(
        self, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
    ) -> None:
        def refuse(host: str, port: int, https_port: int | None, service_port: int) -> int:
            raise UnsupportedPlatformError("native Sentinel runs on Linux and macOS, not 'win32'")

        monkeypatch.setattr(cli, "run_app", refuse)

        assert cli.main(["run", "app"]) == 2
        assert capsys.readouterr().err == "sentinel: native Sentinel runs on Linux and macOS, not 'win32'\n"


class TestDevCommand:
    def test_defaults_to_loopback_8080_the_checkouts_dev_folder_and_no_sdr_manager(self) -> None:
        parsed = cli.build_parser().parse_args(["dev"])

        assert (parsed.host, parsed.port, parsed.data_directory, parsed.with_local_sdrs, parsed.sdr_manager_port) == (
            "127.0.0.1",
            8080,
            None,
            False,
            8000,
        )

    def test_every_option_can_be_given(self) -> None:
        parsed = cli.build_parser().parse_args(
            [
                "dev",
                "--host",
                "0.0.0.0",
                "--port",
                "9180",
                "--data-directory",
                "/tmp/dev",
                "--with-local-sdrs",
                "--sdr-manager-port",
                "9000",
            ]
        )

        assert (parsed.host, parsed.port, parsed.data_directory, parsed.with_local_sdrs, parsed.sdr_manager_port) == (
            "0.0.0.0",
            9180,
            Path("/tmp/dev"),
            True,
            9000,
        )

    @pytest.mark.parametrize(
        "arguments", [["dev", "--port", "eighty"], ["dev", "--sdr-manager-port", "x"], ["dev", "app"]]
    )
    def test_bad_arguments_are_a_usage_error(self, arguments: list[str]) -> None:
        with pytest.raises(SystemExit) as raised:
            cli.parse(arguments)

        assert raised.value.code == 2

    def test_main_runs_the_dev_server_and_returns_its_exit_code(self, monkeypatch: pytest.MonkeyPatch) -> None:
        started: list[tuple] = []

        def fake_run_dev(
            host: str, port: int, data_directory: Path | None, with_local_sdrs: bool, sdr_manager_port: int
        ) -> int:
            started.append((host, port, data_directory, with_local_sdrs, sdr_manager_port))
            return 3

        monkeypatch.setattr(cli, "run_dev", fake_run_dev)
        monkeypatch.setattr(cli, "run_service", lambda parsed: pytest.fail("ran a service command"))
        monkeypatch.setattr(cli, "run_app", lambda *arguments: pytest.fail("ran the app"))

        assert cli.main(["dev", "--port", "9180", "--with-local-sdrs"]) == 3
        assert started == [("127.0.0.1", 9180, None, True, 8000)]

    def test_an_unsupported_platform_exits_two(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def refuse(*arguments: object) -> int:
            raise UnsupportedPlatformError("native Sentinel runs on Linux and macOS, not 'win32'")

        monkeypatch.setattr(cli, "run_dev", refuse)

        assert cli.main(["dev"]) == 2


class TestAsgiTarget:
    def test_builds_the_app_from_the_components_the_settings_choose(self, monkeypatch: pytest.MonkeyPatch) -> None:
        built_with: list[frozenset[str]] = []
        sentinel_app_object = object()

        def fake_create_sentinel_app(components: frozenset[str]) -> object:
            built_with.append(components)
            return sentinel_app_object

        monkeypatch.setattr(composition, "create_sentinel_app", fake_create_sentinel_app)
        monkeypatch.setattr(settings, "sentinel_components", "space,docs")
        # A fresh import, removed again afterwards, so no other test sees this app.
        monkeypatch.delitem(sys.modules, "sentinel_app.asgi", raising=False)

        import sentinel_app.asgi as asgi

        monkeypatch.delitem(sys.modules, "sentinel_app.asgi")
        assert asgi.app is sentinel_app_object
        assert built_with == [components_from_settings(settings)] == [frozenset({"space", "docs"})]


class TestServiceCommandLines:
    def test_install_defaults_to_the_sentinel_account_and_starting(self) -> None:
        parsed = cli.parse(["install"])

        assert (parsed.command, parsed.user, parsed.group, parsed.start) == ("install", "sentinel", None, True)

    def test_install_options(self) -> None:
        parsed = cli.parse(["install", "--user", "radio", "--group", "dialout", "--no-start"])

        assert (parsed.user, parsed.group, parsed.start) == ("radio", "dialout", False)

    def test_uninstall_options(self) -> None:
        assert (cli.parse(["uninstall"]).keep_data, cli.parse(["uninstall"]).yes) == (False, False)
        parsed = cli.parse(["uninstall", "--keep-data", "--yes"])
        assert (parsed.keep_data, parsed.yes) == (True, True)

    def test_logs_defaults_to_every_process_and_the_last_hundred_lines(self) -> None:
        parsed = cli.parse(["logs"])

        assert (parsed.process, parsed.kind, parsed.follow, parsed.lines) == (None, None, False, 100)

    def test_logs_of_one_decoder_followed(self) -> None:
        parsed = cli.parse(["logs", "decoder", "adsb", "-f", "-n", "20"])

        assert (parsed.process, parsed.kind, parsed.follow, parsed.lines) == ("decoder", "adsb", True, 20)

    def test_run_sdr_manager_local_is_a_process(self) -> None:
        assert cli.parse(["run", "sdr-manager-local"]).process == "sdr-manager-local"

    def test_a_kind_given_to_another_process_is_named(self, capsys: pytest.CaptureFixture[str]) -> None:
        with pytest.raises(SystemExit):
            cli.parse(["logs", "app", "aprs"])

        assert "`logs app` takes no decoder kind" in capsys.readouterr().err


class TestRunSdrManagerLocal:
    def test_creates_its_folder_then_runs_sdr_manager(self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
        from sentinel_sdr_manager_local import native as sdr_manager_native

        paths = NativeAppPaths(tmp_path / "sentinel.env", tmp_path / "data", None)
        folder_existed_at_start: list[bool] = []
        monkeypatch.setattr(cli, "native_app_paths", lambda: paths)

        def fake_start() -> int:
            folder_existed_at_start.append((paths.data_directory / "sdr-manager-local").is_dir())
            return 0

        monkeypatch.setattr(sdr_manager_native, "run_in_foreground", fake_start)

        assert cli.run_sdr_manager_local() == 0
        assert folder_existed_at_start == [True]

    def test_main_runs_it(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(cli, "run_sdr_manager_local", lambda: 5)

        assert cli.main(["run", "sdr-manager-local"]) == 5


class TestRunService:
    @pytest.fixture
    def recorded(self, monkeypatch: pytest.MonkeyPatch) -> list[tuple]:
        """Replace this machine's context and every service command; returns what each was called with."""
        calls: list[tuple] = []
        context = object()
        monkeypatch.setattr(cli, "build_context", lambda: context)
        for name in ("install", "uninstall", "start", "stop", "restart", "status", "logs"):
            monkeypatch.setattr(
                cli.service_commands,
                name,
                lambda received, *arguments, name=name: calls.append((name, received is context, *arguments)) or 0,
            )
        return calls

    @pytest.mark.parametrize(
        ("arguments", "expected"),
        [
            (["install"], ("install", True, "sentinel", "sentinel", True)),
            (["install", "--user", "radio", "--no-start"], ("install", True, "radio", "radio", False)),
            (["install", "--user", "radio", "--group", "plugdev"], ("install", True, "radio", "plugdev", True)),
            (["uninstall", "--keep-data"], ("uninstall", True, True, False)),
            (["uninstall", "--yes"], ("uninstall", True, False, True)),
            (["start"], ("start", True)),
            (["stop"], ("stop", True)),
            (["restart"], ("restart", True)),
            (["status"], ("status", True)),
            (["logs", "decoder", "ais", "-f", "-n", "7"], ("logs", True, "decoder", "ais", True, 7)),
        ],
    )
    def test_main_hands_each_command_its_arguments(
        self, recorded: list[tuple], arguments: list[str], expected: tuple
    ) -> None:
        assert cli.main(arguments) == 0
        assert recorded == [expected]

    def test_an_expected_failure_exits_one(self, monkeypatch: pytest.MonkeyPatch) -> None:
        from sentinel_app.service_commands import CommandFailure

        monkeypatch.setattr(cli, "build_context", lambda: object())

        def refuse(context: object) -> int:
            raise CommandFailure("run it with sudo")

        monkeypatch.setattr(cli.service_commands, "stop", refuse)

        assert cli.main(["stop"]) == 1

    def test_an_unsupported_platform_exits_two(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def refuse() -> object:
            raise UnsupportedPlatformError("native Sentinel runs on Linux and macOS, not 'win32'")

        monkeypatch.setattr(cli, "build_context", refuse)

        assert cli.main(["status"]) == 2


class TestBuildContext:
    @pytest.mark.parametrize(("platform_name", "is_linux"), [("linux", True), ("darwin", False)])
    def test_this_machines_paths_checkout_and_service_manager(
        self, monkeypatch: pytest.MonkeyPatch, platform_name: str, is_linux: bool
    ) -> None:
        import os

        from sentinel_app.launcher import find_checkout
        from sentinel_app.native_paths import legacy_paths
        from sentinel_app.service_control.launchd_control import LaunchdControl
        from sentinel_app.service_control.systemd_control import SystemdControl

        monkeypatch.setattr(cli, "native_app_paths", lambda: FAKE_PATHS)
        monkeypatch.setattr(cli.sys, "platform", platform_name)

        context = cli.build_context()

        assert (context.paths, context.checkout, context.is_linux) == (FAKE_PATHS, find_checkout(), is_linux)
        assert isinstance(context.control, SystemdControl if is_linux else LaunchdControl)
        assert context.is_root == (os.geteuid() == 0)
        # It looks for an older install's data where that platform kept it.
        assert context.legacy == legacy_paths(platform_name, Path.home())

    def test_finds_programs_in_the_checkouts_own_builds_first(self, monkeypatch: pytest.MonkeyPatch) -> None:
        from sentinel_app.launcher import find_checkout

        searched: list[str] = []
        monkeypatch.setattr(cli, "native_app_paths", lambda: FAKE_PATHS)
        monkeypatch.setattr("shutil.which", lambda name, path=None: searched.append(path) or None)

        cli.build_context().find_program("direwolf")

        assert searched[0].split(":")[0] == str(find_checkout() / ".native" / "bin")


class TestMaintenanceCommandLines:
    def test_decoders_enable_starts_by_default(self) -> None:
        parsed = cli.parse(["decoders", "enable", "aprs"])

        assert (parsed.command, parsed.decoder_action, parsed.kind, parsed.start) == (
            "decoders",
            "enable",
            "aprs",
            True,
        )

    def test_decoders_enable_no_start(self) -> None:
        assert cli.parse(["decoders", "enable", "adsb", "--no-start"]).start is False

    @pytest.mark.parametrize(
        "arguments",
        [["decoders"], ["decoders", "enable"], ["decoders", "enable", "radio"], ["config"], ["config", "show"]],
    )
    def test_incomplete_or_unknown_choices_exit_with_usage(self, arguments: list[str]) -> None:
        with pytest.raises(SystemExit) as stopped:
            cli.parse(arguments)
        assert stopped.value.code == 2

    def test_guard_is_listed_in_the_help(self, capsys: pytest.CaptureFixture[str]) -> None:
        with pytest.raises(SystemExit):
            cli.parse(["--help"])

        help_text = capsys.readouterr().out
        for command in ("doctor", "decoders", "reset-password", "guard", "config", "update"):
            assert command in help_text

    def test_update_takes_no_arguments(self) -> None:
        assert cli.parse(["update"]).command == "update"
        with pytest.raises(SystemExit) as stopped:
            cli.parse(["update", "--force"])
        assert stopped.value.code == 2


class TestMaintenanceDispatch:
    @pytest.fixture
    def calls(self, monkeypatch: pytest.MonkeyPatch) -> list[tuple]:
        calls: list[tuple] = []
        context = types.SimpleNamespace(paths=FAKE_PATHS, checkout=Path("/opt/sentinel"), control="control")
        monkeypatch.setattr(cli, "build_context", lambda: context)
        monkeypatch.setattr(cli, "native_app_paths", lambda: FAKE_PATHS)
        for name in ("list_decoders", "enable_decoder", "disable_decoder"):
            monkeypatch.setattr(
                cli.decoder_commands,
                name,
                lambda received, *arguments, name=name: calls.append((name, received is context, *arguments)) or 0,
            )
        monkeypatch.setattr(cli.config_commands, "config_path", lambda paths: calls.append(("path", paths)) or 0)
        monkeypatch.setattr(cli.config_commands, "config_edit", lambda paths: calls.append(("edit", paths)) or 0)
        monkeypatch.setattr(cli, "run_guard", lambda arguments, paths: calls.append(("guard", arguments, paths)) or 6)
        return calls

    @pytest.mark.parametrize(
        ("arguments", "expected"),
        [
            (["decoders", "list"], ("list_decoders", True)),
            (["decoders", "enable", "ais"], ("enable_decoder", True, "ais", True)),
            (["decoders", "enable", "ais", "--no-start"], ("enable_decoder", True, "ais", False)),
            (["decoders", "disable", "stub"], ("disable_decoder", True, "stub")),
            (["config", "path"], ("path", FAKE_PATHS)),
            (["config", "edit"], ("edit", FAKE_PATHS)),
        ],
    )
    def test_each_command_gets_its_arguments(self, calls: list[tuple], arguments: list[str], expected: tuple) -> None:
        assert cli.main(arguments) == 0
        assert calls == [expected]

    def test_guard_hands_everything_after_it_to_the_guard_cli_unparsed(self, calls: list[tuple]) -> None:
        assert cli.main(["guard", "routes", "--json"]) == 6
        assert calls == [("guard", ["routes", "--json"], FAKE_PATHS)]

    def test_guard_options_are_not_taken_by_sentinels_own_parser(self, calls: list[tuple]) -> None:
        cli.main(["guard", "--help"])
        assert calls == [("guard", ["--help"], FAKE_PATHS)]

    def test_guard_from_the_real_command_line(self, calls: list[tuple], monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(cli.sys, "argv", ["sentinel", "guard", "check-policy"])

        cli.main()

        assert calls == [("guard", ["check-policy"], FAKE_PATHS)]

    def test_a_decoder_command_failure_exits_one(self, calls: list[tuple], monkeypatch: pytest.MonkeyPatch) -> None:
        from sentinel_app.service_commands import CommandFailure

        def refuse(context: object, kind: str, start: bool) -> int:
            raise CommandFailure("run it with sudo")

        monkeypatch.setattr(cli.decoder_commands, "enable_decoder", refuse)

        assert cli.main(["decoders", "enable", "voice"]) == 1

    def test_update_runs_on_this_packages_checkout_and_returns_its_code(self, monkeypatch: pytest.MonkeyPatch) -> None:
        received: list[UpdateContext] = []
        monkeypatch.setattr(cli, "find_checkout", lambda: Path("/opt/sentinel"))
        monkeypatch.setattr(cli, "run_update", lambda context: received.append(context) or 4)
        monkeypatch.setattr(cli, "build_context", lambda: pytest.fail("update needs no service manager"))

        assert cli.main(["update"]) == 4
        assert [context.checkout for context in received] == [Path("/opt/sentinel")]

    def test_reset_password_runs_and_returns_its_code(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr("sentinel_app.password_reset.reset_password", lambda: 1)

        assert cli.main(["reset-password"]) == 1

    def test_reset_transmit_login_runs_and_returns_its_code(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr("sentinel_app.transmit_login_reset.reset_transmit_login", lambda: 1)

        assert cli.main(["reset-transmit-login"]) == 1

    def test_doctor_puts_the_checkout_on_the_path_and_reports(self, monkeypatch: pytest.MonkeyPatch) -> None:
        context = types.SimpleNamespace(paths=FAKE_PATHS, checkout=Path("/opt/nowhere-sentinel"), control="control")
        built: list[tuple] = []
        monkeypatch.setattr(cli, "build_context", lambda: context)
        monkeypatch.setattr(cli.sys, "path", list(sys.path))
        monkeypatch.setattr(
            "sentinel_app.doctor.build_doctor_context",
            lambda paths, checkout, control: built.append((paths, checkout, control)) or "doctor-context",
        )
        monkeypatch.setattr("sentinel_app.doctor.doctor", lambda doctor_context: 3 if doctor_context else 0)

        assert cli.main(["doctor"]) == 3
        assert built == [(FAKE_PATHS, Path("/opt/nowhere-sentinel"), "control")]
        assert cli.sys.path[0] == "/opt/nowhere-sentinel"

    def test_doctor_does_not_add_the_checkout_twice(self, monkeypatch: pytest.MonkeyPatch) -> None:
        context = types.SimpleNamespace(paths=FAKE_PATHS, checkout=Path("/already"), control="control")
        monkeypatch.setattr(cli, "build_context", lambda: context)
        monkeypatch.setattr(cli.sys, "path", ["/already", *sys.path])
        monkeypatch.setattr("sentinel_app.doctor.build_doctor_context", lambda paths, checkout, control: None)
        monkeypatch.setattr("sentinel_app.doctor.doctor", lambda doctor_context: 0)

        cli.main(["doctor"])

        assert cli.sys.path.count("/already") == 1

    def test_guard_on_an_unsupported_platform_exits_two(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def refuse() -> NativeAppPaths:
            raise UnsupportedPlatformError("native Sentinel runs on Linux and macOS, not 'win32'")

        monkeypatch.setattr(cli, "native_app_paths", refuse)

        assert cli.main(["guard", "check-policy"]) == 2


def test_the_cli_module_imports_neither_backend_nor_sdr_manager_nor_uvicorn() -> None:
    import subprocess

    probe = (
        "import sys, sentinel_app.cli; "
        "print(sorted(name for name in ('backend', 'uvicorn', 'sentinel_sdr_manager_local') if name in sys.modules))"
    )
    result = subprocess.run([sys.executable, "-c", probe], capture_output=True, text=True, check=True, env={})

    assert result.stdout.strip() == "[]"
