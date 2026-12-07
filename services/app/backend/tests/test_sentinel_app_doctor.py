"""`sentinel doctor` (`sentinel_app.doctor`).

Every probe is injected: HTTP answers by URL, ports, the search path, the
service manager, the clock and the certificate reader; the folders are real
temporary ones. SDR Manager's own checks run against a context whose probes
are faked the same way (their logic has its own tests in sdr-manager-local).
"""

from __future__ import annotations

import os
import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx
import pytest
from sentinel_sdr_manager_local.adapters.ctypes_rtlsdr import RtlSdrLibraryUnavailableError
from sentinel_sdr_manager_local.native import native_paths as sdr_manager_native_paths
from sentinel_sdr_manager_local.native_checks import CheckContext, CheckResult

from sentinel_app import doctor as doctor_module
from sentinel_app.doctor import (
    APP_HEALTH_URL,
    DOCTOR_CHECKS,
    LIBRTLSDR_FIX,
    REPAIR_CREDENTIALS_FIX,
    SDR_MANAGER_FIX,
    DoctorContext,
    build_doctor_context,
    check_app,
    check_app_certificate,
    check_app_credentials,
    check_checkout,
    check_decoders,
    check_loop_lag,
    check_platform,
    check_services,
    doctor,
    port_check,
)
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_control.control import ProcessStatus

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
HEALTH = {"status": "ok", "loop_lag": {"p95_ms": 2.5, "max_ms": 9.0, "samples": 600}}


class FakeControl:
    def __init__(
        self, installed: bool = True, statuses: list[ProcessStatus] | None = None, decoders: list[str] | None = None
    ) -> None:
        self.installed = installed
        self.status_list = statuses if statuses is not None else [ProcessStatus("sentinel-app.service", True, "active")]
        self.decoders = decoders or []

    def is_installed(self) -> bool:
        return self.installed

    def statuses(self) -> list[ProcessStatus]:
        return self.status_list

    def enabled_decoder_kinds(self) -> list[str]:
        return self.decoders


class FakeHttp:
    """Answers each URL from `answers`; anything else is (0, None), nothing listening."""

    def __init__(self, answers: dict[str, tuple[int, Any]] | None = None) -> None:
        self.answers = answers or {}
        self.calls: list[tuple[str, Path | None]] = []

    def __call__(self, url: str, authority: Path | None) -> tuple[int, Any]:
        self.calls.append((url, authority))
        return self.answers.get(url, (0, None))


class FakeLibrary:
    loaded_from = "/opt/sentinel/.native/lib/librtlsdr.so"


def make_checkout(root: Path) -> Path:
    checkout = root / "checkout"
    (checkout / "backend" / ".venv" / "bin").mkdir(parents=True, exist_ok=True)
    (checkout / "backend" / "pyproject.toml").write_text("[project]\n")
    (checkout / "backend" / ".venv" / "bin" / "sentinel").write_text("")
    return checkout


def sdr_manager_context(root: Path, checkout: Path, **overrides: Any) -> CheckContext:
    options: dict[str, Any] = {
        "platform": "linux",
        "load_library": lambda path: FakeLibrary(),
        "http_get": lambda url, authority: 200,
        "port_free": lambda host, port: True,
    }
    options.update(overrides)
    paths = sdr_manager_native_paths(root / "home", checkout, environment={}, platform_name="darwin")
    return CheckContext(paths, root / "home", **options)


def make_context(tmp_path: Path, **overrides: Any) -> DoctorContext:
    checkout = make_checkout(tmp_path)
    paths = NativeAppPaths(tmp_path / "sentinel.env", tmp_path / "data", None)
    options: dict[str, Any] = {
        "paths": paths,
        "checkout": checkout,
        "control": FakeControl(),
        "sdr_manager": sdr_manager_context(tmp_path, checkout),
        "find_program": lambda name: f"/usr/bin/{name}",
        "platform": "darwin",
        "http_json": FakeHttp({APP_HEALTH_URL: (200, HEALTH)}),
        "port_free": lambda address, port: True,
        "now": lambda: NOW,
        "certificate_expiry": lambda path: NOW + timedelta(days=400),
    }
    options.update(overrides)
    return DoctorContext(**options)


def write_app_credentials(paths: NativeAppPaths, *decoder_kinds: str) -> None:
    credentials = paths.credentials_directory
    files = [
        "app/http-credentials.json",
        "app/accepted-callers.json",
        "app/certificate-authority.pem",
        "app/certificate.pem",
        "app/private-key.pem",
        "sdr-manager-remote/http-credentials.json",
        *(f"{kind}-decoder/http-credentials.json" for kind in decoder_kinds),
    ]
    for name in files:
        (credentials / name).parent.mkdir(parents=True, exist_ok=True)
        (credentials / name).write_text("x")
    credentials.chmod(0o700)


class TestAppHealth:
    def test_is_the_body_of_a_200_and_asked_once(self, tmp_path: Path) -> None:
        http = FakeHttp({APP_HEALTH_URL: (200, HEALTH)})
        context = make_context(tmp_path, http_json=http)

        assert context.app_health == HEALTH
        assert context.app_health == HEALTH
        assert http.calls == [(APP_HEALTH_URL, None)]

    @pytest.mark.parametrize("answer", [(503, {"status": "starting"}), (200, None), (200, ["not", "a", "dict"])])
    def test_anything_but_a_json_object_with_200_is_none(self, tmp_path: Path, answer: tuple[int, Any]) -> None:
        assert make_context(tmp_path, http_json=FakeHttp({APP_HEALTH_URL: answer})).app_health is None


class TestPlatform:
    @pytest.mark.parametrize(("platform", "detail"), [("linux", "Linux"), ("darwin", "a Mac")])
    def test_linux_and_macos(self, tmp_path: Path, platform: str, detail: str) -> None:
        assert check_platform(make_context(tmp_path, platform=platform)) == CheckResult("This computer", "ok", detail)

    def test_anything_else_is_a_problem(self, tmp_path: Path) -> None:
        result = check_platform(make_context(tmp_path, platform="win32"))

        assert result.outcome == "problem"
        assert "Linux and macOS only" in result.detail


class TestCheckout:
    def test_complete_checkout(self, tmp_path: Path) -> None:
        context = make_context(tmp_path)

        assert check_checkout(context) == CheckResult("Checkout", "ok", str(context.checkout))

    def test_not_a_checkout(self, tmp_path: Path) -> None:
        context = make_context(tmp_path)
        (context.checkout / "backend" / "pyproject.toml").unlink()

        result = check_checkout(context)

        assert result.outcome == "problem"
        assert "is not a readable Sentinel checkout" in result.detail

    def test_no_venv_points_at_uv_sync(self, tmp_path: Path) -> None:
        context = make_context(tmp_path)
        (context.checkout / "backend" / ".venv" / "bin" / "sentinel").unlink()

        result = check_checkout(context)

        assert result.outcome == "problem"
        assert result.fix == f"Run `uv sync --project backend` in {context.checkout}"

    def test_on_linux_a_closed_folder_above_the_checkout_is_named(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, platform="linux")
        tmp_path.chmod(0o700)
        try:
            result = check_checkout(context)
        finally:
            tmp_path.chmod(0o755)

        assert result.outcome == "problem"
        assert f"{tmp_path} is closed to other users" in result.detail
        assert result.fix.startswith(f"Run: sudo chmod o+x {tmp_path}")

    def test_on_linux_a_closed_folder_above_the_venvs_python_is_named(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        # pytest's own folders above tmp_path are private (0700), so only folders inside it count here.
        real_closed_folders = doctor_module._closed_folders
        monkeypatch.setattr(
            doctor_module,
            "_closed_folders",
            lambda path: [folder for folder in real_closed_folders(path) if folder.is_relative_to(tmp_path)],
        )
        tmp_path.chmod(0o755)
        context = make_context(tmp_path, platform="linux")
        private_python = tmp_path / "private-home" / "python3.12"
        private_python.parent.mkdir()
        private_python.write_text("")
        (context.checkout / "backend" / ".venv" / "bin" / "python").symlink_to(private_python)
        assert check_checkout(context).outcome == "ok"
        (tmp_path / "private-home").chmod(0o700)
        try:
            result = check_checkout(context)
        finally:
            (tmp_path / "private-home").chmod(0o755)

        assert result.outcome == "problem"
        assert f"can't reach {private_python}" in result.detail

    def test_on_macos_folder_modes_are_not_checked(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, platform="darwin")
        tmp_path.chmod(0o700)
        try:
            assert check_checkout(context).outcome == "ok"
        finally:
            tmp_path.chmod(0o755)


class TestServices:
    def test_not_installed(self, tmp_path: Path) -> None:
        result = check_services(make_context(tmp_path, control=FakeControl(installed=False)))

        assert (result.outcome, result.detail) == ("problem", "not installed")
        assert "sentinel install" in result.fix

    def test_every_process_running(self, tmp_path: Path) -> None:
        statuses = [ProcessStatus("a", True, "active"), ProcessStatus("b", True, "active")]

        assert check_services(make_context(tmp_path, control=FakeControl(statuses=statuses))) == CheckResult(
            "Services", "ok", "2 running"
        )

    def test_names_each_stopped_process_with_its_state(self, tmp_path: Path) -> None:
        statuses = [
            ProcessStatus("sentinel-app.service", True, "active"),
            ProcessStatus("sentinel-decoder@aprs.service", False, "failed"),
            ProcessStatus("sentinel-sdr-manager-local.service", False, "activating"),
        ]

        result = check_services(make_context(tmp_path, control=FakeControl(statuses=statuses)))

        assert result.outcome == "problem"
        assert result.detail == (
            "not running: sentinel-decoder@aprs.service (failed), sentinel-sdr-manager-local.service (activating)"
        )


class TestApp:
    def test_answering(self, tmp_path: Path) -> None:
        assert check_app(make_context(tmp_path)).outcome == "ok"

    def test_not_answering(self, tmp_path: Path) -> None:
        result = check_app(make_context(tmp_path, http_json=FakeHttp()))

        assert result.outcome == "problem"
        assert APP_HEALTH_URL in result.detail
        assert "sentinel start" in result.fix


class TestPorts:
    def test_a_port_answering_as_sentinel_is_ok(self, tmp_path: Path) -> None:
        http = FakeHttp({APP_HEALTH_URL: (200, HEALTH), "http://127.0.0.1:8080/health": (200, HEALTH)})

        result = port_check("web page", "0.0.0.0", 8080)(make_context(tmp_path, http_json=http))

        assert result == CheckResult("Port 8080 (web page)", "ok", "used by Sentinel")

    def test_https_is_asked_with_this_installs_certificate_authority(self, tmp_path: Path) -> None:
        http = FakeHttp({"https://127.0.0.1:8444/health": (200, HEALTH)})
        context = make_context(tmp_path, http_json=http)

        assert port_check("HTTPS", "0.0.0.0", 8444, "https")(context).detail == "used by Sentinel"
        assert http.calls[0] == (
            "https://127.0.0.1:8444/health",
            context.paths.credentials_directory / "app" / "certificate-authority.pem",
        )

    def test_another_server_on_the_port_is_a_problem_even_while_the_app_runs(self, tmp_path: Path) -> None:
        # The app answers on 8081 but something else holds 8080 (its /health has no loop lag).
        http = FakeHttp({APP_HEALTH_URL: (200, HEALTH), "http://127.0.0.1:8080/health": (200, {"status": "ok"})})
        context = make_context(tmp_path, http_json=http, port_free=lambda address, port: False)

        result = port_check("web page", "0.0.0.0", 8080)(context)

        assert result.outcome == "problem"
        assert "used by another app" in result.detail
        assert "lsof -nP -iTCP:8080" in result.fix

    def test_free_with_the_app_stopped_is_ok(self, tmp_path: Path) -> None:
        checked: list[tuple[str, int]] = []
        context = make_context(
            tmp_path, http_json=FakeHttp(), port_free=lambda address, port: checked.append((address, port)) or True
        )

        assert port_check("decoders", "127.0.0.1", 8081)(context) == CheckResult("Port 8081 (decoders)", "ok", "free")
        assert checked == [("127.0.0.1", 8081)]

    def test_free_while_the_app_runs_is_a_warning(self, tmp_path: Path) -> None:
        result = port_check("HTTPS", "0.0.0.0", 8444, "https")(make_context(tmp_path))

        assert result.outcome == "warning"
        assert "isn't listening here" in result.detail

    def test_each_port_check_has_its_own_name(self) -> None:
        assert port_check("web page", "0.0.0.0", 8080).__name__ == "check_port_8080"


class TestLoopLag:
    def test_low_lag_is_ok_with_the_numbers(self, tmp_path: Path) -> None:
        assert check_loop_lag(make_context(tmp_path)) == CheckResult(
            "Event-loop lag", "ok", "p95 2.5 ms, max 9.0 ms over the last 600 samples"
        )

    def test_high_p95_is_a_warning(self, tmp_path: Path) -> None:
        busy = {"loop_lag": {"p95_ms": 250.0, "max_ms": 900.0, "samples": 600}}

        result = check_loop_lag(make_context(tmp_path, http_json=FakeHttp({APP_HEALTH_URL: (200, busy)})))

        assert result.outcome == "warning"
        assert "something is holding up the app" in result.detail

    def test_exactly_the_threshold_is_still_ok(self, tmp_path: Path) -> None:
        edge = {"loop_lag": {"p95_ms": 100.0, "max_ms": 100.0, "samples": 3}}

        assert check_loop_lag(make_context(tmp_path, http_json=FakeHttp({APP_HEALTH_URL: (200, edge)}))).outcome == "ok"

    @pytest.mark.parametrize(
        "body", [{"status": "ok"}, {"loop_lag": {"p95_ms": None, "max_ms": None, "samples": 0}}, {"loop_lag": None}]
    )
    def test_no_samples_or_no_lag_field_is_unknown(self, tmp_path: Path, body: dict[str, Any]) -> None:
        result = check_loop_lag(make_context(tmp_path, http_json=FakeHttp({APP_HEALTH_URL: (200, body)})))

        assert (result.outcome, result.detail.split(":")[0]) == ("warning", "unknown")

    def test_app_not_answering_is_unknown(self, tmp_path: Path) -> None:
        assert check_loop_lag(make_context(tmp_path, http_json=FakeHttp())).outcome == "warning"


class TestAppCredentials:
    def test_every_file_present_and_private(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, control=FakeControl(decoders=["aprs", "adsb"]))
        write_app_credentials(context.paths, "aprs")

        assert check_app_credentials(context) == CheckResult(
            "Credentials", "ok", str(context.paths.credentials_directory)
        )

    def test_names_each_missing_file_including_an_enabled_decoders(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, control=FakeControl(decoders=["voice", "adsb"]))
        write_app_credentials(context.paths)
        (context.paths.credentials_directory / "app" / "accepted-callers.json").unlink()

        result = check_app_credentials(context)

        assert result.outcome == "problem"
        assert result.detail.endswith(": app/accepted-callers.json, voice-decoder/http-credentials.json")
        assert result.fix == REPAIR_CREDENTIALS_FIX

    def test_not_installed_asks_for_no_decoder_files(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, control=FakeControl(installed=False, decoders=["voice"]))
        write_app_credentials(context.paths)

        assert check_app_credentials(context).outcome == "ok"

    def test_a_folder_others_can_read_is_a_warning(self, tmp_path: Path) -> None:
        context = make_context(tmp_path)
        write_app_credentials(context.paths)
        context.paths.credentials_directory.chmod(0o750)

        result = check_app_credentials(context)

        assert result.outcome == "warning"
        assert result.fix == f"Run: chmod 700 {context.paths.credentials_directory}"


class TestAppCertificate:
    def test_valid(self, tmp_path: Path) -> None:
        context = make_context(tmp_path)
        write_app_credentials(context.paths)

        assert check_app_certificate(context) == CheckResult("HTTPS certificate", "ok", "valid until 2028-01-11")

    def test_missing_key_means_http_only(self, tmp_path: Path) -> None:
        context = make_context(tmp_path)
        write_app_credentials(context.paths)
        (context.paths.credentials_directory / "app" / "private-key.pem").unlink()

        result = check_app_certificate(context)

        assert result.outcome == "problem"
        assert "served over HTTP only" in result.detail

    @pytest.mark.parametrize(
        "failure", [subprocess.CalledProcessError(1, ["openssl"]), ValueError("bad date"), IndexError("no =")]
    )
    def test_unreadable_certificate(self, tmp_path: Path, failure: Exception) -> None:
        def unreadable(path: Path) -> datetime:
            raise failure

        context = make_context(tmp_path, certificate_expiry=unreadable)
        write_app_credentials(context.paths)

        result = check_app_certificate(context)

        assert result.outcome == "problem"
        assert "is not a certificate" in result.detail

    def test_expired(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, certificate_expiry=lambda path: NOW - timedelta(days=1))
        write_app_credentials(context.paths)

        result = check_app_certificate(context)

        assert (result.outcome, result.detail) == ("problem", "expired on 2026-12-06")

    def test_expiring_within_the_renewal_window_is_a_warning(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, certificate_expiry=lambda path: NOW + timedelta(days=29, hours=1))
        write_app_credentials(context.paths)

        result = check_app_certificate(context)

        assert (result.outcome, result.detail) == ("warning", "valid until 2027-01-05 (29 days)")

    def test_exactly_the_renewal_window_is_ok(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, certificate_expiry=lambda path: NOW + timedelta(days=30))
        write_app_credentials(context.paths)

        assert check_app_certificate(context).outcome == "ok"


class TestDecoders:
    def test_none_enabled(self, tmp_path: Path) -> None:
        result = check_decoders(make_context(tmp_path))

        assert result.outcome == "ok"
        assert "none enabled" in result.detail

    def test_not_installed_counts_as_none_enabled(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, control=FakeControl(installed=False, decoders=["aprs"]))

        assert "none enabled" in check_decoders(context).detail

    def test_every_program_found(self, tmp_path: Path) -> None:
        context = make_context(tmp_path, control=FakeControl(decoders=["aprs", "adsb"]))

        assert check_decoders(context) == CheckResult("Decoders", "ok", "aprs, adsb: every program found")

    def test_missing_programs_are_listed_with_each_fix_once(self, tmp_path: Path) -> None:
        context = make_context(
            tmp_path,
            control=FakeControl(decoders=["aprs", "ais", "adsb"]),
            find_program=lambda name: "/usr/bin/socat" if name == "socat" else None,
        )

        result = check_decoders(context)

        assert result.outcome == "problem"
        assert result.detail == "aprs needs direwolf; ais needs direwolf; adsb needs readsb"
        assert result.fix == (
            "Get them: scripts/install/decoders/build-direwolf.sh; scripts/install/decoders/build-readsb.sh"
        )


class TestSdrManagerChecks:
    def run(self, context: DoctorContext, name: str) -> CheckResult:
        (check,) = [check for check in DOCTOR_CHECKS if check.__name__ == name]
        return check(context)

    def test_a_passing_check_is_passed_on_as_it_is(self, tmp_path: Path) -> None:
        result = self.run(make_context(tmp_path), "check_api")

        assert result == CheckResult("SDR Manager", "ok", "answering on port 8000")

    def test_a_failing_checks_fix_names_sentinel_commands(self, tmp_path: Path) -> None:
        checkout = make_checkout(tmp_path)
        context = make_context(
            tmp_path, sdr_manager=sdr_manager_context(tmp_path, checkout, http_get=lambda url, authority: 0)
        )

        result = self.run(context, "check_api")

        assert (result.outcome, result.fix) == ("problem", SDR_MANAGER_FIX)
        assert "sdr-manager-local install" not in result.fix

    def test_librtlsdr_missing_points_at_the_build_script(self, tmp_path: Path) -> None:
        def no_library(path: str | None) -> FakeLibrary:
            raise RtlSdrLibraryUnavailableError("no librtlsdr")

        checkout = make_checkout(tmp_path)
        context = make_context(tmp_path, sdr_manager=sdr_manager_context(tmp_path, checkout, load_library=no_library))

        assert self.run(context, "check_library").fix == LIBRTLSDR_FIX
        assert self.run(context, "check_library_version").fix == LIBRTLSDR_FIX

    def test_missing_sign_in_files_point_at_a_restart(self, tmp_path: Path) -> None:
        result = self.run(make_context(tmp_path), "check_credentials")

        assert (result.outcome, result.fix) == ("problem", REPAIR_CREDENTIALS_FIX)

    def test_the_checks_keep_sdr_managers_names(self) -> None:
        names = [check.__name__ for check in DOCTOR_CHECKS]

        assert names[-6:] == [
            "check_certificate",
            "check_api",
            "check_credentials",
            "check_library",
            "check_library_version",
            "check_decoders",
        ]


class TestDoctor:
    def test_prints_the_report_and_exits_1_when_anything_needs_fixing(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        assert doctor(make_context(tmp_path, control=FakeControl(installed=False))) == 1

        report = capsys.readouterr().out
        assert report.startswith("Sentinel on this machine\n")
        assert "✗ Services" in report

    def test_exits_0_with_only_warnings(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        context = make_context(tmp_path)
        monkeypatch.setattr(
            doctor_module, "DOCTOR_CHECKS", (lambda context: CheckResult("Only", "warning", "a warning"),)
        )

        assert doctor(context) == 0


class TestBuildDoctorContext:
    def test_finds_programs_in_the_checkouts_builds_and_sdr_managers_paths_under_the_checkout(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        checkout = make_checkout(tmp_path)
        built = checkout / ".native" / "bin" / "readsb"
        built.parent.mkdir(parents=True)
        built.write_text("")
        built.chmod(0o755)
        monkeypatch.setenv("PATH", str(tmp_path / "nowhere"))
        monkeypatch.setenv("SENTINEL_DATA_DIRECTORY", str(tmp_path / "data"))
        paths = NativeAppPaths(tmp_path / "sentinel.env", tmp_path / "data", None)

        context = build_doctor_context(paths, checkout, FakeControl())

        assert context.find_program("readsb") == str(built)
        assert context.sdr_manager.paths.checkout == checkout
        assert context.sdr_manager.paths.sentinel_data_directory == tmp_path / "data"

    def test_librtlsdr_is_looked_for_in_the_checkouts_build_first(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        searched: list[tuple[str | None, tuple[Path, ...]]] = []
        monkeypatch.setattr(
            doctor_module,
            "CtypesRtlSdrLibrary",
            lambda path, directories: searched.append((path, tuple(directories))) or FakeLibrary(),
        )
        checkout = make_checkout(tmp_path)

        context = build_doctor_context(NativeAppPaths(tmp_path / "e", tmp_path / "d", None), checkout, FakeControl())
        context.sdr_manager.load_library("/custom/librtlsdr.so")

        ((path, directories),) = searched
        assert path == "/custom/librtlsdr.so"
        assert directories[0] == checkout / ".native" / "lib"
        assert len(directories) > 1


class TestRealProbes:
    def test_http_json_returns_the_status_and_body(self, monkeypatch: pytest.MonkeyPatch) -> None:
        seen: dict[str, Any] = {}

        def fake_get(url: str, timeout: float, verify: bool | str) -> httpx.Response:
            seen.update(url=url, verify=verify)
            return httpx.Response(200, json={"status": "ok"})

        monkeypatch.setattr(doctor_module.httpx, "get", fake_get)

        assert doctor_module._http_json("http://127.0.0.1:8081/health") == (200, {"status": "ok"})
        assert seen == {"url": "http://127.0.0.1:8081/health", "verify": True}

    def test_http_json_verifies_with_the_given_authority(self, monkeypatch: pytest.MonkeyPatch) -> None:
        seen: list[bool | str] = []
        monkeypatch.setattr(
            doctor_module.httpx,
            "get",
            lambda url, timeout, verify: seen.append(verify) or httpx.Response(204),
        )

        assert doctor_module._http_json("https://x/health", Path("/ca.pem")) == (204, None)
        assert seen == ["/ca.pem"]

    @pytest.mark.parametrize("failure", [httpx.ConnectError("refused"), OSError("no route")])
    def test_http_json_with_nothing_answering(self, monkeypatch: pytest.MonkeyPatch, failure: Exception) -> None:
        def fail(url: str, timeout: float, verify: bool | str) -> httpx.Response:
            raise failure

        monkeypatch.setattr(doctor_module.httpx, "get", fail)

        assert doctor_module._http_json("http://127.0.0.1:1/health") == (0, None)

    def test_certificate_expiry_reads_a_real_certificate(self, tmp_path: Path) -> None:
        certificate = tmp_path / "certificate.pem"
        subprocess.run(
            [
                "openssl",
                "req",
                "-x509",
                "-newkey",
                "rsa:2048",
                "-nodes",
                "-days",
                "10",
                "-subj",
                "/CN=test",
                "-keyout",
                os.devnull,
                "-out",
                str(certificate),
            ],
            check=True,
            capture_output=True,
        )

        expires = doctor_module._certificate_expiry(certificate)

        assert timedelta(days=9) < expires - datetime.now(UTC) <= timedelta(days=10)

    def test_the_default_clock_is_utc_now(self, tmp_path: Path) -> None:
        context = DoctorContext(
            paths=NativeAppPaths(tmp_path / "e", tmp_path / "d", None),
            checkout=tmp_path,
            control=FakeControl(),
            sdr_manager=sdr_manager_context(tmp_path, tmp_path),
            find_program=lambda name: None,
        )

        assert abs(context.now() - datetime.now(UTC)) < timedelta(seconds=5)
