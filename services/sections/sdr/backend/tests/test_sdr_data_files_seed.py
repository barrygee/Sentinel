"""The SDR frequency and band-plan files fall back to their bundled seed copy.

With `SENTINEL_DATA_FILES_DIR` set, the edited files live in the data folder and
do not exist until the first edit; until then the copy in backend/data is read.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from sentinel_sdr.services import sdr_data


@pytest.fixture()
def data_folders(tmp_path: Path, monkeypatch) -> tuple[Path, Path]:
    """Point the edited files at one folder and their seeds at another."""
    edited_dir = tmp_path / "edited"
    seed_dir = tmp_path / "seed"
    edited_dir.mkdir()
    seed_dir.mkdir()
    monkeypatch.setattr(sdr_data, "FREQUENCIES_FILE", edited_dir / "sdr_frequencies.json")
    monkeypatch.setattr(sdr_data, "BANDPLAN_FILE", edited_dir / "sdr_bandplan.json")
    monkeypatch.setattr(sdr_data, "FREQUENCIES_SEED_FILE", seed_dir / "sdr_frequencies.json")
    monkeypatch.setattr(sdr_data, "BANDPLAN_SEED_FILE", seed_dir / "sdr_bandplan.json")
    return edited_dir, seed_dir


SEED_BAND = {"name": "Seed band", "low_hz": 1, "high_hz": 2}
EDITED_BAND = {"name": "Edited band", "low_hz": 3, "high_hz": 4}


class TestBandPlan:
    def test_reads_the_seed_until_an_edited_copy_exists(self, data_folders):
        _, seed_dir = data_folders
        (seed_dir / "sdr_bandplan.json").write_text(json.dumps({"bandPlan": [SEED_BAND]}))
        assert sdr_data.load_sdr_bandplan_file() == [SEED_BAND]

    def test_the_edited_copy_wins_once_written(self, data_folders):
        edited_dir, seed_dir = data_folders
        (seed_dir / "sdr_bandplan.json").write_text(json.dumps({"bandPlan": [SEED_BAND]}))

        assert sdr_data.write_sdr_bandplan_file([EDITED_BAND]) is True

        assert json.loads((edited_dir / "sdr_bandplan.json").read_text())["bandPlan"] == [EDITED_BAND]
        assert sdr_data.load_sdr_bandplan_file() == [EDITED_BAND]
        # The seed in the checkout is never written.
        assert json.loads((seed_dir / "sdr_bandplan.json").read_text()) == {"bandPlan": [SEED_BAND]}


class TestFrequencies:
    def test_reads_the_seed_until_an_edited_copy_exists(self, data_folders):
        _, seed_dir = data_folders
        (seed_dir / "sdr_frequencies.json").write_text(json.dumps({"groups": [{"name": "Seed group"}]}))
        assert sdr_data.load_sdr_frequencies_file() == {
            "groups": [{"name": "Seed group"}],
            "frequencies": [],
            "searchRanges": [],
        }

    def test_the_edited_copy_wins_over_the_seed(self, data_folders):
        edited_dir, seed_dir = data_folders
        (seed_dir / "sdr_frequencies.json").write_text(json.dumps({"groups": [{"name": "Seed group"}]}))
        (edited_dir / "sdr_frequencies.json").write_text(json.dumps({"groups": [{"name": "Edited group"}]}))
        assert sdr_data.load_sdr_frequencies_file()["groups"] == [{"name": "Edited group"}]

    def test_no_file_anywhere_reads_as_empty(self, data_folders):
        assert sdr_data.load_sdr_frequencies_file() == {"groups": [], "frequencies": [], "searchRanges": []}
