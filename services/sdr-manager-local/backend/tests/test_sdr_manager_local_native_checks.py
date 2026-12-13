"""Tests for `native_checks.py`: SDR Manager's checks for `sentinel doctor`, and the fix for each problem.

Every probe (librtlsdr, HTTP) is faked through `CheckContext`, so each failure
is reproduced without the hardware or a running SDR Manager.

Run with:  uv run --project backend pytest services/sdr-manager-local/backend/tests/test_sdr_manager_local_native_checks.py
"""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Any

import httpx
import pytest
from backend.platform.tls_fingerprint import certificate_fingerprint

from sentinel_sdr_manager_local import native_checks
from sentinel_sdr_manager_local.adapters.ctypes_rtlsdr import RtlSdrLibraryUnavailableError
from sentinel_sdr_manager_local.native import NativePaths, native_paths
from sentinel_sdr_manager_local.native_checks import (
    CheckContext,
    CheckResult,
    check_api,
    check_certificate,
    check_credentials,
    check_library,
    check_library_version,
    format_report,
    run_checks,
)

EXPECTED_CREDENTIALS_FIX = (
    "Write them: uv run --project backend python -m backend.scripts.native_credentials "
    "<Sentinel's data folder>/credentials (Sentinel writes them when it starts)"
)


class FakeLibrary:
    def __init__(self, loaded_from: str) -> None:
        self.loaded_from = loaded_from


def _no_library(_path: str | None) -> FakeLibrary:
    raise RtlSdrLibraryUnavailableError("no librtlsdr")


@pytest.fixture
def paths(tmp_path: Path) -> NativePaths:
    checkout = tmp_path / "Sentinel"
    checkout.mkdir()
    paths = native_paths(tmp_path / "home", checkout, environment={}, platform_name="darwin")
    paths.env_file.parent.mkdir(parents=True)
    return paths


def _context(paths: NativePaths, **overrides: Any) -> CheckContext:
    options: dict[str, Any] = {
        "load_library": lambda _path: FakeLibrary("/opt/homebrew/lib/librtlsdr.dylib"),
        "http_get": lambda _url, _authority: 200,
    }
    options.update(overrides)
    return CheckContext(paths, **options)


CREDENTIAL_NAMES = (
    "http-credentials.json",
    "accepted-callers.json",
    "certificate-authority.pem",
    "certificate.pem",
    "private-key.pem",
)


def _write_credentials(paths: NativePaths, mode: int = 0o700, names: tuple[str, ...] = CREDENTIAL_NAMES) -> None:
    paths.credentials_directory.mkdir(parents=True)
    for name in names:
        (paths.credentials_directory / name).write_text("x")
    paths.credentials_directory.chmod(mode)


@pytest.fixture(scope="module")
def authority_pem(tmp_path_factory: pytest.TempPathFactory) -> str:
    """A real certificate authority certificate, as service-credentials makes one."""
    directory = tmp_path_factory.mktemp("authority")
    key, certificate = directory / "key.pem", directory / "certificate.pem"
    subprocess.run(["openssl", "ecparam", "-name", "prime256v1", "-genkey", "-noout", "-out", str(key)], check=True)
    subprocess.run(
        ["openssl", "req", "-x509", "-new", "-key", str(key), "-sha256", "-days", "30", "-subj", "/CN=test CA",
         "-addext", "basicConstraints=critical,CA:TRUE", "-out", str(certificate)],
        check=True,
        capture_output=True,
    )  # fmt: skip
    return certificate.read_text()


class TestContext:
    def test_reads_its_env_values_port_and_library_path_from_the_checkouts_env(self, paths: NativePaths) -> None:
        paths.env_file.write_text("SDR_MANAGER_LOCAL_HTTP_PORT=9000\nSDR_MANAGER_LOCAL_LIBRTLSDR_PATH=/lib/r.dylib\n")
        context = _context(paths)

        assert context.port == 9000
        assert context.library_path == "/lib/r.dylib"

    def test_a_blank_library_path_is_none(self, paths: NativePaths) -> None:
        paths.env_file.write_text("SDR_MANAGER_LOCAL_LIBRTLSDR_PATH=\n")

        assert _context(paths).library_path is None

    def test_no_library_path_without_sentinel_env_or_a_checkout_build(self, paths: NativePaths) -> None:
        assert _context(paths).library_path is None

    def test_the_checkouts_own_build_when_sentinel_env_names_none(self, paths: NativePaths) -> None:
        # The library SDR Manager itself loads (native_environment's default), so the check tests that one.
        library = paths.checkout / ".native" / "lib" / "librtlsdr.so.0"
        library.parent.mkdir(parents=True)
        library.write_bytes(b"")

        assert _context(paths).library_path == str(library)

    def test_sentinel_envs_library_wins_over_the_checkouts_build(self, paths: NativePaths) -> None:
        library = paths.checkout / ".native" / "lib" / "librtlsdr.0.dylib"
        library.parent.mkdir(parents=True)
        library.write_bytes(b"")
        paths.env_file.write_text("SDR_MANAGER_LOCAL_LIBRTLSDR_PATH=/opt/homebrew/lib/librtlsdr.dylib\n")

        assert _context(paths).library_path == "/opt/homebrew/lib/librtlsdr.dylib"

    def test_the_default_probes_are_the_real_ones(self, paths: NativePaths, monkeypatch: pytest.MonkeyPatch) -> None:
        loaded: list[tuple[Any, ...]] = []
        monkeypatch.setattr(native_checks, "CtypesRtlSdrLibrary", lambda *arguments: loaded.append(arguments) or "lib")
        monkeypatch.setattr(native_checks, "_http_status", lambda url, authority: (url, authority))
        context = CheckContext(paths)

        assert context.load_library("/x.dylib") == "lib"
        assert loaded == [("/x.dylib", (Path("/opt/homebrew/lib"), Path("/usr/local/lib")))]
        assert context.http_get("http://x", None) == ("http://x", None)


class TestHttpStatus:
    def test_the_status_code(self, monkeypatch: pytest.MonkeyPatch) -> None:
        requests: list[tuple[str, dict[str, Any]]] = []

        def fake_get(url: str, **options: Any) -> httpx.Response:
            requests.append((url, options))
            return httpx.Response(503)

        monkeypatch.setattr(native_checks.httpx, "get", fake_get)

        assert native_checks._http_status("http://127.0.0.1:8000/health", None) == 503
        assert requests == [("http://127.0.0.1:8000/health", {"timeout": 3.0, "verify": True})]

    def test_verifies_with_the_deployment_ca_when_given(self, monkeypatch: pytest.MonkeyPatch) -> None:
        verified: list[Any] = []
        monkeypatch.setattr(
            native_checks.httpx,
            "get",
            lambda _url, **options: verified.append(options["verify"]) or httpx.Response(200),
        )

        native_checks._http_status("https://localhost:8443/health", Path("/creds/ca.pem"))

        assert verified == ["/creds/ca.pem"]

    @pytest.mark.parametrize("failure", [httpx.ConnectError("refused"), OSError("unreachable")])
    def test_zero_when_nothing_answers(self, monkeypatch: pytest.MonkeyPatch, failure: Exception) -> None:
        def failing_get(*_arguments: Any, **_options: Any) -> None:
            raise failure

        monkeypatch.setattr(native_checks.httpx, "get", failing_get)

        assert native_checks._http_status("http://127.0.0.1:8000/health", None) == 0


class TestChecks:
    def test_library_loaded(self, paths: NativePaths) -> None:
        assert check_library(_context(paths)) == CheckResult(
            "librtlsdr", "ok", "loaded from /opt/homebrew/lib/librtlsdr.dylib"
        )

    def test_library_missing(self, paths: NativePaths) -> None:
        assert check_library(_context(paths, load_library=_no_library)) == CheckResult(
            "librtlsdr", "problem", "not installed", "Install it: brew install librtlsdr"
        )

    def test_a_library_path_that_does_not_load_points_at_env(self, paths: NativePaths) -> None:
        paths.env_file.write_text("SDR_MANAGER_LOCAL_LIBRTLSDR_PATH=/wrong.dylib\n")
        tried: list[str | None] = []

        def no_library(path: str | None) -> FakeLibrary:
            tried.append(path)
            raise RtlSdrLibraryUnavailableError("no")

        result = check_library(_context(paths, load_library=no_library))

        assert tried == ["/wrong.dylib"]
        assert (result.outcome, result.detail) == (
            "problem",
            "can't load /wrong.dylib (SDR_MANAGER_LOCAL_LIBRTLSDR_PATH)",
        )
        assert "Fix the path in sentinel.env" in result.fix

    def test_api_answering_on_the_configured_port(self, paths: NativePaths) -> None:
        paths.env_file.write_text("SDR_MANAGER_LOCAL_HTTP_PORT=9000\n")
        asked: list[tuple[str, Path | None]] = []

        result = check_api(_context(paths, http_get=lambda url, authority: asked.append((url, authority)) or 200))

        assert result == CheckResult("SDR Manager", "ok", "answering on port 9000")
        assert asked == [("http://127.0.0.1:9000/health", None)]

    def test_api_is_asked_over_https_once_its_certificate_exists(self, paths: NativePaths) -> None:
        _write_credentials(paths)
        asked: list[tuple[str, Path | None]] = []

        result = check_api(_context(paths, http_get=lambda url, authority: asked.append((url, authority)) or 200))

        assert result.outcome == "ok"
        assert asked == [("https://127.0.0.1:8000/health", paths.credentials_directory / "certificate-authority.pem")]

    @pytest.mark.parametrize(
        "names",
        [
            pytest.param(("certificate.pem",), id="no-authority"),
            pytest.param(("certificate-authority.pem",), id="no-certificate"),
        ],
    )
    def test_api_is_asked_over_plain_http_without_both_tls_files(self, paths: NativePaths, names) -> None:
        _write_credentials(paths, names=names)
        asked: list[str] = []

        check_api(_context(paths, http_get=lambda url, _authority: asked.append(url) or 200))

        assert asked == ["http://127.0.0.1:8000/health"]

    @pytest.mark.parametrize("status_code", [0, 503])
    def test_api_not_answering(self, paths: NativePaths, status_code: int) -> None:
        result = check_api(_context(paths, http_get=lambda _url, _authority: status_code))

        assert (result.outcome, result.detail) == ("problem", "not answering on port 8000")
        assert result.fix == "Start it: sentinel start"

    def test_credentials_present_and_private(self, paths: NativePaths) -> None:
        _write_credentials(paths)

        assert check_credentials(_context(paths)) == CheckResult(
            "Sign-in files", "ok", str(paths.credentials_directory)
        )

    def test_credentials_missing(self, paths: NativePaths) -> None:
        result = check_credentials(_context(paths))

        assert result.outcome == "problem"
        assert (
            "http-credentials.json, accepted-callers.json, certificate-authority.pem, certificate.pem, private-key.pem"
            in result.detail
        )
        assert str(paths.credentials_directory) in result.detail
        assert result.fix == EXPECTED_CREDENTIALS_FIX

    @pytest.mark.parametrize("mode", [0o750, 0o705])
    def test_credentials_readable_by_others_is_a_warning(self, paths: NativePaths, mode: int) -> None:
        _write_credentials(paths, mode)

        result = check_credentials(_context(paths))

        assert (result.outcome, result.fix) == ("warning", f"Run: chmod 700 {paths.credentials_directory}")

    def test_certificate_shows_the_fingerprint_other_sentinels_see(self, paths: NativePaths, authority_pem) -> None:
        paths.credentials_directory.mkdir(parents=True)
        (paths.credentials_directory / "certificate-authority.pem").write_text(authority_pem)

        result = check_certificate(_context(paths))

        assert result == CheckResult(
            "Certificate", "ok", f"fingerprint (SHA-256) {certificate_fingerprint(authority_pem)}"
        )

    @pytest.mark.parametrize("contents", [None, "not a certificate"], ids=["missing", "unreadable"])
    def test_certificate_without_an_authority_is_a_problem(self, paths: NativePaths, contents) -> None:
        paths.credentials_directory.mkdir(parents=True)
        if contents is not None:
            (paths.credentials_directory / "certificate-authority.pem").write_text(contents)

        result = check_certificate(_context(paths))

        assert (result.name, result.outcome) == ("Certificate", "problem")
        assert str(paths.credentials_directory) in result.detail
        assert result.fix == EXPECTED_CREDENTIALS_FIX

    def test_library_version(self, paths: NativePaths, tmp_path: Path) -> None:
        library_file = tmp_path / "librtlsdr.2.0.1.dylib"
        library_file.write_bytes(b"")
        context = _context(paths, load_library=lambda _path: FakeLibrary(str(library_file)))

        assert check_library_version(context) == CheckResult("librtlsdr version", "ok", "2.0.1")

    def test_library_version_unknown(self, paths: NativePaths, tmp_path: Path) -> None:
        unversioned = tmp_path / "librtlsdr.dylib"
        unversioned.write_bytes(b"")
        context = _context(paths, load_library=lambda _path: FakeLibrary(str(unversioned)))

        assert check_library_version(context) == CheckResult("librtlsdr version", "ok", f"unknown ({unversioned})")
        assert check_library_version(_context(paths, load_library=_no_library)).outcome == "warning"


class TestRunAndReport:
    def test_a_crashing_check_is_reported_and_the_rest_still_run(self, paths: NativePaths) -> None:
        def check_broken(_context: CheckContext) -> CheckResult:
            raise RuntimeError("boom")

        results = run_checks((check_broken, check_library), _context(paths))

        assert results == [
            CheckResult("broken", "problem", "check failed: boom"),
            CheckResult("librtlsdr", "ok", "loaded from /opt/homebrew/lib/librtlsdr.dylib"),
        ]

    def test_report_marks_each_line_and_shows_fixes_only_for_what_is_wrong(self) -> None:
        report = format_report(
            [
                CheckResult("librtlsdr", "ok", "loaded", "never shown"),
                CheckResult("RTL-SDRs", "warning", "none plugged in", "Plug one in."),
                CheckResult("Port 8000", "problem", "used by another app", "Quit it."),
            ],
            "SDR Manager",
        )

        assert report.splitlines() == [
            "SDR Manager",
            "",
            "  ✓ librtlsdr  loaded",
            "  ! RTL-SDRs   none plugged in",
            "               Fix: Plug one in.",
            "  ✗ Port 8000  used by another app",
            "               Fix: Quit it.",
            "",
            "1 to fix (see Fix: above).",
        ]

    def test_report_with_nothing_to_fix(self) -> None:
        report = format_report([CheckResult("A", "ok", "fine"), CheckResult("B", "warning", "hmm")], "SDR Manager")

        assert report.endswith("Everything looks right.")
        assert "Fix:" not in report

    def test_report_under_its_title(self) -> None:
        report = format_report([CheckResult("A", "ok", "fine")], "Sentinel on this machine")

        assert report.splitlines()[:2] == ["Sentinel on this machine", ""]
