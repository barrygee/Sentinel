"""The combined main app boots, serves and shuts down: `sentinel run app` against a temporary data folder.

Every other backend test builds the app and skips its lifespan. This one runs
the real thing in a fresh interpreter, as a service manager would: the
launcher, every module's prepare and start in one process on one event loop,
its three listeners (HTTP, HTTPS with the native certificate, the loopback
service listener), a few requests, then SIGTERM and every module's stop. It
is the first boot of the combined lifespan (ADR 0009) and keeps it booting.

The request guard is off here: its classification of the combined app's
routes under the `sentinel` profile is `test_sentinel_app_guard.py`'s job.
"""

from __future__ import annotations

import os
import signal
import socket
import ssl
import subprocess
import sys
import time
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

import httpx
import pytest

STARTUP_TIMEOUT_SECONDS = 60
SHUTDOWN_TIMEOUT_SECONDS = 30
# The services `/api/app/sections` lists: those with a built UI remote.
SECTION_IDS = {"air", "space", "sea", "comms", "sdr", "sdr-manager-remote"}


@dataclass
class BootedApp:
    """A running `sentinel run app` process, its listeners' addresses, its data folder and its output file."""

    process: subprocess.Popen[bytes]
    base_url: str
    https_url: str
    service_url: str
    data_directory: Path
    output_file: Path

    @property
    def certificate_authority(self) -> Path:
        """The native CA that signed the HTTPS certificate."""
        return self.data_directory / "credentials" / "app" / "certificate-authority.pem"

    def ports(self) -> list[int]:
        return [int(url.rsplit(":", 1)[1]) for url in (self.base_url, self.https_url, self.service_url)]

    def output(self) -> str:
        return self.output_file.read_text(errors="replace")

    def stop(self) -> int:
        """SIGTERM, as systemd and launchd stop it; returns the exit code."""
        self.process.send_signal(signal.SIGTERM)
        return self.process.wait(timeout=SHUTDOWN_TIMEOUT_SECONDS)


def free_port() -> int:
    """A port nothing listens on right now."""
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def is_listening(port: int) -> bool:
    with socket.socket() as probe:
        return probe.connect_ex(("127.0.0.1", port)) == 0


def wait_until_healthy(booted_app: BootedApp) -> None:
    """Poll /health until it answers 200; fail with the process output if it exits or times out."""
    deadline = time.monotonic() + STARTUP_TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        if booted_app.process.poll() is not None:
            pytest.fail(f"sentinel run app exited with {booted_app.process.returncode}:\n{booted_app.output()}")
        try:
            if httpx.get(f"{booted_app.base_url}/health", timeout=2).status_code == 200:
                return
        except httpx.TransportError:
            pass
        time.sleep(0.25)
    booted_app.process.kill()
    pytest.fail(f"sentinel run app did not answer /health in {STARTUP_TIMEOUT_SECONDS} s:\n{booted_app.output()}")


@pytest.fixture
def boot_app(tmp_path: Path) -> Iterator:
    """Start `sentinel run app` with extra environment variables; the process is killed after the test if still up."""
    started: list[BootedApp] = []

    def start(**extra_environment: str) -> BootedApp:
        data_directory = tmp_path / "data"
        port, https_port, service_port = free_port(), free_port(), free_port()
        environment = {
            **os.environ,
            "SENTINEL_DATA_DIRECTORY": str(data_directory),
            "GUARD_ENABLED": "false",
            **extra_environment,
        }
        # The test run's own settings must not leak in: the launcher sets these.
        for inherited in ("SENTINEL_ENV_FILE", "DB_PATH", "APP_CONFIG_PATH"):
            environment.pop(inherited, None)
        output_file = tmp_path / "output.log"
        with output_file.open("wb") as output:
            process = subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "sentinel_app.cli",
                    "run",
                    "app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    str(port),
                    "--https-port",
                    str(https_port),
                    "--service-port",
                    str(service_port),
                ],
                env=environment,
                stdout=output,
                stderr=subprocess.STDOUT,
            )
        booted_app = BootedApp(
            process,
            f"http://127.0.0.1:{port}",
            f"https://localhost:{https_port}",
            f"http://127.0.0.1:{service_port}",
            data_directory,
            output_file,
        )
        started.append(booted_app)
        wait_until_healthy(booted_app)
        return booted_app

    yield start
    for booted_app in started:
        if booted_app.process.poll() is None:
            booted_app.process.kill()
            booted_app.process.wait()


def test_every_component_boots_serves_and_stops_on_sigterm(boot_app) -> None:
    booted_app = boot_app()

    sections = httpx.get(f"{booted_app.base_url}/api/app/sections", timeout=5).json()["sections"]
    assert {section["id"] for section in sections} == SECTION_IDS
    assert httpx.get(f"{booted_app.base_url}/api/app/docs", timeout=5).json() == {"deployed": True, "available": True}
    # One route of each component that has its own, answered in this one process.
    for section_path in (
        "/api/space/satellites",
        "/api/sea/status",
        "/api/comms/aprs/stations",
        "/api/air/messages",
        "/api/sdr/frequencies",
        "/api/sdr/radios",
        "/api/sdr-manager/remote/hosts",
        "/api/documentation/guides",
    ):
        assert httpx.get(f"{booted_app.base_url}{section_path}", timeout=10).status_code == 200, section_path
    assert httpx.get(f"{booted_app.base_url}/", timeout=5).headers["content-type"].startswith("text/html")

    # Everything it wrote is in the data folder, not the checkout.
    assert (booted_app.data_directory / "sentinel.db").is_file()
    assert (booted_app.data_directory / "config" / "sentinel_config.json").is_file()

    exit_code = booted_app.stop()
    output = booted_app.output()
    # uvicorn re-raises the signal once it has shut down cleanly.
    assert exit_code in (0, -signal.SIGTERM), output
    assert "Application shutdown complete" in output
    assert "Traceback" not in output


def test_each_listener_serves_its_role_and_sigterm_stops_them_all(boot_app) -> None:
    booted_app = boot_app()
    https = httpx.Client(verify=ssl.create_default_context(cafile=booted_app.certificate_authority), timeout=5)
    register_path = "/internal/registry/register"

    # The browser ports: the page and the API, never /internal.
    assert httpx.get(f"{booted_app.base_url}/api/sdr/radios", timeout=5).status_code == 200
    assert httpx.post(f"{booted_app.base_url}{register_path}", timeout=5).status_code == 404
    # HTTPS, with a certificate the native CA signed for localhost.
    assert https.get(f"{booted_app.https_url}/api/sdr/radios").status_code == 200
    assert https.post(f"{booted_app.https_url}{register_path}").status_code == 404
    # The service listener: only what local services call.
    assert httpx.get(f"{booted_app.service_url}/health", timeout=5).status_code == 200
    assert httpx.get(f"{booted_app.service_url}/api/settings", timeout=5).status_code == 200
    assert httpx.get(f"{booted_app.service_url}/api/sdr/radios", timeout=5).status_code == 404
    # The same /internal route reaches the app here (and refuses the empty body).
    assert httpx.post(f"{booted_app.service_url}{register_path}", timeout=5).status_code == 422
    https.close()

    # An open SSE stream must not hold up the stop: the wake chain and the
    # coordinator stop every listener.
    with httpx.stream("GET", f"{booted_app.base_url}/api/air/messages/stream", timeout=10) as stream:
        assert stream.status_code == 200
        exit_code = booted_app.stop()

    output = booted_app.output()
    assert exit_code in (0, -signal.SIGTERM), output
    assert output.count("Application shutdown complete") == 1
    assert "Traceback" not in output
    assert not any(is_listening(port) for port in booted_app.ports())


def test_without_openssl_the_page_is_served_over_http_only(boot_app) -> None:
    # No openssl on PATH: the native credentials cannot be made.
    booted_app = boot_app(PATH="/nonexistent")

    assert httpx.get(f"{booted_app.base_url}/health", timeout=5).status_code == 200
    assert httpx.get(f"{booted_app.service_url}/health", timeout=5).status_code == 200
    https_port = booted_app.ports()[1]
    assert not is_listening(https_port)
    assert "HTTPS is off" in booted_app.output()
    assert booted_app.stop() in (0, -signal.SIGTERM)
    assert "Traceback" not in booted_app.output()


def test_core_alone_boots_with_no_section(boot_app) -> None:
    booted_app = boot_app(SENTINEL_COMPONENTS="core")

    assert httpx.get(f"{booted_app.base_url}/api/app/sections", timeout=5).json() == {"sections": []}
    assert httpx.get(f"{booted_app.base_url}/api/app/docs", timeout=5).json()["deployed"] is False
    assert booted_app.stop() in (0, -signal.SIGTERM)
    assert "Traceback" not in booted_app.output()


def test_sdr_manager_only_mode_boots_core_and_the_docs(boot_app) -> None:
    booted_app = boot_app(SENTINEL_MODE="sdr-manager-local-only")

    assert httpx.get(f"{booted_app.base_url}/api/app/sections", timeout=5).json() == {"sections": []}
    assert httpx.get(f"{booted_app.base_url}/api/app/docs", timeout=5).json()["deployed"] is True
    assert booted_app.stop() in (0, -signal.SIGTERM)
    assert "Traceback" not in booted_app.output()
