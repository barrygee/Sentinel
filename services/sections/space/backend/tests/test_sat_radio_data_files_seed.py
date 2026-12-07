"""The satellite-radio file falls back to its bundled seed copy.

With `SENTINEL_DATA_FILES_DIR` set, the edited file lives in the data folder and
does not exist until the first edit; until then the copy in backend/data is read.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from sentinel_space.services import sat_radio


@pytest.fixture()
def radio_files(tmp_path: Path, monkeypatch) -> tuple[Path, Path]:
    """Point the edited file and its seed at two separate temporary files."""
    edited_file = tmp_path / "edited" / "satellite_radio.json"
    seed_file = tmp_path / "seed" / "satellite_radio.json"
    seed_file.parent.mkdir()
    monkeypatch.setattr(sat_radio, "RADIO_FILE", edited_file)
    monkeypatch.setattr(sat_radio, "RADIO_SEED_FILE", seed_file)
    return edited_file, seed_file


def test_reads_the_seed_until_an_edited_copy_exists(radio_files):
    _, seed_file = radio_files
    seed_file.write_text(json.dumps({"25544": {"downlink_hz": 145800000}}))
    assert sat_radio.load_radio_file() == {"25544": {"downlink_hz": 145800000}}


def test_the_edited_copy_wins_once_written(radio_files):
    edited_file, seed_file = radio_files
    seed_file.write_text(json.dumps({"25544": {"downlink_hz": 145800000}}))

    assert sat_radio.write_radio_file({"43017": {"downlink_hz": 435350000}}) is True

    assert edited_file.exists()
    assert sat_radio.load_radio_file() == {"43017": {"downlink_hz": 435350000}}
    # The seed in the checkout is never written.
    assert json.loads(seed_file.read_text()) == {"25544": {"downlink_hz": 145800000}}


def test_no_file_anywhere_reads_as_empty(radio_files):
    assert sat_radio.load_radio_file() == {}
