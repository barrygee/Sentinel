"""The `sentinel` command (`sentinel_app.cli`) and the ASGI target it serves (`sentinel_app.asgi`).

`run_app` is tested with the launcher, uvicorn and the app replaced, so
nothing here changes the test process's environment or serves anything;
`test_sentinel_app_boot.py` runs the real command.
"""

from __future__ import annotations

import sys
import types
from pathlib import Path

import pytest
import uvicorn
from backend.config import settings

from sentinel_app import cli, composition
from sentinel_app.components import components_from_settings
from sentinel_app.native_paths import NativeAppPaths, UnsupportedPlatformError

FAKE_PATHS = NativeAppPaths(env_file=Path("/e"), data_directory=Path("/d"), log_directory=None)


class TestParser:
    def test_run_app_defaults_to_loopback_port_8080(self) -> None:
        parsed = cli.build_parser().parse_args(["run", "app"])

        assert (parsed.command, parsed.process, parsed.host, parsed.port) == ("run", "app", "127.0.0.1", 8080)

    def test_host_and_port_can_be_given(self) -> None:
        parsed = cli.build_parser().parse_args(["run", "app", "--host", "0.0.0.0", "--port", "9000"])

        assert (parsed.host, parsed.port) == ("0.0.0.0", 9000)

    @pytest.mark.parametrize(
        "arguments",
        [
            [],
            ["run"],
            ["run", "decoder"],
            ["run", "decoder", "morse"],
            ["run", "app", "aprs"],
            ["run", "app", "--port", "eighty"],
            ["install"],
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
        """Replace the launcher, uvicorn and the app; returns what run_app asks of them, in order, and the app."""
        recorded: list[tuple] = []
        fake_app = object()
        fake_asgi = types.ModuleType("sentinel_app.asgi")
        fake_asgi.app = fake_app  # type: ignore[attr-defined]
        monkeypatch.setitem(sys.modules, "sentinel_app.asgi", fake_asgi)
        monkeypatch.setattr(cli, "native_app_paths", lambda: FAKE_PATHS)
        monkeypatch.setattr(cli, "prepare_process", lambda paths, port: recorded.append(("prepare", paths, port)))
        monkeypatch.setattr(uvicorn, "run", lambda app, **options: recorded.append(("serve", app, options)))
        return recorded, fake_app

    def test_prepares_the_process_before_serving_the_app_without_proxy_headers(
        self, fakes: tuple[list[tuple], object]
    ) -> None:
        recorded, fake_app = fakes

        cli.run_app("127.0.0.1", 8081)

        assert recorded == [
            ("prepare", FAKE_PATHS, 8081),
            ("serve", fake_app, {"host": "127.0.0.1", "port": 8081, "proxy_headers": False, "log_config": None}),
        ]


class TestMain:
    def test_runs_the_app_and_exits_zero(self, monkeypatch: pytest.MonkeyPatch) -> None:
        served: list[tuple[str, int]] = []
        monkeypatch.setattr(cli, "run_app", lambda host, port: served.append((host, port)))

        assert cli.main(["run", "app", "--port", "9001"]) == 0
        assert served == [("127.0.0.1", 9001)]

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
        def refuse(host: str, port: int) -> None:
            raise UnsupportedPlatformError("native Sentinel runs on Linux and macOS, not 'win32'")

        monkeypatch.setattr(cli, "run_app", refuse)

        assert cli.main(["run", "app"]) == 2
        assert capsys.readouterr().err == "sentinel: native Sentinel runs on Linux and macOS, not 'win32'\n"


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
