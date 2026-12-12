"""`sentinel doctor`: a plain-English check of every part of a native install, with a fix for each problem
(ADR 0009, plan task 2.8b).

It reuses SDR Manager's own checks (`sentinel_sdr_manager_local.native_checks`)
for what they already cover: librtlsdr, SDR Manager answering, its sign-in
files and the certificate authority's fingerprint. Around them it checks the
main app: the checkout, the services, the three ports, the app answering and
its event-loop lag, its credentials and HTTPS certificate, and the programs
each enabled decoder runs.

Each check is a function of a `DoctorContext`, whose probes (HTTP, the ports,
the search path, the service manager) are injectable, so tests run every
failure without a running Sentinel.
"""

from __future__ import annotations

import os
import stat
import subprocess
import sys
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from functools import cached_property
from pathlib import Path
from typing import Any

import httpx
from sentinel_sdr_manager_local import native_checks
from sentinel_sdr_manager_local.adapters.ctypes_rtlsdr import CtypesRtlSdrLibrary
from sentinel_sdr_manager_local.adapters.macos.homebrew import homebrew_library_directories
from sentinel_sdr_manager_local.native import native_paths as sdr_manager_native_paths
from sentinel_sdr_manager_local.native_checks import CheckContext, CheckResult, format_report, run_checks
from sentinel_sdr_manager_local.run_server import port_is_free

from sentinel_app.decoder_tools import TOOL_FIXES, ProgramFinder, missing_decoder_tools, program_finder
from sentinel_app.launcher import (
    ACCEPTED_CALLERS_FILE,
    APP_CREDENTIALS_FOLDER,
    CERTIFICATE_AUTHORITY_FILE,
    DEFAULT_HTTPS_PORT,
    DEFAULT_PORT,
    DEFAULT_SERVICE_PORT,
    HTTP_CREDENTIALS_FILE,
    SDR_MANAGER_REMOTE_CREDENTIALS_FOLDER,
)
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_control.control import ServiceControl
from sentinel_app.service_units.layout import ServiceLayout

REPORT_TITLE = "Sentinel on this machine"
HTTP_TIMEOUT_S = 3.0
LOOPBACK = "127.0.0.1"
ANY_ADDRESS = "0.0.0.0"
APP_HEALTH_URL = f"http://{LOOPBACK}:{DEFAULT_SERVICE_PORT}/health"
"""The service listener's `/health`: loopback and plain HTTP, so it answers whatever the HTTPS state."""

LOOP_LAG_WARNING_MS = 100.0
"""p95 lag above this means something blocks the one event loop (`backend/platform/loop_lag.py` warns at the same)."""

CERTIFICATE_RENEWAL_DAYS = 30
"""The app reissues its certificate on start when it expires within this (`credential_files.RENEW_WHEN_EXPIRING_WITHIN_SECONDS`)."""
APP_CERTIFICATE_FILE = "certificate.pem"
APP_PRIVATE_KEY_FILE = "private-key.pem"

REPAIR_CREDENTIALS_FIX = "Run `sentinel restart`: the app writes any missing file when it starts."
SDR_MANAGER_FIX = "Run `sentinel start`; if it keeps stopping, read `sentinel logs sdr-manager-local`."
LIBRTLSDR_FIX = (
    "Build it: scripts/install/decoders/build-librtlsdr.sh (on macOS `brew install librtlsdr` works too), "
    "or fix SDR_MANAGER_LOCAL_LIBRTLSDR_PATH in sentinel.env."
)
INSTALL_FIX = "Run `sudo sentinel install` (on macOS without sudo)."

DECODERS_WITH_CREDENTIALS = ("voice", "aprs", "ais", "stub")
"""The kinds that sign in to the hub (`sentinel_app.decoders.DECODER_PROGRAMS`' `has_credential`)."""


def _certificate_expiry(certificate: Path) -> datetime:
    """When `certificate` expires, read by `openssl` as the credential script reads it.

    Imported here: `backend` is the checkout's folder, on `sys.path` only once `run_doctor` put it there.

    Raises:
        subprocess.CalledProcessError, ValueError: not a certificate `openssl` can read.
    """
    from backend.scripts.credential_files import certificate_expires_at

    return datetime.fromtimestamp(certificate_expires_at(certificate), UTC)


def _http_json(url: str, certificate_authority: Path | None = None) -> tuple[int, Any]:
    """The status `url` answers with and its JSON body (None when it isn't JSON); (0, None) when nothing answers,
    or when an HTTPS answer isn't signed by `certificate_authority`."""
    verify: bool | str = str(certificate_authority) if certificate_authority else True
    try:
        response = httpx.get(url, timeout=HTTP_TIMEOUT_S, verify=verify)
    except (httpx.HTTPError, OSError):
        return 0, None
    try:
        return response.status_code, response.json()
    except ValueError:
        return response.status_code, None


def _sdr_manager_context(checkout: Path, home: Path) -> CheckContext:
    """SDR Manager's check context, loading librtlsdr from the checkout's own build before Homebrew's."""
    native_libraries = checkout / ".native" / "lib"
    return CheckContext(
        sdr_manager_native_paths(home, checkout),
        home,
        load_library=lambda library_path: CtypesRtlSdrLibrary(
            library_path, (native_libraries, *homebrew_library_directories())
        ),
    )


@dataclass
class DoctorContext:
    """Everything a check reads, with the system probes injectable for tests."""

    paths: NativeAppPaths
    checkout: Path
    control: ServiceControl
    sdr_manager: CheckContext
    find_program: ProgramFinder
    """Looks a decoder's program up where the services do (`decoder_tools.program_finder`)."""
    platform: str = sys.platform
    http_json: Callable[[str, Path | None], tuple[int, Any]] = _http_json
    port_free: Callable[[str, int], bool] = port_is_free
    now: Callable[[], datetime] = field(default=lambda: datetime.now(UTC))
    certificate_expiry: Callable[[Path], datetime] = _certificate_expiry

    @cached_property
    def app_health(self) -> Mapping[str, Any] | None:
        """The app's `/health` body, or None when it doesn't answer 200; asked once per report."""
        status_code, body = self.http_json(APP_HEALTH_URL, None)
        return body if status_code == 200 and isinstance(body, dict) else None

    @property
    def is_linux(self) -> bool:
        return self.platform.startswith("linux")


def build_doctor_context(paths: NativeAppPaths, checkout: Path, control: ServiceControl) -> DoctorContext:
    """The context for this machine: the real probes, programs looked for where the services look."""
    return DoctorContext(
        paths=paths,
        checkout=checkout,
        control=control,
        sdr_manager=_sdr_manager_context(checkout, Path.home()),
        find_program=program_finder(ServiceLayout(checkout, paths)),
    )


def check_platform(context: DoctorContext) -> CheckResult:
    if context.is_linux:
        return CheckResult("This computer", "ok", "Linux")
    if context.platform == "darwin":
        return CheckResult("This computer", "ok", "a Mac")
    return CheckResult("This computer", "problem", f"{context.platform}: native Sentinel runs on Linux and macOS only")


def _closed_folders(path: Path) -> list[Path]:
    """`path`'s folder and each folder above it that other accounts can't enter (no `o+x`)."""
    folder = path if path.is_dir() else path.parent
    return [candidate for candidate in (folder, *folder.parents) if not candidate.stat().st_mode & stat.S_IXOTH]


def check_checkout(context: DoctorContext) -> CheckResult:
    """The services run the checkout's code with its venv's Python, so both must be there and, on Linux, reachable
    by the service account (uv may keep that Python in the installing user's home)."""
    layout = ServiceLayout(context.checkout, context.paths)
    if not os.access(context.checkout / "backend" / "pyproject.toml", os.R_OK):
        return CheckResult("Checkout", "problem", f"{context.checkout} is not a readable Sentinel checkout")
    if not layout.sentinel_executable.is_file():
        return CheckResult(
            "Checkout",
            "problem",
            f"{layout.sentinel_executable} is missing",
            f"Run `uv sync --project backend` in {context.checkout}",
        )
    if context.is_linux:
        interpreter = (layout.sentinel_executable.parent / "python").resolve()
        for needed in (context.checkout, interpreter):
            closed = _closed_folders(needed)
            if closed:
                return CheckResult(
                    "Checkout",
                    "problem",
                    f"the service account can't reach {needed}: {closed[0]} is closed to other users",
                    f"Run: sudo chmod o+x {closed[0]}, or keep the checkout and uv's Python outside a private home "
                    "folder (UV_PYTHON_INSTALL_DIR)",
                )
    return CheckResult("Checkout", "ok", str(context.checkout))


def check_services(context: DoctorContext) -> CheckResult:
    if not context.control.is_installed():
        return CheckResult("Services", "problem", "not installed", INSTALL_FIX)
    statuses = context.control.statuses()
    stopped = [process for process in statuses if not process.running]
    if stopped:
        listing = ", ".join(f"{process.name} ({process.detail})" for process in stopped)
        return CheckResult(
            "Services",
            "problem",
            f"not running: {listing}",
            "Run `sentinel start`; if one keeps stopping, read `sentinel logs`.",
        )
    return CheckResult("Services", "ok", f"{len(statuses)} running")


def check_app(context: DoctorContext) -> CheckResult:
    if context.app_health is not None:
        return CheckResult("Sentinel app", "ok", f"answering on port {DEFAULT_SERVICE_PORT}")
    return CheckResult(
        "Sentinel app",
        "problem",
        f"not answering at {APP_HEALTH_URL}",
        "Run `sentinel start`, or `sentinel run app` to see it start in this window. Its log: `sentinel logs app`",
    )


def _answers_as_sentinel(context: DoctorContext, scheme: str, port: int) -> bool:
    """Whether `port` serves a Sentinel `/health` (it reports loop lag). Over HTTPS the answer must be signed by
    this install's certificate authority, which tells it apart from a Docker Sentinel still on the port."""
    authority = context.paths.credentials_directory / APP_CREDENTIALS_FOLDER / CERTIFICATE_AUTHORITY_FILE
    status_code, body = context.http_json(
        f"{scheme}://{LOOPBACK}:{port}/health", authority if scheme == "https" else None
    )
    return status_code == 200 and isinstance(body, dict) and "loop_lag" in body


def port_check(name: str, address: str, port: int, scheme: str = "http") -> Callable[[DoctorContext], CheckResult]:
    """A check that `port` is Sentinel's or free for it; anything else is in the way.

    Each port is asked on its own: an app started by hand (`sentinel run app --port …`) answers on the service
    listener while something else holds the web port.
    """

    def check_port(context: DoctorContext) -> CheckResult:
        label = f"Port {port} ({name})"
        if _answers_as_sentinel(context, scheme, port):
            return CheckResult(label, "ok", "used by Sentinel")
        if context.port_free(address, port):
            if context.app_health is None:
                return CheckResult(label, "ok", "free")
            return CheckResult(
                label,
                "warning",
                "free, though the app is running: it isn't listening here",
                "Run `sentinel restart`, so the app runs with its usual ports (and HTTPS, if its certificate is "
                "missing: see below).",
            )
        return CheckResult(
            label,
            "problem",
            "used by another app (an older Docker Sentinel?)",
            f"See which: lsof -nP -iTCP:{port} -sTCP:LISTEN (on Linux: sudo ss -ltnp 'sport = :{port}'). Quit it.",
        )

    check_port.__name__ = f"check_port_{port}"
    return check_port


def check_loop_lag(context: DoctorContext) -> CheckResult:
    """How long the app's one event loop was held up lately (core `/health`, `backend/platform/loop_lag.py`)."""
    lag = (context.app_health or {}).get("loop_lag") or {}
    p95_ms, max_ms = lag.get("p95_ms"), lag.get("max_ms")
    if p95_ms is None:
        return CheckResult("Event-loop lag", "warning", "unknown: the app isn't answering, or has only just started")
    detail = f"p95 {p95_ms} ms, max {max_ms} ms over the last {lag.get('samples', 0)} samples"
    if p95_ms > LOOP_LAG_WARNING_MS:
        return CheckResult(
            "Event-loop lag",
            "warning",
            f"{detail}: something is holding up the app",
            "Look in `sentinel logs app` for 'event loop lag' lines; a busy Pi may need fewer sections "
            "(SENTINEL_COMPONENTS in sentinel.env).",
        )
    return CheckResult("Event-loop lag", "ok", detail)


def _required_app_credentials(context: DoctorContext) -> list[Path]:
    """The credential files the app and every enabled decoder read."""
    credentials = context.paths.credentials_directory
    app = credentials / APP_CREDENTIALS_FOLDER
    required = [
        app / HTTP_CREDENTIALS_FILE,
        app / ACCEPTED_CALLERS_FILE,
        app / CERTIFICATE_AUTHORITY_FILE,
        credentials / SDR_MANAGER_REMOTE_CREDENTIALS_FOLDER / HTTP_CREDENTIALS_FILE,
    ]
    enabled = context.control.enabled_decoder_kinds() if context.control.is_installed() else []
    for kind in enabled:
        if kind in DECODERS_WITH_CREDENTIALS:
            required.append(credentials / f"{kind}-decoder" / HTTP_CREDENTIALS_FILE)
    return required


def check_app_credentials(context: DoctorContext) -> CheckResult:
    credentials = context.paths.credentials_directory
    missing = [path for path in _required_app_credentials(context) if not path.is_file()]
    if missing:
        listing = ", ".join(str(path.relative_to(credentials)) for path in missing)
        return CheckResult("Credentials", "problem", f"missing from {credentials}: {listing}", REPAIR_CREDENTIALS_FIX)
    if stat.S_IMODE(credentials.stat().st_mode) & 0o077:
        return CheckResult(
            "Credentials", "warning", f"{credentials} can be read by other users", f"Run: chmod 700 {credentials}"
        )
    return CheckResult("Credentials", "ok", str(credentials))


def check_app_certificate(context: DoctorContext) -> CheckResult:
    """The web page's HTTPS certificate: without one the page is HTTP only (`https_certificate.py`)."""
    app = context.paths.credentials_directory / APP_CREDENTIALS_FOLDER
    certificate_file = app / APP_CERTIFICATE_FILE
    if not (certificate_file.is_file() and (app / APP_PRIVATE_KEY_FILE).is_file()):
        return CheckResult(
            "HTTPS certificate",
            "problem",
            f"none in {app}, so the page is served over HTTP only",
            REPAIR_CREDENTIALS_FIX,
        )
    try:
        expires = context.certificate_expiry(certificate_file)
    except (subprocess.CalledProcessError, ValueError, IndexError):
        return CheckResult(
            "HTTPS certificate", "problem", f"{certificate_file} is not a certificate", REPAIR_CREDENTIALS_FIX
        )
    days_left = (expires - context.now()).days
    if days_left < 0:
        return CheckResult("HTTPS certificate", "problem", f"expired on {expires:%Y-%m-%d}", REPAIR_CREDENTIALS_FIX)
    detail = f"valid until {expires:%Y-%m-%d}"
    if days_left < CERTIFICATE_RENEWAL_DAYS:
        return CheckResult("HTTPS certificate", "warning", f"{detail} ({days_left} days)", REPAIR_CREDENTIALS_FIX)
    return CheckResult("HTTPS certificate", "ok", detail)


def check_decoders(context: DoctorContext) -> CheckResult:
    """Every program an enabled decoder runs is on the services' search path."""
    enabled = context.control.enabled_decoder_kinds() if context.control.is_installed() else []
    if not enabled:
        return CheckResult("Decoders", "ok", "none enabled (`sentinel decoders enable KIND` adds one)")
    missing = missing_decoder_tools(enabled, context.find_program)
    if missing:
        listing = "; ".join(f"{kind} needs {', '.join(tools)}" for kind, tools in missing.items())
        fixes = sorted({TOOL_FIXES[tool] for tools in missing.values() for tool in tools})
        return CheckResult("Decoders", "problem", listing, "Get them: " + "; ".join(fixes))
    return CheckResult("Decoders", "ok", f"{', '.join(enabled)}: every program found")


def _sdr_manager_check(check: native_checks.StatusCheck, fix: str) -> Callable[[DoctorContext], CheckResult]:
    """One of SDR Manager's own checks, run against its context, with `fix` in place of its own: those name the
    standalone `sdr-manager-local` commands, whose `install` would replace this install's LaunchAgent."""

    def run_sdr_manager_check(context: DoctorContext) -> CheckResult:
        result = check(context.sdr_manager)
        return result if result.outcome == "ok" else replace(result, fix=fix)

    run_sdr_manager_check.__name__ = check.__name__
    return run_sdr_manager_check


DoctorCheck = Callable[[DoctorContext], CheckResult]

DOCTOR_CHECKS: tuple[DoctorCheck, ...] = (
    check_platform,
    check_checkout,
    check_services,
    check_app,
    port_check("web page", ANY_ADDRESS, DEFAULT_PORT),
    port_check("HTTPS", ANY_ADDRESS, DEFAULT_HTTPS_PORT, "https"),
    port_check("decoders and SDR Manager", LOOPBACK, DEFAULT_SERVICE_PORT),
    check_loop_lag,
    check_app_credentials,
    check_app_certificate,
    _sdr_manager_check(native_checks.check_certificate, REPAIR_CREDENTIALS_FIX),
    _sdr_manager_check(native_checks.check_api, SDR_MANAGER_FIX),
    _sdr_manager_check(native_checks.check_credentials, REPAIR_CREDENTIALS_FIX),
    _sdr_manager_check(native_checks.check_library, LIBRTLSDR_FIX),
    _sdr_manager_check(native_checks.check_library_version, LIBRTLSDR_FIX),
    check_decoders,
)


def doctor(context: DoctorContext) -> int:
    """Print the report; exit 1 when anything needs fixing, else 0."""
    # run_checks is typed for SDR Manager's CheckContext but only hands each check the context it is given,
    # so a list of DoctorContext checks runs the same; hence the ignore.
    results = run_checks(DOCTOR_CHECKS, context)  # type: ignore[arg-type]
    print(format_report(results, REPORT_TITLE))
    return 1 if any(result.outcome == "problem" for result in results) else 0
