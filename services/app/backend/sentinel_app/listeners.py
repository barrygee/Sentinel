"""The listeners the native main app serves on (ADR 0009).

| Listener | Address | Role (`backend/core/front_door.py`) |
|---|---|---|
| web | `<host>:8080`, HTTP | WEB: everything but `/internal/*` |
| web-https | `<host>:8444`, TLS with the native certificate | WEB |
| service | `127.0.0.1:8081`, HTTP | SERVICE: `/internal/*`, `/api/settings*`, `/health` only |

They replace Caddy's :8080, :8444 and :8443 under Docker. Import this module
only after `sentinel_app.launcher.prepare_process`: it imports `backend`.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from backend.core.front_door import ListenerRole

from sentinel_app.launcher import SERVICE_HOST


@dataclass(frozen=True)
class TlsFiles:
    """A certificate chain and its private key, as PEM files."""

    certificate_file: Path
    private_key_file: Path


@dataclass(frozen=True)
class Listener:
    """One address the app serves on, the role that decides which paths it serves, and its TLS files if any."""

    name: str
    role: ListenerRole
    host: str
    port: int
    tls: TlsFiles | None = None
    required: bool = True
    """A required listener that cannot start stops the app; an optional one (HTTPS) is logged and skipped."""

    @property
    def url(self) -> str:
        scheme = "https" if self.tls is not None else "http"
        # An IPv6 address needs brackets in a URL.
        host = f"[{self.host}]" if ":" in self.host else self.host
        return f"{scheme}://{host}:{self.port}"


def app_listeners(
    host: str, port: int, https_port: int | None, service_port: int, tls: TlsFiles | None
) -> list[Listener]:
    """The main app's listeners: HTTP on `host:port`, HTTPS on `host:https_port` when there is
    a port and a certificate, and the service listener on loopback.

    HTTPS is optional: a phone that has not installed the CA uses HTTP
    anyway, so a missing or broken certificate must never take the page down.
    """
    listeners = [Listener("web", ListenerRole.WEB, host, port)]
    if https_port is not None and tls is not None:
        listeners.append(Listener("web-https", ListenerRole.WEB, host, https_port, tls=tls, required=False))
    listeners.append(Listener("service", ListenerRole.SERVICE, SERVICE_HOST, service_port))
    return listeners
