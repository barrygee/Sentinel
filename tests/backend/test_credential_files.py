"""The certificate helpers of `backend/scripts/credential_files.py`.

Moved from the Docker credentials generator's tests when it was removed (ADR
0009, task 6.2). Runs the real `openssl` command line tool.
"""

from __future__ import annotations

import json
import subprocess
import time
from pathlib import Path

import pytest
from backend.platform.service_credentials import credential_hash
from backend.scripts import credential_files


def subject_alternative_names(certificate: Path) -> str:
    return subprocess.run(
        [
            "openssl",
            "x509",
            "-noout",
            "-ext",
            "subjectAltName",
            "-in",
            str(certificate),
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stdout


def verifies_against(certificate: Path, authority: Path) -> bool:
    result = subprocess.run(
        [
            "openssl",
            "verify",
            "-CAfile",
            str(authority),
            "-purpose",
            "sslserver",
            str(certificate),
        ],
        capture_output=True,
    )
    return result.returncode == 0


@pytest.fixture
def authority(tmp_path: Path) -> tuple[Path, Path]:
    return credential_files.ensure_certificate_authority(
        tmp_path / "certificate-authority"
    )


def issue(directory: Path, hostnames: list[str], authority: tuple[Path, Path]) -> Path:
    credential_files.ensure_server_certificate(directory, hostnames, *authority)
    return directory / credential_files.CERTIFICATE_FILE


class TestCertificateAuthority:
    def test_is_created_once_and_kept(self, tmp_path: Path) -> None:
        folder = tmp_path / "certificate-authority"
        certificate, _ = credential_files.ensure_certificate_authority(folder)
        before = certificate.read_bytes()

        credential_files.ensure_certificate_authority(folder)

        assert certificate.read_bytes() == before

    def test_one_missing_its_key_is_recreated(self, tmp_path: Path) -> None:
        folder = tmp_path / "certificate-authority"
        certificate, private_key = credential_files.ensure_certificate_authority(folder)
        before = certificate.read_bytes()
        private_key.unlink()

        credential_files.ensure_certificate_authority(folder)

        assert certificate.read_bytes() != before
        assert private_key.exists()


class TestServerCertificate:
    def test_is_signed_by_the_authority_for_every_name(
        self, tmp_path: Path, authority
    ) -> None:
        certificate = issue(
            tmp_path / "server", ["sentinel.lan", "192.168.1.2"], authority
        )

        assert verifies_against(certificate, authority[0])
        assert "DNS:sentinel.lan, IP Address:192.168.1.2" in subject_alternative_names(
            certificate
        )

    def test_a_current_certificate_is_kept(self, tmp_path: Path, authority) -> None:
        certificate = issue(tmp_path / "server", ["localhost"], authority)
        before = certificate.read_bytes()

        issue(tmp_path / "server", ["localhost"], authority)

        assert certificate.read_bytes() == before

    def test_changed_host_names_reissue_it(self, tmp_path: Path, authority) -> None:
        certificate = issue(tmp_path / "server", ["localhost"], authority)
        before = certificate.read_bytes()

        issue(tmp_path / "server", ["localhost", "sentinel.lan"], authority)

        assert certificate.read_bytes() != before
        assert "DNS:sentinel.lan" in subject_alternative_names(certificate)

    def test_one_near_expiry_is_reissued(
        self, tmp_path: Path, authority, monkeypatch
    ) -> None:
        certificate = issue(tmp_path / "server", ["localhost"], authority)
        before = certificate.read_bytes()
        # Longer than the certificate is valid for: "expiring" straight away.
        monkeypatch.setattr(
            credential_files,
            "RENEW_WHEN_EXPIRING_WITHIN_SECONDS",
            (credential_files.SERVER_CERTIFICATE_VALID_DAYS + 1) * 86400,
        )

        issue(tmp_path / "server", ["localhost"], authority)

        assert certificate.read_bytes() != before

    @pytest.mark.parametrize(
        "missing", ["private-key.pem", "hostnames.txt", "certificate.pem"]
    )
    def test_a_file_gone_missing_reissues_it(
        self, tmp_path: Path, authority, missing: str
    ) -> None:
        certificate = issue(tmp_path / "server", ["localhost"], authority)
        before = certificate.read_bytes()
        (tmp_path / "server" / missing).unlink()

        issue(tmp_path / "server", ["localhost"], authority)

        assert certificate.read_bytes() != before
        assert (tmp_path / "server" / missing).exists()

    @pytest.mark.parametrize(
        ("hostname", "expected"),
        [
            ("radio.lan", "DNS:radio.lan"),
            ("192.168.1.2", "IP:192.168.1.2"),
            ("fd00::7", "IP:fd00::7"),
        ],
    )
    def test_addresses_become_ip_names(self, hostname: str, expected: str) -> None:
        assert credential_files._subject_alternative_name(hostname) == expected


class TestCertificateExpiresAt:
    def test_reads_the_end_date_issued(self, tmp_path: Path, authority) -> None:
        certificate = issue(tmp_path / "server", ["localhost"], authority)

        remaining = credential_files.certificate_expires_at(certificate) - time.time()

        assert (
            abs(remaining - credential_files.SERVER_CERTIFICATE_VALID_DAYS * 86400)
            < 120
        )

    def test_space_padded_single_digit_day(self, monkeypatch) -> None:
        class Completed:
            stdout = "notAfter=Oct  2 12:30:06 2028 GMT\n"

        monkeypatch.setattr(
            credential_files, "_openssl", lambda *arguments: Completed()
        )

        assert credential_files.certificate_expires_at(Path("unused")) == 1854102606.0


class TestAcceptedCallers:
    def test_holds_each_token_only_as_its_hash(self) -> None:
        listed = json.loads(
            credential_files.accepted_callers(
                {"core": "token-a", "aprs-decoder": "token-b"}
            )
        )

        assert listed == {
            credential_hash("token-a"): "core",
            credential_hash("token-b"): "aprs-decoder",
        }
        assert "token-a" not in json.dumps(listed)
