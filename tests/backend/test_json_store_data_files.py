"""Where editable data files are written and read (`SENTINEL_DATA_FILES_DIR`).

Covers `backend.config.resolved_data_files_dir`, `json_store.load_data_file`'s
fallback to the bundled seed, and that the SDR and satellite-radio files follow
the setting when it is set before `backend` is imported (the native launcher's
contract).
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

from backend.config import Settings, resolved_data_files_dir, settings
from backend.services import json_store
from backend.services.json_store import load_data_file

REPO_ROOT = Path(__file__).resolve().parents[2]


class TestResolvedDataFilesDir:
    def test_unset_means_the_bundled_backend_data_folder(self, monkeypatch):
        monkeypatch.setattr(settings, "sentinel_data_files_dir", "")
        assert resolved_data_files_dir() == REPO_ROOT / "backend" / "data"
        assert resolved_data_files_dir() == json_store.BUNDLED_DATA_DIR

    def test_a_relative_path_resolves_against_the_repo_root(self, monkeypatch):
        monkeypatch.setattr(settings, "sentinel_data_files_dir", "var/data-files")
        assert resolved_data_files_dir() == REPO_ROOT / "var" / "data-files"

    def test_an_absolute_path_is_used_as_is(self, monkeypatch, tmp_path: Path):
        monkeypatch.setattr(settings, "sentinel_data_files_dir", str(tmp_path))
        assert resolved_data_files_dir() == tmp_path

    def test_it_is_read_from_the_sentinel_data_files_dir_variable(self, monkeypatch, tmp_path: Path):
        monkeypatch.setenv("SENTINEL_DATA_FILES_DIR", str(tmp_path))
        assert Settings(_env_file=None).sentinel_data_files_dir == str(tmp_path)

    def test_it_defaults_to_empty(self, monkeypatch):
        monkeypatch.delenv("SENTINEL_DATA_FILES_DIR", raising=False)
        assert Settings(_env_file=None).sentinel_data_files_dir == ""


class TestLoadDataFile:
    def test_the_edited_file_wins_over_the_seed(self, tmp_path: Path):
        edited = tmp_path / "edited.json"
        seed = tmp_path / "seed.json"
        edited.write_text(json.dumps({"from": "edited"}))
        seed.write_text(json.dumps({"from": "seed"}))
        assert load_data_file(edited, seed) == {"from": "edited"}

    def test_a_missing_edited_file_reads_the_seed(self, tmp_path: Path):
        seed = tmp_path / "seed.json"
        seed.write_text(json.dumps({"from": "seed"}))
        assert load_data_file(tmp_path / "missing.json", seed) == {"from": "seed"}

    def test_neither_file_gives_an_empty_dict(self, tmp_path: Path):
        assert load_data_file(tmp_path / "a.json", tmp_path / "b.json") == {}

    def test_neither_file_gives_the_default_when_one_is_passed(self, tmp_path: Path):
        assert load_data_file(tmp_path / "a.json", tmp_path / "b.json", default=[]) == []

    def test_a_broken_edited_file_is_not_replaced_by_the_seed(self, tmp_path: Path):
        # The edited copy exists, so it is the source of truth even when it is
        # unreadable: falling back would quietly undo the operator's edits.
        edited = tmp_path / "edited.json"
        seed = tmp_path / "seed.json"
        edited.write_text("{not json")
        seed.write_text(json.dumps({"from": "seed"}))
        assert load_data_file(edited, seed) == {}


def test_an_unset_setting_keeps_the_files_in_backend_data():
    # The test run sets no SENTINEL_DATA_FILES_DIR, as under Docker.
    assert json_store.DATA_FILES_DIR == json_store.BUNDLED_DATA_DIR


def test_the_files_follow_the_setting_when_set_before_import(tmp_path: Path):
    # The paths are fixed at import, so this imports in a fresh interpreter.
    data_files_dir = tmp_path / "data-files"
    script = (
        "import json\n"
        "from backend.services import json_store\n"
        "from sentinel_sdr.services import sdr_data\n"
        "from sentinel_space.services import sat_radio\n"
        "print(json.dumps({\n"
        "  'data_files_dir': str(json_store.DATA_FILES_DIR),\n"
        "  'bundled': str(json_store.BUNDLED_DATA_DIR),\n"
        "  'frequencies': str(sdr_data.FREQUENCIES_FILE),\n"
        "  'frequencies_seed': str(sdr_data.FREQUENCIES_SEED_FILE),\n"
        "  'bandplan': str(sdr_data.BANDPLAN_FILE),\n"
        "  'bandplan_seed': str(sdr_data.BANDPLAN_SEED_FILE),\n"
        "  'radio': str(sat_radio.RADIO_FILE),\n"
        "  'radio_seed': str(sat_radio.RADIO_SEED_FILE),\n"
        "}))\n"
    )
    environment = {**os.environ, "SENTINEL_DATA_FILES_DIR": str(data_files_dir), "PYTHONPATH": str(REPO_ROOT)}
    completed = subprocess.run(
        [sys.executable, "-c", script],
        cwd=REPO_ROOT,
        env=environment,
        capture_output=True,
        text=True,
        check=True,
    )
    paths = json.loads(completed.stdout.strip().splitlines()[-1])
    bundled = REPO_ROOT / "backend" / "data"

    assert paths["data_files_dir"] == str(data_files_dir)
    assert paths["bundled"] == str(bundled)
    assert paths["frequencies"] == str(data_files_dir / "sdr_frequencies.json")
    assert paths["bandplan"] == str(data_files_dir / "sdr_bandplan.json")
    assert paths["radio"] == str(data_files_dir / "satellite_radio.json")
    assert paths["frequencies_seed"] == str(bundled / "sdr_frequencies.json")
    assert paths["bandplan_seed"] == str(bundled / "sdr_bandplan.json")
    assert paths["radio_seed"] == str(bundled / "satellite_radio.json")
