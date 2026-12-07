"""`sentinel reset-password` (`sentinel_app.password_reset`).

The SDR Manager reset itself has its own tests; these check the database
check, the drop from root to the database's owner and the order of steps.
"""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from sentinel_sdr_manager_local.native import NativePaths

from sentinel_app import password_reset
from sentinel_app.password_reset import become_owner, reset_password


@pytest.fixture
def paths(tmp_path: Path) -> NativePaths:
    return NativePaths(tmp_path / "checkout", tmp_path / "data", tmp_path / "sentinel.env", tmp_path / "log")


def make_database(paths: NativePaths) -> None:
    paths.data_directory.mkdir(parents=True)
    paths.database.write_bytes(b"")


class Steps:
    """Records the order of the injected steps."""

    def __init__(self) -> None:
        self.order: list[str] = []

    def switch_user(self, path: Path) -> None:
        self.order.append(f"switch:{path.name}")

    def prepare(self, paths: NativePaths) -> None:
        self.order.append("prepare")

    def clear(self) -> int:
        self.order.append("clear")
        return 0


def test_without_a_database_it_stops_before_anything(paths: NativePaths, capsys: pytest.CaptureFixture[str]) -> None:
    steps = Steps()

    exit_code = reset_password(paths, lambda: True, steps.switch_user, steps.prepare, steps.clear)

    assert exit_code == 1
    assert steps.order == []
    assert "it is made when SDR Manager first starts" in capsys.readouterr().err


def test_as_root_it_becomes_the_databases_owner_before_preparing(
    paths: NativePaths, monkeypatch: pytest.MonkeyPatch
) -> None:
    make_database(paths)
    steps = Steps()
    real_stat = Path.stat
    monkeypatch.setattr(
        Path,
        "stat",
        lambda self, **kwargs: (
            os.stat_result((0o100640, 0, 0, 1, 997, 997, 0, 0, 0, 0))
            if self == paths.database
            else real_stat(self, **kwargs)
        ),
    )

    assert reset_password(paths, lambda: True, steps.switch_user, steps.prepare, steps.clear) == 0

    assert steps.order == ["switch:sdr-manager-local.db", "prepare", "clear"]


def test_as_root_with_a_root_owned_database_it_stays_root(paths: NativePaths, monkeypatch: pytest.MonkeyPatch) -> None:
    make_database(paths)
    steps = Steps()
    real_stat = Path.stat
    monkeypatch.setattr(
        Path,
        "stat",
        lambda self, **kwargs: (
            os.stat_result((0o100640, 0, 0, 1, 0, 0, 0, 0, 0, 0))
            if self == paths.database
            else real_stat(self, **kwargs)
        ),
    )

    reset_password(paths, lambda: True, steps.switch_user, steps.prepare, steps.clear)

    assert steps.order == ["prepare", "clear"]


def test_as_a_normal_user_it_switches_nothing_and_returns_the_resets_code(paths: NativePaths) -> None:
    make_database(paths)
    steps = Steps()

    exit_code = reset_password(paths, lambda: False, steps.switch_user, steps.prepare, lambda: 1)

    assert exit_code == 1
    assert steps.order == ["prepare"]


def test_become_owner_drops_groups_then_group_then_user(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    target = tmp_path / "owned"
    target.write_text("")
    status = target.stat()
    calls: list[tuple[str, object]] = []
    monkeypatch.setattr(password_reset.os, "setgroups", lambda groups: calls.append(("setgroups", groups)))
    monkeypatch.setattr(password_reset.os, "setgid", lambda group_id: calls.append(("setgid", group_id)))
    monkeypatch.setattr(password_reset.os, "setuid", lambda user_id: calls.append(("setuid", user_id)))

    become_owner(target)

    assert calls == [("setgroups", []), ("setgid", status.st_gid), ("setuid", status.st_uid)]


def test_the_defaults_find_the_native_paths_and_run_sdr_managers_reset(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    native = NativePaths(tmp_path, tmp_path / "data", tmp_path / "sentinel.env", tmp_path / "log")
    make_database(native)
    prepared: list[NativePaths] = []
    monkeypatch.setattr(password_reset, "native_paths", lambda: native)
    monkeypatch.setattr(password_reset, "apply_native_environment", prepared.append)
    monkeypatch.setattr("sentinel_sdr_manager_local.reset_password.main", lambda: 0)

    assert reset_password(is_root=lambda: False, prepare=password_reset.apply_native_environment) == 0
    assert prepared == [native]


def test_the_default_clear_runs_sdr_managers_own_command(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("sentinel_sdr_manager_local.reset_password.main", lambda: 5)

    assert password_reset._clear_password() == 5
