"""`sentinel dev` (`sentinel_app.dev_server`) and its ASGI target (`sentinel_app.dev_asgi`).

`run_dev` is tested with the launcher, the certificate, the server and the
SDR Manager child replaced, so nothing here changes the test process's
environment or serves anything. `prepare_dev_process` runs for real against
a temporary data folder, with the working directory and `sys.path` restored
afterwards. The command was also run by hand: reload on an edit, exit 3 when
the worker is killed, SDR Manager registering over the dev listener.
"""

from __future__ import annotations

import subprocess
import sys
from collections.abc import Mapping
from pathlib import Path

import pytest
import uvicorn
from backend.core.front_door import FrontDoor, ListenerRole
from backend.platform import dev_reload

from sentinel_app import dev_server, https_certificate
from sentinel_app.native_paths import DATA_DIRECTORY_VARIABLE, NativeAppPaths


class TestDevDataDirectory:
    def test_the_option_beats_an_exported_data_directory(self, tmp_path: Path) -> None:
        chosen = dev_server.dev_data_directory(
            tmp_path / "checkout", tmp_path / "chosen", {DATA_DIRECTORY_VARIABLE: str(tmp_path / "exported")}
        )

        assert chosen == (tmp_path / "chosen").resolve()

    def test_a_relative_option_is_made_absolute(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.chdir(tmp_path)

        assert (
            dev_server.dev_data_directory(tmp_path / "checkout", Path("relative"), {})
            == (tmp_path / "relative").resolve()
        )

    def test_an_exported_data_directory_is_used_without_the_option(self, tmp_path: Path) -> None:
        chosen = dev_server.dev_data_directory(
            tmp_path / "checkout", None, {DATA_DIRECTORY_VARIABLE: f"  {tmp_path / 'exported'}  "}
        )

        assert chosen == (tmp_path / "exported").resolve()

    @pytest.mark.parametrize("environment", [{}, {DATA_DIRECTORY_VARIABLE: "   "}])
    def test_otherwise_the_checkouts_dev_data_folder(self, tmp_path: Path, environment: Mapping[str, str]) -> None:
        assert dev_server.dev_data_directory(tmp_path, None, environment) == tmp_path / ".dev-data"


class TestReloadDirectories:
    def test_watches_backend_and_services(self, tmp_path: Path) -> None:
        (tmp_path / "backend").mkdir()
        (tmp_path / "services").mkdir()

        assert dev_server.reload_directories(tmp_path) == [str(tmp_path / "backend"), str(tmp_path / "services")]

    def test_skips_a_folder_the_checkout_lacks(self, tmp_path: Path) -> None:
        (tmp_path / "services").mkdir()
        # A file of that name is not a folder to watch either.
        (tmp_path / "backend").write_text("")

        assert dev_server.reload_directories(tmp_path) == [str(tmp_path / "services")]


class TestSdrManagerEnvironment:
    def test_points_sdr_manager_at_the_dev_listener_data_folder_and_port(self, tmp_path: Path) -> None:
        environment = dev_server.sdr_manager_environment(
            {
                "HOME": "/home/dev",
                "SENTINEL_CORE_URL": "http://elsewhere:1",
                "SDR_MANAGER_LOCAL_HTTP_PORT": "1",
                DATA_DIRECTORY_VARIABLE: "/old",
            },
            tmp_path / "dev-data",
            9180,
            9000,
        )

        assert environment == {
            "HOME": "/home/dev",
            "SENTINEL_CORE_URL": "http://127.0.0.1:9180",
            "SDR_MANAGER_LOCAL_HTTP_PORT": "9000",
            DATA_DIRECTORY_VARIABLE: str(tmp_path / "dev-data"),
        }


class FakeProcess:
    """The slice of `subprocess.Popen` `stop_sdr_manager` uses, recording each call."""

    def __init__(self, *, exited: bool = False, stops_in_time: bool = True) -> None:
        self.exited = exited
        self.stops_in_time = stops_in_time
        self.calls: list[str] = []

    def poll(self) -> int | None:
        return 0 if self.exited else None

    def terminate(self) -> None:
        self.calls.append("terminate")

    def kill(self) -> None:
        self.calls.append("kill")

    def wait(self, timeout: float | None = None) -> int:
        self.calls.append(f"wait {timeout}")
        if timeout is not None and not self.stops_in_time:
            raise subprocess.TimeoutExpired("sdr-manager-local", timeout)
        return 0


class TestSdrManagerChild:
    def test_starts_sentinel_run_sdr_manager_local_with_the_given_environment(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        started: list[tuple] = []

        def fake_popen(arguments: list[str], env: dict[str, str], cwd: Path) -> object:
            started.append((arguments, env, cwd))
            return "process"

        monkeypatch.setattr(dev_server.subprocess, "Popen", fake_popen)

        assert dev_server.start_sdr_manager({"KEY": "value"}, tmp_path) == "process"
        assert started == [
            ([sys.executable, "-m", "sentinel_app.cli", "run", "sdr-manager-local"], {"KEY": "value"}, tmp_path)
        ]

    def test_an_exited_child_is_left_alone(self) -> None:
        process = FakeProcess(exited=True)

        dev_server.stop_sdr_manager(process)  # type: ignore[arg-type]

        assert process.calls == []

    def test_a_running_child_is_sent_sigterm_and_waited_for(self) -> None:
        process = FakeProcess()

        dev_server.stop_sdr_manager(process)  # type: ignore[arg-type]

        assert process.calls == ["terminate", f"wait {dev_server.SDR_MANAGER_STOP_SECONDS}"]

    def test_a_child_that_does_not_stop_in_time_is_killed(self, caplog: pytest.LogCaptureFixture) -> None:
        process = FakeProcess(stops_in_time=False)

        dev_server.stop_sdr_manager(process)  # type: ignore[arg-type]

        assert process.calls == ["terminate", f"wait {dev_server.SDR_MANAGER_STOP_SECONDS}", "kill", "wait None"]
        assert "SDR Manager did not stop within 10 s; killing it" in caplog.text

    def test_stops_a_real_child_process(self) -> None:
        process = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])

        dev_server.stop_sdr_manager(process)

        # SIGTERM, not the kill: the process ended on the signal it was sent.
        assert process.returncode == -15


class TestPrepareDevProcess:
    def test_exports_the_data_folder_and_prepares_the_native_layout_inside_it(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.chdir(tmp_path)
        monkeypatch.setattr(sys, "path", list(sys.path))
        data_directory = tmp_path / "dev-data"
        checkout = tmp_path / "checkout"
        target: dict[str, str] = {}

        dev_server.prepare_dev_process(data_directory, 9180, checkout, target)

        assert target[DATA_DIRECTORY_VARIABLE] == str(data_directory)
        # The launcher's values follow the dev folder and port, not the installed layout.
        assert target["DB_PATH"] == str(data_directory / "sentinel.db")
        assert target["CORE_INTERNAL_URL"] == "http://127.0.0.1:9180"
        assert (data_directory / "config").is_dir()
        assert Path.cwd() == data_directory
        assert sys.path[0] == str(checkout)

    def test_reads_the_dev_folders_own_sentinel_env(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.chdir(tmp_path)
        monkeypatch.setattr(sys, "path", list(sys.path))
        data_directory = tmp_path / "dev-data"
        data_directory.mkdir()
        (data_directory / "sentinel.env").write_text("SENTINEL_MODE=local-only\n")
        target: dict[str, str] = {}

        dev_server.prepare_dev_process(data_directory, 9180, tmp_path, target)

        assert target["SENTINEL_MODE"] == "local-only"


class TestServeWithReload:
    def test_serves_the_dev_target_with_the_worker_watching_reloader(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        (tmp_path / "backend").mkdir()
        (tmp_path / "services").mkdir()
        steps: list[object] = []
        monkeypatch.setattr(dev_reload, "use_worker_watching_reload", lambda: steps.append("swap"))
        monkeypatch.setattr(uvicorn, "run", lambda app, **options: steps.append((app, options)))

        assert dev_server.serve_with_reload("127.0.0.1", 9180, tmp_path) == 0
        assert steps == [
            "swap",
            (
                "sentinel_app.dev_asgi:app",
                {
                    "host": "127.0.0.1",
                    "port": 9180,
                    "reload": True,
                    "reload_dirs": [str(tmp_path / "backend"), str(tmp_path / "services")],
                    "proxy_headers": False,
                    "log_config": None,
                },
            ),
        ]


FAKE_PATHS = NativeAppPaths(env_file=Path("/d/sentinel.env"), data_directory=Path("/d"), log_directory=None)


class TestRunDev:
    @pytest.fixture
    def recorded(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> list[tuple]:
        """Every step `run_dev` takes, with each replaced by a recorder."""
        steps: list[tuple] = []
        monkeypatch.setattr(dev_server, "find_checkout", lambda: tmp_path)
        monkeypatch.setattr(dev_server.logging, "basicConfig", lambda **options: None)

        def fake_prepare(data_directory: Path, port: int, checkout: Path) -> None:
            # The real one exports values: the SDR Manager child must not get them.
            monkeypatch.setenv("DB_PATH", "/d/sentinel.db")
            steps.append(("prepare", data_directory, port, checkout))

        monkeypatch.delenv("DB_PATH", raising=False)
        monkeypatch.delenv(DATA_DIRECTORY_VARIABLE, raising=False)
        monkeypatch.setattr(dev_server, "prepare_dev_process", fake_prepare)
        monkeypatch.setattr(dev_server, "native_app_paths", lambda: FAKE_PATHS)
        monkeypatch.setattr(
            https_certificate, "ensure_app_certificate", lambda directory: steps.append(("certificate", directory))
        )
        monkeypatch.setattr(
            dev_server,
            "start_sdr_manager",
            lambda environment, checkout: steps.append(("start", dict(environment), checkout)) or "child",
        )
        monkeypatch.setattr(dev_server, "stop_sdr_manager", lambda process: steps.append(("stop", process)))
        monkeypatch.setattr(
            dev_server, "serve_with_reload", lambda host, port, checkout: steps.append(("serve", host, port)) or 0
        )
        return steps

    def test_prepares_makes_the_credentials_then_serves(self, tmp_path: Path, recorded: list[tuple]) -> None:
        assert dev_server.run_dev("127.0.0.1", 9180, None, False, 9000) == 0

        assert recorded == [
            ("prepare", tmp_path / ".dev-data", 9180, tmp_path),
            ("certificate", Path("/d/credentials")),
            ("serve", "127.0.0.1", 9180),
        ]

    def test_with_local_sdrs_starts_sdr_manager_with_the_launch_environment_and_stops_it(
        self, tmp_path: Path, recorded: list[tuple]
    ) -> None:
        assert dev_server.run_dev("127.0.0.1", 9180, tmp_path / "chosen", True, 9000) == 0

        assert [step[0] for step in recorded] == ["prepare", "certificate", "start", "serve", "stop"]
        start = recorded[2]
        environment = start[1]
        assert "DB_PATH" not in environment
        assert environment[DATA_DIRECTORY_VARIABLE] == str((tmp_path / "chosen").resolve())
        assert environment["SENTINEL_CORE_URL"] == "http://127.0.0.1:9180"
        assert environment["SDR_MANAGER_LOCAL_HTTP_PORT"] == "9000"
        assert start[2] == tmp_path
        assert recorded[-1] == ("stop", "child")

    def test_sdr_manager_is_stopped_when_the_server_fails(
        self, recorded: list[tuple], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def crash(host: str, port: int, checkout: Path) -> int:
            raise KeyboardInterrupt

        monkeypatch.setattr(dev_server, "serve_with_reload", crash)

        with pytest.raises(KeyboardInterrupt):
            dev_server.run_dev("127.0.0.1", 9180, None, True, 9000)

        assert recorded[-1] == ("stop", "child")


class TestDevAsgiTarget:
    def test_wraps_the_main_app_in_a_dev_role_front_door(self, monkeypatch: pytest.MonkeyPatch) -> None:
        main_app = object()
        fake_asgi = type(sys)("sentinel_app.asgi")
        fake_asgi.app = main_app  # type: ignore[attr-defined]
        monkeypatch.setitem(sys.modules, "sentinel_app.asgi", fake_asgi)
        # A fresh import, removed again afterwards, so no other test sees this app.
        monkeypatch.delitem(sys.modules, "sentinel_app.dev_asgi", raising=False)

        import sentinel_app.dev_asgi as dev_asgi

        monkeypatch.delitem(sys.modules, "sentinel_app.dev_asgi")
        assert isinstance(dev_asgi.app, FrontDoor)
        assert dev_asgi.app.app is main_app
        assert dev_asgi.app.role is ListenerRole.DEV
