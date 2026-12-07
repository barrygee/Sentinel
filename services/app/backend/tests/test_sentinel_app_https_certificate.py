"""The HTTPS certificate for the native main app's :8444 listener (`sentinel_app.https_certificate`)."""

from __future__ import annotations

import logging
import subprocess
from collections.abc import Iterable
from pathlib import Path

import pytest
from backend.scripts.native_credentials import NativeCredentialPaths

from sentinel_app import https_certificate
from sentinel_app.listeners import TlsFiles


def test_returns_the_app_certificate_and_key_from_the_credentials_folder(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    calls: list[tuple[Path, list[str]]] = []

    def fake_generate(root: Path, web_hostnames: Iterable[str] = ()) -> NativeCredentialPaths:
        calls.append((root, list(web_hostnames)))
        return NativeCredentialPaths(root)

    monkeypatch.setattr(https_certificate, "generate_native_credentials", fake_generate)
    monkeypatch.setenv("SENTINEL_WEB_HOSTNAMES", "sentinel.local, 192.168.1.20")

    tls = https_certificate.ensure_app_certificate(tmp_path / "credentials")

    assert tls == TlsFiles(
        tmp_path / "credentials" / "app" / "certificate.pem", tmp_path / "credentials" / "app" / "private-key.pem"
    )
    # The certificate covers the names browsers open this machine by.
    assert calls == [(tmp_path / "credentials", ["sentinel.local", "192.168.1.20"])]


@pytest.mark.parametrize(
    "failure",
    [
        FileNotFoundError(2, "No such file or directory", "openssl"),
        PermissionError(13, "Permission denied"),
        subprocess.CalledProcessError(1, ["openssl", "req"]),
    ],
)
def test_a_failure_is_logged_and_gives_no_certificate(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, tmp_path: Path, failure: Exception
) -> None:
    def failing_generate(root: Path, web_hostnames: Iterable[str] = ()) -> NativeCredentialPaths:
        raise failure

    monkeypatch.setattr(https_certificate, "generate_native_credentials", failing_generate)

    with caplog.at_level(logging.WARNING, logger=https_certificate.__name__):
        assert https_certificate.ensure_app_certificate(tmp_path) is None

    assert "HTTPS is off" in caplog.text
    assert "serving HTTP only" in caplog.text


def test_a_failure_it_does_not_expect_is_not_hidden(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    def broken_generate(root: Path, web_hostnames: Iterable[str] = ()) -> NativeCredentialPaths:
        raise RuntimeError("a bug, not a missing openssl")

    monkeypatch.setattr(https_certificate, "generate_native_credentials", broken_generate)

    with pytest.raises(RuntimeError):
        https_certificate.ensure_app_certificate(tmp_path)
