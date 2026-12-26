"""`sentinel reset-transmit-login` (`sentinel_app.transmit_login_reset`), against the mesh's real table."""

from __future__ import annotations

import os
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest
from sentinel_meshcore.store.tables import MeshSendingLogin
from sqlalchemy import create_engine

from sentinel_app import transmit_login_reset
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.transmit_login_reset import reset_transmit_login


@pytest.fixture
def paths(tmp_path: Path) -> NativeAppPaths:
    return NativeAppPaths(tmp_path / "checkout", tmp_path / "data", tmp_path / "sentinel.env")


def make_database(paths: NativeAppPaths, with_table: bool = True, with_login: bool = True) -> None:
    paths.database.parent.mkdir(parents=True, exist_ok=True)
    if with_table:
        engine = create_engine(f"sqlite:///{paths.database}")
        MeshSendingLogin.__table__.create(engine)
        engine.dispose()
    else:
        paths.database.write_bytes(b"")
    if with_login:
        with closing(sqlite3.connect(paths.database)) as connection, connection:
            connection.execute(
                "INSERT INTO mesh_sending_login (id, username, salt, password_hash) VALUES (1, 'barney', 'aa', 'bb')"
            )


def logins(paths: NativeAppPaths) -> int:
    with closing(sqlite3.connect(paths.database)) as connection:
        return connection.execute("SELECT count(*) FROM mesh_sending_login").fetchone()[0]


def reset(paths: NativeAppPaths, answer: str = "y", **steps) -> int:
    return reset_transmit_login(paths, lambda _question: answer, **{"is_root": lambda: False, **steps})


@pytest.mark.parametrize("answer", ["y", " YES "])
def test_a_yes_removes_the_login(paths, answer, capsys):
    make_database(paths)
    assert reset(paths, answer) == 0
    assert logins(paths) == 0
    assert "Login removed" in capsys.readouterr().out


@pytest.mark.parametrize("answer", ["", "n", "yep"])
def test_anything_else_leaves_it(paths, answer):
    make_database(paths)
    assert reset(paths, answer) == 1
    assert logins(paths) == 1


def test_with_no_terminal_it_leaves_it(paths):
    make_database(paths)

    def no_terminal(_question: str) -> str:
        raise EOFError

    assert reset_transmit_login(paths, no_terminal, lambda: False) == 1
    assert logins(paths) == 1


@pytest.mark.parametrize("with_table", [True, False])
def test_says_when_none_was_set(paths, with_table, capsys):
    make_database(paths, with_table, with_login=False)
    assert reset(paths) == 0
    assert "No transmit login was set" in capsys.readouterr().out


def test_without_a_database_it_makes_none(paths, capsys):
    assert reset(paths) == 1
    assert not paths.database.exists()
    assert "it is made when Sentinel first starts" in capsys.readouterr().err


@pytest.mark.parametrize(("owner", "expected"), [(997, ["switch", 1]), (0, [])])
def test_root_becomes_the_databases_owner_before_touching_it(paths, monkeypatch, owner, expected):
    make_database(paths)
    real_stat = Path.stat
    owned = os.stat_result((0o100640, 0, 0, 1, owner, owner, 0, 0, 0, 0))
    monkeypatch.setattr(
        Path, "stat", lambda self, **options: owned if self == paths.database else real_stat(self, **options)
    )
    steps: list = []
    assert reset(paths, is_root=lambda: True, switch_user=lambda _path: steps.extend(["switch", logins(paths)])) == 0
    assert steps == expected
    assert logins(paths) == 0


def test_the_defaults_find_the_installs_database_and_the_real_user(paths, monkeypatch):
    make_database(paths)
    monkeypatch.setattr(transmit_login_reset, "native_app_paths", lambda: paths)
    monkeypatch.setattr(transmit_login_reset.os, "geteuid", lambda: 501)
    assert reset_transmit_login(ask=lambda _question: "y") == 0
    assert logins(paths) == 0
