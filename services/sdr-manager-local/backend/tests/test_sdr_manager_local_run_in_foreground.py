"""Tests for `native.run_in_foreground`: what `sentinel run sdr-manager-local` does before it serves.

The native environment and uvicorn are replaced with recording fakes;
`test_sdr_manager_local_native` and `test_sdr_manager_local_tls` test those.

Run with:  uv run --project backend pytest services/sdr-manager-local/backend/tests/test_sdr_manager_local_run_in_foreground.py
"""

from __future__ import annotations

from pathlib import Path

import pytest

from sentinel_sdr_manager_local import native, run_server

CREDENTIAL_NAMES = (
    "http-credentials.json",
    "accepted-callers.json",
    "certificate-authority.pem",
    "certificate.pem",
    "private-key.pem",
)


@pytest.fixture
def home(tmp_path: Path) -> Path:
    return tmp_path / "home"


@pytest.fixture(autouse=True)
def data_directory(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Sentinel's data folder, moved into the test's folder so no real install is read on any OS."""
    folder = tmp_path / "data"
    monkeypatch.setenv("SENTINEL_DATA_DIRECTORY", str(folder))
    monkeypatch.delenv("SENTINEL_ENV_FILE", raising=False)
    return folder


@pytest.fixture
def credentials(data_directory: Path) -> Path:
    """Where native_credentials writes sdr-manager-local's files."""
    return data_directory.resolve() / "credentials" / "sdr-manager-local"


@pytest.fixture
def checkout(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    folder = tmp_path / "Sentinel"
    folder.mkdir()
    monkeypatch.setattr(native, "find_checkout", lambda: folder)
    return folder


@pytest.fixture
def started(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """What happened, in order: the environment applied (with its checkout), then serving."""
    order: list[str] = []
    monkeypatch.setattr(native, "apply_native_environment", lambda paths: order.append(f"environment {paths.checkout}"))
    monkeypatch.setattr(run_server, "main", lambda: order.append("serve"))
    return order


def test_sets_the_environment_before_serving(
    home: Path, checkout: Path, credentials: Path, started: list[str], capsys: pytest.CaptureFixture[str]
) -> None:
    credentials.mkdir(parents=True)
    for name in CREDENTIAL_NAMES:
        (credentials / name).write_text("x")

    assert native.run_in_foreground(home) == 0

    assert started == [f"environment {checkout}", "serve"]
    assert capsys.readouterr().err == ""


def test_without_its_certificate_it_says_it_cant_serve_https(
    home: Path, checkout: Path, credentials: Path, started: list[str], capsys: pytest.CaptureFixture[str]
) -> None:
    # run_server then refuses to start (its own tests): this says why first.
    assert native.run_in_foreground(home) == 0

    error = capsys.readouterr().err
    assert (
        "http-credentials.json, accepted-callers.json, certificate-authority.pem, certificate.pem, "
        f"private-key.pem missing from {credentials}" in error
    )
    assert "so SDR Manager can't serve HTTPS" in error
    assert "backend.scripts.native_credentials" in error
    assert started == [f"environment {checkout}", "serve"]


def test_with_its_certificate_but_no_sign_in_files_it_says_sentinel_cant_see_it(
    home: Path, checkout: Path, credentials: Path, started: list[str], capsys: pytest.CaptureFixture[str]
) -> None:
    credentials.mkdir(parents=True)
    for name in ("certificate.pem", "private-key.pem"):
        (credentials / name).write_text("x")

    assert native.run_in_foreground(home) == 0

    error = capsys.readouterr().err
    assert "http-credentials.json, accepted-callers.json, certificate-authority.pem missing" in error
    assert "so Sentinel can't see this machine's SDRs (other machines still can)" in error
    assert "so SDR Manager can't serve HTTPS" not in error
    assert started == [f"environment {checkout}", "serve"]
