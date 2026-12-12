"""Certificate and credential-file helpers for `native_credentials.py`.

The deployment's certificate authority, the TLS server certificates it issues
(reissued when their host names change or they near expiry), and the file
names every native process reads its credentials from. Uses the `openssl`
command line tool.
"""

from __future__ import annotations

import ipaddress
import json
import subprocess
import time
from datetime import UTC, datetime
from pathlib import Path

from backend.platform.service_credentials import credential_hash

CERTIFICATE_AUTHORITY_VALID_DAYS = 3650
SERVER_CERTIFICATE_VALID_DAYS = 825
RENEW_WHEN_EXPIRING_WITHIN_SECONDS = 30 * 24 * 3600
CERTIFICATE_FILE = "certificate.pem"
PRIVATE_KEY_FILE = "private-key.pem"
CERTIFICATE_AUTHORITY_FILE = "certificate-authority.pem"
HTTP_CREDENTIALS_FILE = "http-credentials.json"
ACCEPTED_CALLERS_FILE = "accepted-callers.json"
HOSTNAMES_FILE = "hostnames.txt"


def _openssl(*arguments: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["openssl", *arguments], check=True, capture_output=True, text=True)


def ensure_certificate_authority(directory: Path) -> tuple[Path, Path]:
    """Create the deployment's CA once; return (certificate, private key)."""
    certificate, private_key = directory / CERTIFICATE_FILE, directory / PRIVATE_KEY_FILE
    if certificate.exists() and private_key.exists():
        return certificate, private_key
    directory.mkdir(parents=True, exist_ok=True)
    _openssl("ecparam", "-name", "prime256v1", "-genkey", "-noout", "-out", str(private_key))
    private_key.chmod(0o600)
    _openssl(
        "req", "-x509", "-new", "-key", str(private_key), "-sha256",
        "-days", str(CERTIFICATE_AUTHORITY_VALID_DAYS),
        "-subj", "/CN=Sentinel event bus CA",
        "-addext", "basicConstraints=critical,CA:TRUE",
        "-addext", "keyUsage=critical,keyCertSign,cRLSign",
        "-out", str(certificate),
    )  # fmt: skip
    print(f"credentials: created the certificate authority in {directory}")
    return certificate, private_key


def _server_certificate_is_current(directory: Path, hostnames: list[str]) -> bool:
    certificate = directory / CERTIFICATE_FILE
    if not (certificate.exists() and (directory / PRIVATE_KEY_FILE).exists()):
        return False
    recorded = (directory / HOSTNAMES_FILE).read_text().split() if (directory / HOSTNAMES_FILE).exists() else []
    if recorded != hostnames:
        return False
    return certificate_expires_at(certificate) - time.time() > RENEW_WHEN_EXPIRING_WITHIN_SECONDS


def certificate_expires_at(certificate: Path) -> float:
    """The certificate's notAfter as a Unix timestamp.

    Read and compared here rather than with `openssl x509 -checkend`, whose exit
    status says "will expire" on OpenSSL 3.0 but not on 3.6.
    """
    # "notAfter=Oct  2 12:30:06 2028 GMT": strptime's space also matches the
    # padding before a single-digit day.
    end_date = _openssl("x509", "-enddate", "-noout", "-in", str(certificate)).stdout.strip().split("=", 1)[1]
    parsed = datetime.strptime(end_date, "%b %d %H:%M:%S %Y %Z")
    return parsed.replace(tzinfo=UTC).timestamp()


def _subject_alternative_name(hostname: str) -> str:
    """`IP:` for an address (hosts on a LAN are often dialled by IP), `DNS:` for a name."""
    try:
        ipaddress.ip_address(hostname)
    except ValueError:
        return f"DNS:{hostname}"
    return f"IP:{hostname}"


def ensure_server_certificate(
    directory: Path,
    hostnames: list[str],
    authority_certificate: Path,
    authority_key: Path,
    purpose: str = "server",
) -> None:
    """(Re)issue a TLS server certificate for `hostnames` unless the current one still fits."""
    if _server_certificate_is_current(directory, hostnames):
        return
    directory.mkdir(parents=True, exist_ok=True)
    private_key, request = directory / PRIVATE_KEY_FILE, directory / "certificate-request.pem"
    _openssl("ecparam", "-name", "prime256v1", "-genkey", "-noout", "-out", str(private_key))
    private_key.chmod(0o600)
    _openssl("req", "-new", "-key", str(private_key), "-subj", f"/CN={hostnames[0]}", "-out", str(request))
    extensions = directory / "certificate-extensions.cnf"
    extensions.write_text(
        "basicConstraints=critical,CA:FALSE\n"
        "keyUsage=critical,digitalSignature,keyEncipherment\n"
        "extendedKeyUsage=serverAuth\n"
        f"subjectAltName={','.join(_subject_alternative_name(hostname) for hostname in hostnames)}\n"
    )
    _openssl(
        "x509", "-req", "-in", str(request), "-CA", str(authority_certificate), "-CAkey", str(authority_key),
        "-CAcreateserial", "-sha256", "-days", str(SERVER_CERTIFICATE_VALID_DAYS),
        "-extfile", str(extensions), "-out", str(directory / CERTIFICATE_FILE),
    )  # fmt: skip
    request.unlink()
    extensions.unlink()
    (directory / HOSTNAMES_FILE).write_text("\n".join(hostnames) + "\n")
    print(f"credentials: issued the {purpose} certificate for {', '.join(hostnames)}")


def accepted_callers(tokens: dict[str, str]) -> str:
    """`accepted-callers.json`: every caller's token hash, so a verifier never holds a token."""
    return json.dumps({credential_hash(token): caller for caller, token in tokens.items()}, indent=2) + "\n"
