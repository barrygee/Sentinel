"""The standalone MeshCore app (``sentinel_meshcore.standalone`` and ``__main__``).

What matters: it runs with no Sentinel at all; its sources come from a JSON
file in the same shape Sentinel keeps them, and an unreadable or invalid file
stops it with a clear message (exit 2) rather than starting with no sources;
and it listens on loopback unless told otherwise.
"""

from __future__ import annotations

import json
import runpy
import sqlite3
import sys
from pathlib import Path

import pytest
import uvicorn
from fastapi.testclient import TestClient

from sentinel_meshcore import __main__ as entry_point
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.standalone import (
    API_PREFIX,
    StandaloneSettings,
    create_standalone_app,
    load_meshcore_config,
)


@pytest.fixture(autouse=True)
def clean_environment(monkeypatch, tmp_path):
    """No MESHCORE_* from the developer's shell, and no meshcore.env in the working folder."""
    for name in ("MESHCORE_HOST", "MESHCORE_PORT", "MESHCORE_CONFIG_FILE", "MESHCORE_DATABASE_FILE"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.chdir(tmp_path)


def write_config(tmp_path, document) -> object:
    path = tmp_path / "mesh.json"
    path.write_text(document if isinstance(document, str) else json.dumps(document), encoding="utf-8")
    return path


class TestLoadConfig:
    def test_no_file_means_no_sources(self):
        assert load_meshcore_config(None) == MeshcoreConfig()

    def test_reads_the_same_shape_sentinel_keeps(self, tmp_path):
        path = write_config(tmp_path, {"brokers": [{"id": "lan", "host": "10.0.0.5"}], "retentionMinutes": 6})
        config = load_meshcore_config(path)
        assert [broker.id for broker in config.brokers] == ["lan"]
        assert config.retention_minutes == 6

    def test_missing_file_is_refused_naming_it(self, tmp_path):
        path = tmp_path / "absent.json"
        with pytest.raises(ValueError, match="absent.json"):
            load_meshcore_config(path)

    def test_file_that_is_not_json_is_refused(self, tmp_path):
        with pytest.raises(ValueError, match="can't use"):
            load_meshcore_config(write_config(tmp_path, "{not json"))

    def test_invalid_configuration_is_refused(self, tmp_path):
        with pytest.raises(ValueError, match="host name or IP address"):
            load_meshcore_config(write_config(tmp_path, {"brokers": [{"id": "x", "host": "http://x/"}]}))


class TestStandaloneApp:
    def test_serves_status_under_its_own_prefix(self):
        config = MeshcoreConfig.model_validate({"brokers": [{"id": "lan", "host": "10.0.0.5"}]})
        app = create_standalone_app(config)
        assert isinstance(app.state.meshcore, MeshcoreContainer)
        response = TestClient(app).get(f"{API_PREFIX}/status")
        assert response.status_code == 200
        assert response.json()["configured"] is True

    def test_without_a_config_has_no_sources(self):
        body = TestClient(create_standalone_app()).get("/api/mesh/status").json()
        assert (body["configured"], body["configError"], body["sources"]) == (False, None, [])

    def test_creates_its_database_and_prunes_while_it_runs(self, tmp_path):
        database_file = tmp_path / "own.db"
        app = create_standalone_app(database_file=database_file)
        with TestClient(app):
            with sqlite3.connect(database_file) as connection:
                tables = {name for (name,) in connection.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            assert {"mesh_packets", "mesh_nodes"} <= tables
            assert app.state.meshcore._prune_task is not None
        assert app.state.meshcore._prune_task is None


class TestSettings:
    def test_defaults_to_loopback_and_no_sources_file(self):
        settings = StandaloneSettings()
        assert (settings.host, settings.port, settings.config_file) == ("127.0.0.1", 8000, None)

    def test_reads_meshcore_environment_variables(self, monkeypatch, tmp_path):
        monkeypatch.setenv("MESHCORE_HOST", "0.0.0.0")
        monkeypatch.setenv("MESHCORE_PORT", "8123")
        monkeypatch.setenv("MESHCORE_CONFIG_FILE", str(tmp_path / "mesh.json"))
        settings = StandaloneSettings()
        assert (settings.host, settings.port, settings.config_file) == ("0.0.0.0", 8123, tmp_path / "mesh.json")

    def test_reads_a_meshcore_env_file_in_the_working_folder(self, tmp_path):
        (tmp_path / "meshcore.env").write_text("MESHCORE_PORT=8200\n", encoding="utf-8")
        assert StandaloneSettings().port == 8200

    def test_database_file_defaults_to_the_working_folder_and_can_be_moved(self, monkeypatch, tmp_path):
        assert StandaloneSettings().database_file == Path("meshcore.db")
        monkeypatch.setenv("MESHCORE_DATABASE_FILE", str(tmp_path / "elsewhere.db"))
        assert StandaloneSettings().database_file == tmp_path / "elsewhere.db"


class TestEntryPoint:
    @pytest.fixture()
    def served(self, monkeypatch):
        calls: list[dict] = []
        monkeypatch.setattr(uvicorn, "run", lambda app, **options: calls.append({"app": app, **options}))
        return calls

    def test_runs_the_app_on_the_configured_address(self, monkeypatch, tmp_path, served):
        monkeypatch.setenv("MESHCORE_PORT", "8124")
        monkeypatch.setenv(
            "MESHCORE_CONFIG_FILE", str(write_config(tmp_path, {"brokers": [{"id": "lan", "host": "10.0.0.5"}]}))
        )
        assert entry_point.main() == 0
        [call] = served
        assert (call["host"], call["port"]) == ("127.0.0.1", 8124)
        assert call["app"].state.meshcore.config.has_source is True

    def test_unusable_sources_file_exits_2_without_serving(self, monkeypatch, tmp_path, served, capsys):
        monkeypatch.setenv("MESHCORE_CONFIG_FILE", str(tmp_path / "absent.json"))
        assert entry_point.main() == 2
        assert served == []
        assert "MeshCore live map: can't use" in capsys.readouterr().err

    def test_python_dash_m_exits_with_mains_status(self, monkeypatch, tmp_path, served):
        monkeypatch.setenv("MESHCORE_CONFIG_FILE", str(tmp_path / "absent.json"))
        monkeypatch.setattr(sys, "argv", ["sentinel_meshcore"])
        monkeypatch.delitem(sys.modules, "sentinel_meshcore.__main__", raising=False)
        with pytest.raises(SystemExit) as exit_info:
            runpy.run_module("sentinel_meshcore", run_name="__main__")
        assert exit_info.value.code == 2
