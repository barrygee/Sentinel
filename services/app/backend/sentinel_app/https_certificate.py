"""The native credentials, brought up to date on every start of the main app (ADR 0009).

They hold the web page's HTTPS certificate for the :8444 listener, and the
tokens and accepted callers the decoders and SDR Manager sign in with.
The app brings them up to date on every start
(`backend/scripts/native_credentials.py` is written to be run that way: a
second run changes nothing, and it reissues the certificate when
`SENTINEL_WEB_HOSTNAMES` changes or it nears expiry). If that fails, for
example because `openssl` is missing, the page is still served over HTTP: the
failure is logged and there is simply no HTTPS listener (and, if they were
never made, decoders and SDR Manager are refused until they are).

Import this module only after `sentinel_app.launcher.prepare_process`: it
imports `backend`.
"""

from __future__ import annotations

import logging
import subprocess
from pathlib import Path

from backend.scripts.native_credentials import generate_native_credentials, web_hostnames_from_environment

from sentinel_app.listeners import TlsFiles

logger = logging.getLogger(__name__)


def ensure_app_certificate(credentials_directory: Path) -> TlsFiles | None:
    """Bring the native credentials up to date and return the HTTPS certificate's files,
    or None (logged) when they cannot be made."""
    try:
        credential_paths = generate_native_credentials(credentials_directory, web_hostnames_from_environment())
    except (OSError, subprocess.CalledProcessError) as error:
        logger.warning(
            "HTTPS is off: the native credentials in %s could not be prepared (%s); serving HTTP only, "
            "and decoders and SDR Manager can't sign in unless an earlier start made them",
            credentials_directory,
            error,
        )
        return None
    return TlsFiles(credential_paths.app_certificate, credential_paths.app_private_key)
