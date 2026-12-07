"""Generate the credentials a native (no-Docker) Sentinel needs (ADR 0009, plan task 2.3).

The native counterpart of `generate_service_credentials.py`. Under Docker every
section runs as its own service with its own NATS user and HTTP token; natively
there is one main process (core, every section, the radio hub, docs and
sdr-manager-remote), plus sdr-manager-local and the decoders as separate
processes, and no NATS or Redis. So this writes only:

    certificate-authority/   the CA's certificate and private key (never read by a process)
    app/                     the main process
        http-credentials.json    core's own token (caller `core`)
        accepted-callers.json    every native caller's token, as SHA-256 hashes
        certificate-authority.pem
        certificate.pem, private-key.pem, hostnames.txt   the web page's HTTPS certificate (:8444)
    sdr-manager-remote/      http-credentials.json: its own token, so "This machine" never
                             borrows core's (plan task 1.2)
    sdr-manager-local/       the files `sentinel_sdr_manager_local.native` expects:
        http-credentials.json, accepted-callers.json, certificate-authority.pem,
        certificate.pem, private-key.pem (its HTTPS on :8000), hostnames.txt
    <kind>-decoder/          http-credentials.json, one folder per decoder kind

    python -m backend.scripts.native_credentials <credentials directory>

The directory is the data folder's `credentials/` (the launcher passes it). It
is safe to run on every start, and a second run changes nothing: the CA and
every token are created once and kept; a certificate is reissued only when its
host names change, it is within 30 days of expiry, or it was not signed by the
current CA (so a CA carried over from Docker by `sentinel import-docker`
replaces the certificates signed by the one made here); and a file is
rewritten only when its content differs. Every folder is 0700 and every file
0600: all native processes run as the same user.

The HTTPS certificate covers `localhost`, `127.0.0.1` and the addresses in
`SENTINEL_WEB_HOSTNAMES` (what browsers open this machine by). Uses the
`openssl` command line tool.
"""

from __future__ import annotations

import json
import logging
import os
import secrets
import subprocess
import sys
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

from backend.platform.nats_permissions import CORE_USER
from backend.platform.service_access import DECODER_ACCESS
from backend.scripts.generate_service_credentials import (
    ACCEPTED_CALLERS_FILE,
    CERTIFICATE_AUTHORITY_FILE,
    CERTIFICATE_FILE,
    HTTP_CREDENTIALS_FILE,
    PRIVATE_KEY_FILE,
    accepted_callers,
    ensure_certificate_authority,
    ensure_server_certificate,
)

logger = logging.getLogger(__name__)

PRIVATE_DIRECTORY_MODE = 0o700
PRIVATE_FILE_MODE = 0o600
GENERATION_UMASK = 0o077
"""Applied while generating, so `openssl` never leaves a key readable by others, even briefly."""

CERTIFICATE_AUTHORITY_FOLDER = "certificate-authority"
APP_FOLDER = "app"
SDR_MANAGER_REMOTE_CALLER = "sdr-manager-remote"
SDR_MANAGER_LOCAL_CALLER = "sdr-manager-local"

BUILT_IN_APP_HOSTNAMES = ("localhost", "127.0.0.1")
"""The web page over HTTPS from this machine; `SENTINEL_WEB_HOSTNAMES` adds the LAN names."""
SDR_MANAGER_LOCAL_HOSTNAMES = ("127.0.0.1", "localhost")
"""Natively the main process dials sdr-manager-local at `https://127.0.0.1:8000`. Other
Sentinels pin its CA, not a name, so no LAN name is needed (as under Docker)."""

NATIVE_SERVICE_CALLERS = (CORE_USER, SDR_MANAGER_REMOTE_CALLER, SDR_MANAGER_LOCAL_CALLER)
"""The callers with a token besides the decoders. The sections and the hub run inside the
main process and call core in-process, so unlike under Docker they hold no token."""


@dataclass(frozen=True)
class NativeCredentialPaths:
    """Where each native process finds its credential files under `credentials/`."""

    root: Path

    @property
    def certificate_authority_directory(self) -> Path:
        return self.root / CERTIFICATE_AUTHORITY_FOLDER

    @property
    def app_directory(self) -> Path:
        return self.root / APP_FOLDER

    @property
    def app_certificate(self) -> Path:
        """The web page's HTTPS certificate (the :8444 listener)."""
        return self.app_directory / CERTIFICATE_FILE

    @property
    def app_private_key(self) -> Path:
        return self.app_directory / PRIVATE_KEY_FILE

    @property
    def sdr_manager_local_directory(self) -> Path:
        return self.root / SDR_MANAGER_LOCAL_CALLER

    def caller_directory(self, caller: str) -> Path:
        """The folder holding `caller`'s token: core's is the main process's `app/`."""
        return self.app_directory if caller == CORE_USER else self.root / caller

    def http_credentials_file(self, caller: str) -> Path:
        """`caller`'s `http-credentials.json` (core, sdr-manager-remote/-local or a decoder)."""
        return self.caller_directory(caller) / HTTP_CREDENTIALS_FILE


def native_callers() -> tuple[str, ...]:
    """Every caller that gets a token natively: core, both SDR Managers, then each decoder kind."""
    return (*NATIVE_SERVICE_CALLERS, *DECODER_ACCESS)


def app_hostnames(web_hostnames: Iterable[str] = ()) -> list[str]:
    """The HTTPS certificate's names: the built-in ones, then `web_hostnames`, trimmed and de-duplicated."""
    extra = [name.strip() for name in web_hostnames if name.strip()]
    return list(dict.fromkeys([*BUILT_IN_APP_HOSTNAMES, *extra]))


def web_hostnames_from_environment() -> list[str]:
    """`SENTINEL_WEB_HOSTNAMES` as a list (comma-separated, trimmed, blanks dropped)."""
    return [name.strip() for name in os.environ.get("SENTINEL_WEB_HOSTNAMES", "").split(",") if name.strip()]


@contextmanager
def _private_umask() -> Iterator[None]:
    previous = os.umask(GENERATION_UMASK)
    try:
        yield
    finally:
        os.umask(previous)


def _write_if_changed(path: Path, text: str) -> bool:
    """Write `text` owner-only unless the file already holds it; return whether it was written."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_file() and path.read_text() == text:
        return False
    path.touch(mode=PRIVATE_FILE_MODE, exist_ok=True)
    path.chmod(PRIVATE_FILE_MODE)
    path.write_text(text)
    return True


def _read_token(path: Path) -> str:
    """The token in an `http-credentials.json`, or "" when it is missing or unreadable."""
    try:
        token = json.loads(path.read_text()).get("token", "")
    except (OSError, json.JSONDecodeError, AttributeError):
        return ""
    return token if isinstance(token, str) else ""


def ensure_token(path: Path, caller: str) -> str:
    """Create `caller`'s token once (a broken file gets a new one); return it."""
    token = _read_token(path)
    if not token:
        token = secrets.token_urlsafe(32)
        logger.info("native-credentials: created the HTTP credential for %s", caller)
    _write_if_changed(path, json.dumps({"caller": caller, "token": token}) + "\n")
    return token


def _signed_by(certificate: Path, authority_certificate: Path) -> bool:
    result = subprocess.run(
        ["openssl", "verify", "-CAfile", str(authority_certificate), str(certificate)],
        capture_output=True,
        text=True,
    )
    return result.returncode == 0


def ensure_certificate(
    directory: Path,
    hostnames: list[str],
    authority_certificate: Path,
    authority_key: Path,
    purpose: str,
) -> None:
    """A server certificate for `hostnames` signed by the current CA, plus a copy of the CA beside it."""
    certificate = directory / CERTIFICATE_FILE
    # ensure_server_certificate only looks at names and expiry: a certificate from a
    # replaced CA would otherwise be kept and every client would refuse it.
    if certificate.is_file() and not _signed_by(certificate, authority_certificate):
        logger.info("native-credentials: the %s certificate is not from the current CA; reissuing", purpose)
        certificate.unlink()
    ensure_server_certificate(directory, hostnames, authority_certificate, authority_key, purpose)
    _write_if_changed(directory / CERTIFICATE_AUTHORITY_FILE, authority_certificate.read_text())


def _restrict_permissions(root: Path) -> None:
    """Make every folder 0700 and every file 0600 (openssl's serial file and hostnames.txt included)."""
    for directory, _subdirectories, files in os.walk(root):
        Path(directory).chmod(PRIVATE_DIRECTORY_MODE)
        for name in files:
            Path(directory, name).chmod(PRIVATE_FILE_MODE)


def generate_native_credentials(root: Path, web_hostnames: Iterable[str] = ()) -> NativeCredentialPaths:
    """Bring `root` (the data folder's `credentials/`) up to date; return where each file is.

    `web_hostnames` are the extra names the HTTPS certificate covers (the
    command line passes `SENTINEL_WEB_HOSTNAMES`). Raises
    `subprocess.CalledProcessError` when `openssl` fails, and `OSError` when the
    folder can't be written: without credentials no process can start.
    """
    paths = NativeCredentialPaths(root)
    with _private_umask():
        root.mkdir(parents=True, exist_ok=True)
        authority_certificate, authority_key = ensure_certificate_authority(paths.certificate_authority_directory)
        ensure_certificate(
            paths.app_directory, app_hostnames(web_hostnames), authority_certificate, authority_key, "web page HTTPS"
        )
        ensure_certificate(
            paths.sdr_manager_local_directory,
            list(SDR_MANAGER_LOCAL_HOSTNAMES),
            authority_certificate,
            authority_key,
            "SDR Manager",
        )
        tokens = {caller: ensure_token(paths.http_credentials_file(caller), caller) for caller in native_callers()}
        # The main process verifies for core and the hub alike; sdr-manager-local verifies
        # sdr-manager-remote's bearer. What each caller may do is service_access.py's.
        accepted = accepted_callers(tokens)
        for verifier_directory in (paths.app_directory, paths.sdr_manager_local_directory):
            if _write_if_changed(verifier_directory / ACCEPTED_CALLERS_FILE, accepted):
                logger.info("native-credentials: wrote %s", verifier_directory / ACCEPTED_CALLERS_FILE)
        _restrict_permissions(root)
    return paths


def main(arguments: list[str]) -> int:
    """Command line entry: the credentials directory is required (it depends on the OS)."""
    if len(arguments) != 1:
        print("usage: python -m backend.scripts.native_credentials <credentials directory>", file=sys.stderr)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    generate_native_credentials(Path(arguments[0]), web_hostnames_from_environment())
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
