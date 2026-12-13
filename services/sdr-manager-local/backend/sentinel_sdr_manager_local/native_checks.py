"""SDR Manager's checks for `sentinel doctor`: a plain-English check of each part, with a fix for each problem.

`sentinel doctor` (`sentinel_app.doctor`) runs these against SDR Manager's own
paths: whether it answers, its credentials and certificate, and the librtlsdr
it loads and that library's version.

Each check is a function of a `CheckContext`, whose probes (librtlsdr, HTTP)
are injectable, so tests run every failure without the hardware or a running
SDR Manager.
"""

from __future__ import annotations

import stat
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal

import httpx

from sentinel_sdr_manager_local.adapters.ctypes_rtlsdr import CtypesRtlSdrLibrary, RtlSdrLibraryUnavailableError
from sentinel_sdr_manager_local.adapters.macos.homebrew import homebrew_library_directories, librtlsdr_version
from sentinel_sdr_manager_local.native import (
    CERTIFICATE_AUTHORITY_FILE,
    CREDENTIALS_FIX,
    LIBRTLSDR_VARIABLE,
    TLS_CERTIFICATE_FILE,
    NativePaths,
    default_environment,
    http_port,
    missing_credential_files,
    read_env_file,
)

HTTP_TIMEOUT_S = 3.0

Outcome = Literal["ok", "warning", "problem"]


@dataclass(frozen=True)
class CheckResult:
    """One line of the report: what was checked, what was found and, for a problem, how to fix it."""

    name: str
    outcome: Outcome
    detail: str
    fix: str = ""


@dataclass
class CheckContext:
    """Everything a check reads, with the system probes injectable for tests."""

    paths: NativePaths
    load_library: Callable[[str | None], CtypesRtlSdrLibrary] = field(
        default=lambda library_path: CtypesRtlSdrLibrary(library_path, homebrew_library_directories())
    )
    http_get: Callable[[str, Path | None], int] = field(default=lambda url, authority: _http_status(url, authority))

    @property
    def env_values(self) -> dict[str, str]:
        return read_env_file(self.paths)

    @property
    def port(self) -> int:
        return http_port(self.env_values)

    @property
    def library_path(self) -> str | None:
        """`sentinel.env`'s library, else the checkout's own build, as `native_environment` gives SDR Manager."""
        return {**default_environment(self.paths), **self.env_values}.get(LIBRTLSDR_VARIABLE) or None


def _http_status(url: str, certificate_authority: Path | None) -> int:
    """The status `url` answers with, or 0 when nothing answers."""
    verify: bool | str = str(certificate_authority) if certificate_authority else True
    try:
        return httpx.get(url, timeout=HTTP_TIMEOUT_S, verify=verify).status_code
    except (httpx.HTTPError, OSError):
        return 0


def check_library(context: CheckContext) -> CheckResult:
    try:
        library = context.load_library(context.library_path)
    except RtlSdrLibraryUnavailableError:
        if context.library_path:
            return CheckResult(
                "librtlsdr",
                "problem",
                f"can't load {context.library_path} (SDR_MANAGER_LOCAL_LIBRTLSDR_PATH)",
                "Fix the path in sentinel.env, or delete that line to use Homebrew's.",
            )
        return CheckResult("librtlsdr", "problem", "not installed", "Install it: brew install librtlsdr")
    return CheckResult("librtlsdr", "ok", f"loaded from {library.loaded_from}")


def _api_answers(context: CheckContext) -> bool:
    """Whether SDR Manager answers: over HTTPS once its certificate exists, as it then serves."""
    credentials = context.paths.credentials_directory
    authority = credentials / CERTIFICATE_AUTHORITY_FILE
    if (credentials / TLS_CERTIFICATE_FILE).is_file() and authority.is_file():
        return context.http_get(f"https://127.0.0.1:{context.port}/health", authority) == 200
    return context.http_get(f"http://127.0.0.1:{context.port}/health", None) == 200


def check_api(context: CheckContext) -> CheckResult:
    if _api_answers(context):
        return CheckResult("SDR Manager", "ok", f"answering on port {context.port}")
    return CheckResult(
        "SDR Manager",
        "problem",
        f"not answering on port {context.port}",
        "Start it: sentinel start",
    )


def check_credentials(context: CheckContext) -> CheckResult:
    directory = context.paths.credentials_directory
    missing = missing_credential_files(context.paths)
    if missing:
        return CheckResult(
            "Sign-in files",
            "problem",
            f"missing from {directory}: {', '.join(missing)}",
            CREDENTIALS_FIX,
        )
    if stat.S_IMODE(directory.stat().st_mode) & 0o077:
        return CheckResult(
            "Sign-in files", "warning", f"{directory} can be read by other users", f"Run: chmod 700 {directory}"
        )
    return CheckResult("Sign-in files", "ok", str(directory))


def check_certificate(context: CheckContext) -> CheckResult:
    """The fingerprint other Sentinels see when they add this machine, to compare."""
    # Imported here, not at module level: `backend` is the checkout's own folder,
    # on `sys.path` only once `sentinel doctor` has put it there.
    from backend.platform.tls_fingerprint import certificate_fingerprint

    authority = context.paths.credentials_directory / CERTIFICATE_AUTHORITY_FILE
    try:
        fingerprint = certificate_fingerprint(authority.read_text())
    except (OSError, ValueError):
        return CheckResult(
            "Certificate",
            "problem",
            f"no certificate authority in {authority.parent}",
            CREDENTIALS_FIX,
        )
    return CheckResult("Certificate", "ok", f"fingerprint (SHA-256) {fingerprint}")


def check_library_version(context: CheckContext) -> CheckResult:
    try:
        library = context.load_library(context.library_path)
    except RtlSdrLibraryUnavailableError:
        return CheckResult("librtlsdr version", "warning", "unknown: librtlsdr isn't installed")
    version = librtlsdr_version(Path(library.loaded_from))
    return CheckResult("librtlsdr version", "ok", version or f"unknown ({library.loaded_from})")


StatusCheck = Callable[[CheckContext], CheckResult]

_MARKS: dict[Outcome, str] = {"ok": "✓", "warning": "!", "problem": "✗"}


def run_checks(checks: Sequence[StatusCheck], context: CheckContext) -> list[CheckResult]:
    """Run each check; one that crashes is reported as a problem rather than ending the report."""
    results: list[CheckResult] = []
    for check in checks:
        try:
            results.append(check(context))
        except Exception as error:
            results.append(CheckResult(check.__name__.removeprefix("check_"), "problem", f"check failed: {error}"))
    return results


def format_report(results: Sequence[CheckResult], title: str) -> str:
    """The report as printed: `title`, one line per check, its fix indented under it, then a summary line.

    `sentinel doctor` (sentinel_app.doctor) prints its own checks with its own title.
    """
    width = max(len(result.name) for result in results)
    lines = [title, ""]
    for result in results:
        lines.append(f"  {_MARKS[result.outcome]} {result.name.ljust(width)}  {result.detail}")
        if result.fix and result.outcome != "ok":
            lines.append(f"    {' ' * width}  Fix: {result.fix}")
    problems = sum(result.outcome == "problem" for result in results)
    lines.append("")
    lines.append("Everything looks right." if problems == 0 else f"{problems} to fix (see Fix: above).")
    return "\n".join(lines)
