"""Running a decoder natively (`sentinel_app.decoders`): its environment, and the exec into its entrypoint.

The exec is replaced, except in `TestRealLaunch`, which runs `sentinel run
decoder` in a fresh interpreter with no hub to reach.
"""

from __future__ import annotations

import os
import signal
import socket
import stat
import subprocess
import sys
import tempfile
import time
from collections.abc import Mapping
from pathlib import Path

import httpx
import pytest
from backend.platform.service_access import DECODER_ACCESS
from backend.scripts.native_credentials import NativeCredentialPaths

from sentinel_app import decoders
from sentinel_app.decoders import (
    DECODER_PROGRAMS,
    HUB_URL,
    UnknownDecoderError,
    decoder_credentials_file,
    decoder_environment,
    fixed_decoder_environment,
    make_adsb_json_directory,
    run_decoder,
)
from sentinel_app.launcher import find_checkout
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_units.layout import DECODER_KINDS

CHECKOUT = Path("/opt/sentinel")
DATA = Path("/var/lib/sentinel")
PATHS = NativeAppPaths(env_file=Path("/etc/sentinel/sentinel.env"), data_directory=DATA, log_directory=None)
JSON_DIRECTORY = Path("/tmp/sentinel-adsb-x/data")
REAL_CHECKOUT = find_checkout()


def environment_for(
    kind: str, env_values: Mapping[str, str] | None = None, inherited: Mapping[str, str] | None = None
) -> dict[str, str]:
    return decoder_environment(
        kind, PATHS, CHECKOUT, env_values or {}, inherited or {}, adsb_json_directory=JSON_DIRECTORY
    )


class TestPrograms:
    def test_every_kind_the_service_units_enable(self) -> None:
        assert tuple(DECODER_PROGRAMS) == DECODER_KINDS

    @pytest.mark.parametrize("kind", DECODER_KINDS)
    def test_each_entrypoint_is_in_the_checkout(self, kind: str) -> None:
        assert (REAL_CHECKOUT / DECODER_PROGRAMS[kind].entrypoint).is_file()

    def test_the_kinds_with_a_credential_are_the_decoder_callers(self) -> None:
        with_credential = {f"{kind}-decoder" for kind, program in DECODER_PROGRAMS.items() if program.has_credential}

        assert with_credential == set(DECODER_ACCESS)

    def test_an_unknown_kind_is_refused(self) -> None:
        with pytest.raises(UnknownDecoderError, match="unknown decoder kind 'morse'"):
            decoders.decoder_program("morse")


class TestCredentialsFile:
    @pytest.mark.parametrize("kind", ["voice", "aprs", "ais", "stub"])
    def test_is_where_native_credentials_writes_it(self, kind: str) -> None:
        written = NativeCredentialPaths(DATA / "credentials").http_credentials_file(f"{kind}-decoder")

        assert decoder_credentials_file(PATHS, kind) == written


class TestFixedEnvironment:
    @pytest.mark.parametrize("kind", ["voice", "aprs", "ais", "stub"])
    def test_hub_decoders_reach_the_apps_web_listener_with_their_own_credential(self, kind: str) -> None:
        environment = fixed_decoder_environment(kind, PATHS, CHECKOUT)

        assert environment["SENTINEL_GATEWAY_URL"] == HUB_URL == "http://127.0.0.1:8080"
        assert environment["DECODER_CREDENTIALS_FILE"] == str(
            DATA / "credentials" / f"{kind}-decoder" / "http-credentials.json"
        )
        assert environment["PYTHONUNBUFFERED"] == "1"

    @pytest.mark.parametrize("kind", ["aprs", "ais"])
    def test_direwolf_decoders_read_their_config_from_the_checkout(self, kind: str) -> None:
        environment = fixed_decoder_environment(kind, PATHS, CHECKOUT)

        assert environment["DIREWOLF_CONFIG"] == f"/opt/sentinel/decoder/{kind}/direwolf.conf"

    @pytest.mark.parametrize("kind", ["aprs", "ais"])
    def test_the_direwolf_configs_exist(self, kind: str) -> None:
        assert Path(fixed_decoder_environment(kind, PATHS, REAL_CHECKOUT)["DIREWOLF_CONFIG"]).is_file()

    def test_aprs_finds_the_shared_packet_parser(self) -> None:
        python_path = Path(fixed_decoder_environment("aprs", PATHS, REAL_CHECKOUT)["PYTHONPATH"])

        assert (python_path / "aprs_packet" / "parser.py").is_file()

    def test_only_aprs_gets_a_python_path(self) -> None:
        assert [kind for kind in DECODER_KINDS if "PYTHONPATH" in environment_for(kind)] == ["aprs"]

    def test_the_stub_listens_on_its_compose_pcm_port(self) -> None:
        assert fixed_decoder_environment("stub", PATHS, CHECKOUT)["PCM_PORT"] == "7370"

    def test_adsb_polls_airs_config_and_serves_on_loopback_8090(self) -> None:
        environment = fixed_decoder_environment("adsb", PATHS, CHECKOUT, JSON_DIRECTORY)

        assert environment == {
            "PYTHONUNBUFFERED": "1",
            "CONFIG_URL": "http://127.0.0.1:8080/api/sdr/adsb/config",
            "JSON_DIR": str(JSON_DIRECTORY),
            "HTTP_HOST": "127.0.0.1",
            "HTTP_PORT": "8090",
        }

    def test_adsb_needs_a_json_folder(self) -> None:
        with pytest.raises(ValueError, match="aircraft.json"):
            fixed_decoder_environment("adsb", PATHS, CHECKOUT)


class TestEnvironmentLayers:
    def test_only_the_decoders_own_tuning_variables_come_from_sentinel_env(self) -> None:
        env_values = {"APRS_EXTRA_ARGS": "-d p", "AIS_EXTRA_ARGS": "-q d", "AISSTREAM_API_KEY": "secret"}

        environment = environment_for("aprs", env_values)

        assert environment["APRS_EXTRA_ARGS"] == "-d p"
        assert "AIS_EXTRA_ARGS" not in environment
        assert "AISSTREAM_API_KEY" not in environment

    def test_a_blank_tuning_variable_is_left_out(self) -> None:
        assert "DSD_EXTRA_ARGS" not in environment_for("voice", {"DSD_EXTRA_ARGS": "  "})

    def test_adsb_reads_its_source_under_the_compose_names(self) -> None:
        env_values = {
            "SENTINEL_ADSB_RTL_TCP_HOST": "192.168.1.20",
            "SENTINEL_ADSB_RTL_TCP_PORT": "2346",
            "SENTINEL_ADSB_SDR_MANAGER_API": "https://192.168.1.20:8000/api",
            "READSB_EXTRA_ARGS": "--gain 40",
        }

        environment = environment_for("adsb", env_values)

        assert environment["RTL_TCP_HOST"] == "192.168.1.20"
        assert environment["RTL_TCP_PORT"] == "2346"
        assert environment["SDR_MANAGER_API_BASE"] == "https://192.168.1.20:8000/api"
        assert environment["READSB_EXTRA_ARGS"] == "--gain 40"
        assert "SENTINEL_ADSB_RTL_TCP_HOST" not in environment

    def test_a_stale_docker_value_in_sentinel_env_does_not_win(self) -> None:
        stale = {"SENTINEL_GATEWAY_URL": "http://gateway:8080", "DIREWOLF_CONFIG": "/app/direwolf.conf"}

        environment = environment_for("ais", stale)

        assert environment["SENTINEL_GATEWAY_URL"] == HUB_URL
        assert environment["DIREWOLF_CONFIG"] == "/opt/sentinel/decoder/ais/direwolf.conf"

    def test_the_real_environment_wins_over_everything(self) -> None:
        inherited = {"PATH": "/opt/sentinel/.native/bin:/usr/bin", "SENTINEL_GATEWAY_URL": "http://127.0.0.1:9000"}

        environment = environment_for("voice", {"DSD_EXTRA_ARGS": "-fa"}, inherited)

        assert environment["PATH"] == "/opt/sentinel/.native/bin:/usr/bin"
        assert environment["SENTINEL_GATEWAY_URL"] == "http://127.0.0.1:9000"
        assert environment["DSD_EXTRA_ARGS"] == "-fa"


class TestAdsbJsonDirectory:
    def test_is_a_data_folder_inside_a_new_private_temporary_folder(self) -> None:
        json_directory = make_adsb_json_directory()
        try:
            served = json_directory.parent

            assert json_directory.name == "data" and json_directory.is_dir()
            assert served.parent == Path(tempfile.gettempdir())
            assert served.name.startswith("sentinel-adsb-")
            assert stat.S_IMODE(served.stat().st_mode) == 0o700
        finally:
            json_directory.rmdir()
            json_directory.parent.rmdir()

    def test_each_start_gets_its_own(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))

        assert make_adsb_json_directory() != make_adsb_json_directory()


class TestRunDecoder:
    def test_execs_the_entrypoint_with_this_python_and_the_decoder_environment(self, tmp_path: Path) -> None:
        paths = NativeAppPaths(env_file=tmp_path / "sentinel.env", data_directory=tmp_path, log_directory=None)
        paths.env_file.write_text("APRS_EXTRA_ARGS=-d p\nNATS_URL=nats://nats:4222\n")
        executed: list[tuple[str, list[str], Mapping[str, str]]] = []

        run_decoder(
            "aprs", paths, CHECKOUT, inherited={"PATH": "/usr/bin"}, execute=lambda *call: executed.append(call)
        )

        [(program, arguments, environment)] = executed
        assert program == sys.executable
        assert arguments == [sys.executable, "-u", "/opt/sentinel/decoder/aprs/entrypoint.py"]
        assert environment == {
            "APRS_EXTRA_ARGS": "-d p",
            "PYTHONUNBUFFERED": "1",
            "SENTINEL_GATEWAY_URL": HUB_URL,
            "DECODER_CREDENTIALS_FILE": str(tmp_path / "credentials/aprs-decoder/http-credentials.json"),
            "DIREWOLF_CONFIG": "/opt/sentinel/decoder/aprs/direwolf.conf",
            "PYTHONPATH": "/opt/sentinel/services/sections/land/backend/sentinel_land",
            "PATH": "/usr/bin",
        }

    def test_adsb_gets_a_fresh_json_folder(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        paths = NativeAppPaths(env_file=tmp_path / "absent.env", data_directory=tmp_path, log_directory=None)
        monkeypatch.setattr(decoders, "make_adsb_json_directory", lambda: JSON_DIRECTORY)
        executed: list[Mapping[str, str]] = []

        run_decoder(
            "adsb", paths, CHECKOUT, inherited={}, execute=lambda _p, _a, environment: executed.append(environment)
        )

        assert executed[0]["JSON_DIR"] == str(JSON_DIRECTORY)

    def test_an_unknown_kind_execs_nothing(self, tmp_path: Path) -> None:
        paths = NativeAppPaths(env_file=tmp_path / "sentinel.env", data_directory=tmp_path, log_directory=None)

        with pytest.raises(UnknownDecoderError):
            run_decoder("morse", paths, CHECKOUT, inherited={}, execute=lambda *_call: pytest.fail("exec'd"))


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


class TestRealLaunch:
    """`sentinel run decoder` in a fresh interpreter, as the service manager runs it, with no hub to reach."""

    def run_decoder_process(self, kind: str, data_directory: Path, **extra: str) -> subprocess.Popen[bytes]:
        environment = {**os.environ, "SENTINEL_DATA_DIRECTORY": str(data_directory), **extra}
        return subprocess.Popen(
            [sys.executable, "-m", "sentinel_app.cli", "run", "decoder", kind],
            env=environment,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )

    def test_the_aprs_decoder_imports_its_parser_and_waits_for_its_credential(self, tmp_path: Path) -> None:
        # It reaches the credential check only once `aprs_packet` and aprslib have imported.
        process = self.run_decoder_process("aprs", tmp_path)
        output, _ = process.communicate(timeout=30)

        assert process.returncode == 2
        assert b"no decoder credential (DECODER_CREDENTIALS_FILE)" in output
        assert b"Traceback" not in output

    def test_the_adsb_decoder_serves_its_json_folder_on_loopback_and_stops_on_sigterm(self, tmp_path: Path) -> None:
        port = free_port()
        # The real environment wins, so the test picks a free port instead of 8090.
        # TMPDIR: its JSON folder is made inside this test's folder, not left in /tmp.
        process = self.run_decoder_process("adsb", tmp_path, HTTP_PORT=str(port), TMPDIR=str(tmp_path))
        try:
            deadline = time.monotonic() + 30
            while True:
                try:
                    response = httpx.get(f"http://127.0.0.1:{port}/", timeout=1)
                    break
                except httpx.TransportError:
                    assert process.poll() is None, process.stdout.read() if process.stdout else b""
                    assert time.monotonic() < deadline, "the ADS-B decoder never served"
                    time.sleep(0.2)

            # The JSON folder's own parent is served, so aircraft.json is at /data/ and nothing else is there.
            assert response.status_code == 200
            assert response.headers["cache-control"] == "no-store"
            assert '<a href="data/">data/</a>' in response.text
            assert response.text.count("<li>") == 1
            process.send_signal(signal.SIGTERM)
            output, _ = process.communicate(timeout=15)
            assert process.returncode == 0
            assert f"on 127.0.0.1:{port}".encode() in output
        finally:
            if process.poll() is None:
                process.kill()
                process.wait()
