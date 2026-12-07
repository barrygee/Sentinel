"""
tests/backend/test_native_credentials_script.py

Unit tests for backend/scripts/native_credentials.py: the credentials a native
(no-Docker) Sentinel writes into its data folder's `credentials/` (plan task
2.3): the CA, the web page's and sdr-manager-local's certificates, each native
caller's token and the hashes the two verifiers accept. Runs the real
`openssl` command line tool, as the install does.
"""

from __future__ import annotations

import json
import os
import runpy
import stat
import subprocess
import sys
from pathlib import Path

import pytest

from backend.platform.service_access import DECODER_ACCESS
from backend.platform.service_credentials import credential_hash
from backend.scripts import generate_service_credentials as docker_setup
from backend.scripts import native_credentials as native

EXPECTED_CALLERS = ("core", "sdr-manager-remote", "sdr-manager-local", *DECODER_ACCESS)


@pytest.fixture(autouse=True)
def no_web_hostnames(monkeypatch):
    monkeypatch.delenv("SENTINEL_WEB_HOSTNAMES", raising=False)


@pytest.fixture
def credentials_root(tmp_path) -> Path:
    return tmp_path / "data" / "credentials"


def _mode(path: Path) -> int:
    return stat.S_IMODE(path.stat().st_mode)


def _subject_alternative_names(certificate: Path) -> str:
    return subprocess.run(
        ["openssl", "x509", "-noout", "-ext", "subjectAltName", "-in", str(certificate)],
        check=True, capture_output=True, text=True,
    ).stdout  # fmt: skip


def _verifies_against(certificate: Path, authority: Path) -> bool:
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


def _snapshot(root: Path) -> dict[str, tuple[int, int, bytes | None]]:
    """Every path's mode, modification time and (for files) content."""
    entries = {}
    for path in [root, *root.rglob("*")]:
        status = path.stat()
        content = path.read_bytes() if path.is_file() else None
        entries[str(path.relative_to(root))] = (
            stat.S_IMODE(status.st_mode),
            status.st_mtime_ns,
            content,
        )
    return entries


def _token(paths: native.NativeCredentialPaths, caller: str) -> str:
    return json.loads(paths.http_credentials_file(caller).read_text())["token"]


class TestPaths:
    def test_core_token_lives_in_the_main_process_folder(self, credentials_root):
        paths = native.NativeCredentialPaths(credentials_root)
        assert (
            paths.http_credentials_file("core")
            == credentials_root / "app" / "http-credentials.json"
        )

    def test_other_callers_get_their_own_folder(self, credentials_root):
        paths = native.NativeCredentialPaths(credentials_root)
        assert (
            paths.http_credentials_file("aprs-decoder")
            == credentials_root / "aprs-decoder" / "http-credentials.json"
        )
        assert (
            paths.caller_directory("sdr-manager-local")
            == paths.sdr_manager_local_directory
        )

    def test_app_certificate_and_key(self, credentials_root):
        paths = native.NativeCredentialPaths(credentials_root)
        assert paths.app_certificate == credentials_root / "app" / "certificate.pem"
        assert paths.app_private_key == credentials_root / "app" / "private-key.pem"
        assert (
            paths.certificate_authority_directory
            == credentials_root / "certificate-authority"
        )

    def test_sdr_manager_local_folder_holds_what_its_native_launcher_reads(
        self, credentials_root
    ):
        from sentinel_sdr_manager_local.native import CREDENTIAL_FILES

        paths = native.generate_native_credentials(credentials_root)
        for name in CREDENTIAL_FILES:
            assert (paths.sdr_manager_local_directory / name).is_file(), name


class TestHostnames:
    def test_built_in_names_only_by_default(self):
        assert native.app_hostnames() == ["localhost", "127.0.0.1"]

    def test_extra_names_are_trimmed_deduplicated_and_blanks_dropped(self):
        names = native.app_hostnames(
            [" 192.168.5.67 ", "", "localhost", "sentinel.local", "192.168.5.67"]
        )
        assert names == ["localhost", "127.0.0.1", "192.168.5.67", "sentinel.local"]

    def test_environment_unset_gives_no_names(self):
        assert native.web_hostnames_from_environment() == []

    def test_environment_list_is_trimmed_and_drops_blanks(self, monkeypatch):
        monkeypatch.setenv("SENTINEL_WEB_HOSTNAMES", "192.168.5.67, ,sentinel.local,")
        assert native.web_hostnames_from_environment() == [
            "192.168.5.67",
            "sentinel.local",
        ]


class TestGenerate:
    def test_every_native_caller_gets_a_distinct_token(self, credentials_root):
        paths = native.generate_native_credentials(credentials_root)
        assert native.native_callers() == EXPECTED_CALLERS
        tokens = {caller: _token(paths, caller) for caller in EXPECTED_CALLERS}
        assert len(set(tokens.values())) == len(EXPECTED_CALLERS)
        for caller in EXPECTED_CALLERS:
            assert (
                json.loads(paths.http_credentials_file(caller).read_text())["caller"]
                == caller
            )

    def test_no_token_for_in_process_sections_or_bus_users(self, credentials_root):
        native.generate_native_credentials(credentials_root)
        folders = {path.name for path in credentials_root.iterdir()}
        assert folders == {
            "certificate-authority",
            "app",
            "sdr-manager-remote",
            "sdr-manager-local",
            *DECODER_ACCESS,
        }
        assert not list(credentials_root.rglob("nats-credentials.json"))
        assert not list(credentials_root.rglob("guard-state-password"))

    def test_both_verifiers_accept_every_caller_by_hash(self, credentials_root):
        paths = native.generate_native_credentials(credentials_root)
        expected = {
            credential_hash(_token(paths, caller)): caller
            for caller in EXPECTED_CALLERS
        }
        for directory in (paths.app_directory, paths.sdr_manager_local_directory):
            accepted = json.loads((directory / "accepted-callers.json").read_text())
            assert accepted == expected
            # Hashes only: no verifier holds anyone's token.
            assert not set(accepted) & {
                _token(paths, caller) for caller in EXPECTED_CALLERS
            }

    def test_certificates_are_signed_by_the_ca_with_the_right_names(
        self, credentials_root
    ):
        paths = native.generate_native_credentials(
            credentials_root, ["192.168.5.67", "sentinel.local"]
        )
        authority = paths.certificate_authority_directory / "certificate.pem"
        assert _verifies_against(paths.app_certificate, authority)
        assert _verifies_against(
            paths.sdr_manager_local_directory / "certificate.pem", authority
        )
        app_names = _subject_alternative_names(paths.app_certificate)
        for name in (
            "DNS:localhost",
            "IP Address:127.0.0.1",
            "IP Address:192.168.5.67",
            "DNS:sentinel.local",
        ):
            assert name in app_names
        sdr_manager_names = _subject_alternative_names(
            paths.sdr_manager_local_directory / "certificate.pem"
        )
        assert "IP Address:127.0.0.1" in sdr_manager_names
        assert "192.168.5.67" not in sdr_manager_names
        for directory in (paths.app_directory, paths.sdr_manager_local_directory):
            assert (
                directory / "certificate-authority.pem"
            ).read_bytes() == authority.read_bytes()

    def test_every_folder_is_0700_and_every_file_0600_even_with_a_permissive_umask(
        self, credentials_root
    ):
        previous = os.umask(0o022)
        try:
            native.generate_native_credentials(credentials_root)
            assert os.umask(0o022) == 0o022, "the generation umask must be restored"
        finally:
            os.umask(previous)
        for path in [credentials_root, *credentials_root.rglob("*")]:
            assert _mode(path) == (0o700 if path.is_dir() else 0o600), path

    def test_loosened_permissions_are_tightened_again(self, credentials_root):
        paths = native.generate_native_credentials(credentials_root)
        paths.app_private_key.chmod(0o644)
        paths.app_directory.chmod(0o755)
        native.generate_native_credentials(credentials_root)
        assert _mode(paths.app_private_key) == 0o600
        assert _mode(paths.app_directory) == 0o700

    def test_a_second_run_changes_nothing(self, credentials_root):
        native.generate_native_credentials(credentials_root, ["sentinel.local"])
        before = _snapshot(credentials_root)
        native.generate_native_credentials(credentials_root, ["sentinel.local"])
        assert _snapshot(credentials_root) == before

    def test_a_host_name_change_reissues_only_the_app_certificate(
        self, credentials_root
    ):
        paths = native.generate_native_credentials(credentials_root)
        app_certificate = paths.app_certificate.read_bytes()
        sdr_manager_certificate = (
            paths.sdr_manager_local_directory / "certificate.pem"
        ).read_bytes()
        tokens = {caller: _token(paths, caller) for caller in EXPECTED_CALLERS}
        native.generate_native_credentials(credentials_root, ["192.168.5.67"])
        assert paths.app_certificate.read_bytes() != app_certificate
        assert "IP Address:192.168.5.67" in _subject_alternative_names(
            paths.app_certificate
        )
        assert (
            paths.sdr_manager_local_directory / "certificate.pem"
        ).read_bytes() == sdr_manager_certificate
        assert {caller: _token(paths, caller) for caller in EXPECTED_CALLERS} == tokens

    def test_a_replaced_ca_reissues_both_certificates_and_refreshes_the_copies(
        self, credentials_root, tmp_path
    ):
        paths = native.generate_native_credentials(credentials_root)
        # Stands in for a CA carried over from Docker: same files, a different key.
        other_authority, _ = docker_setup.ensure_certificate_authority(
            tmp_path / "other-ca"
        )
        authority_directory = paths.certificate_authority_directory
        for name in ("certificate.pem", "private-key.pem"):
            (authority_directory / name).write_bytes(
                (tmp_path / "other-ca" / name).read_bytes()
            )
        assert not _verifies_against(paths.app_certificate, other_authority)
        native.generate_native_credentials(credentials_root)
        for directory in (paths.app_directory, paths.sdr_manager_local_directory):
            assert _verifies_against(directory / "certificate.pem", other_authority)
            assert (
                directory / "certificate-authority.pem"
            ).read_bytes() == other_authority.read_bytes()

    def test_an_existing_ca_is_kept(self, credentials_root):
        paths = native.generate_native_credentials(credentials_root)
        authority = (
            paths.certificate_authority_directory / "private-key.pem"
        ).read_bytes()
        native.generate_native_credentials(credentials_root)
        assert (
            paths.certificate_authority_directory / "private-key.pem"
        ).read_bytes() == authority

    @pytest.mark.parametrize(
        "broken_content",
        [
            "not json",
            json.dumps(["a", "list"]),
            json.dumps({"caller": "ais-decoder", "token": 42}),
            "{}",
        ],
        ids=["invalid-json", "not-an-object", "token-not-a-string", "no-token"],
    )
    def test_a_broken_token_file_gets_a_new_token_and_the_lists_follow(
        self, credentials_root, broken_content
    ):
        paths = native.generate_native_credentials(credentials_root)
        old_token = _token(paths, "ais-decoder")
        paths.http_credentials_file("ais-decoder").write_text(broken_content)
        native.generate_native_credentials(credentials_root)
        new_token = _token(paths, "ais-decoder")
        assert new_token and new_token != old_token
        accepted = json.loads(
            (paths.app_directory / "accepted-callers.json").read_text()
        )
        assert accepted[credential_hash(new_token)] == "ais-decoder"
        assert credential_hash(old_token) not in accepted

    def test_a_missing_token_file_reads_as_no_token(self, tmp_path):
        assert native._read_token(tmp_path / "absent.json") == ""

    def test_an_openssl_failure_raises_and_restores_the_umask(
        self, credentials_root, monkeypatch
    ):
        def failing_openssl(*arguments):
            raise subprocess.CalledProcessError(1, ["openssl", *arguments])

        monkeypatch.setattr(docker_setup, "_openssl", failing_openssl)
        previous = os.umask(0o022)
        try:
            with pytest.raises(subprocess.CalledProcessError):
                native.generate_native_credentials(credentials_root)
            assert os.umask(0o022) == 0o022
        finally:
            os.umask(previous)


class TestCommandLine:
    @pytest.mark.parametrize("arguments", [[], ["one", "two"]], ids=["none", "two"])
    def test_wrong_arguments_print_usage_and_exit_2(
        self, arguments, capsys, tmp_path, monkeypatch
    ):
        monkeypatch.chdir(tmp_path)
        assert native.main(arguments) == 2
        assert (
            "usage: python -m backend.scripts.native_credentials"
            in capsys.readouterr().err
        )
        assert not list(tmp_path.iterdir())

    def test_generates_into_the_given_folder_with_the_environment_names(
        self, credentials_root, monkeypatch
    ):
        monkeypatch.setenv("SENTINEL_WEB_HOSTNAMES", "sentinel.local")
        assert native.main([str(credentials_root)]) == 0
        paths = native.NativeCredentialPaths(credentials_root)
        assert "DNS:sentinel.local" in _subject_alternative_names(paths.app_certificate)

    def test_runs_as_a_module(self, credentials_root, monkeypatch):
        monkeypatch.setattr(sys, "argv", ["native_credentials", str(credentials_root)])
        monkeypatch.delitem(
            sys.modules, "backend.scripts.native_credentials", raising=False
        )
        with pytest.raises(SystemExit) as exit_info:
            runpy.run_module("backend.scripts.native_credentials", run_name="__main__")
        assert exit_info.value.code == 0
        assert (credentials_root / "app" / "certificate.pem").is_file()
