"""Golden tests: the exact systemd units and LaunchAgents a native install writes.

Any change to the text, intended or not, shows up here as a diff. After a
deliberate, reviewed change, rewrite the goldens with
`SENTINEL_UPDATE_UNIT_GOLDENS=1 uv run --project backend pytest services/app/backend/tests/test_sentinel_app_service_unit_goldens.py`
and review the diff before committing it.
"""

from __future__ import annotations

import difflib
import os
from collections.abc import Mapping
from pathlib import Path

import pytest

from sentinel_app.native_paths import default_paths
from sentinel_app.service_units.launchd import launch_agents
from sentinel_app.service_units.layout import ServiceLayout
from sentinel_app.service_units.systemd import systemd_units

GOLDEN_DIRECTORY = Path(__file__).parent / "golden" / "service_units"
UPDATE_VARIABLE = "SENTINEL_UPDATE_UNIT_GOLDENS"

# The recommended Linux checkout and a typical Mac one.
LINUX_LAYOUT = ServiceLayout(checkout=Path("/opt/sentinel"), paths=default_paths("linux", Path("/opt/sentinel")))
MACOS_LAYOUT = ServiceLayout(
    checkout=Path("/Users/operator/code/Sentinel"),
    paths=default_paths("darwin", Path("/Users/operator/code/Sentinel")),
)

RENDERED_SETS: dict[str, Mapping[str, str | bytes]] = {
    "systemd": systemd_units(LINUX_LAYOUT),
    "launchd": launch_agents(MACOS_LAYOUT),
}


def _as_bytes(contents: str | bytes) -> bytes:
    return contents.encode("utf-8") if isinstance(contents, str) else contents


def _golden_cases() -> list[tuple[str, str]]:
    return [(set_name, file_name) for set_name, files in RENDERED_SETS.items() for file_name in files]


@pytest.mark.parametrize(("set_name", "file_name"), _golden_cases())
def test_rendered_file_matches_its_golden(set_name: str, file_name: str) -> None:
    rendered = _as_bytes(RENDERED_SETS[set_name][file_name])
    golden_path = GOLDEN_DIRECTORY / set_name / file_name
    if os.environ.get(UPDATE_VARIABLE) == "1":
        golden_path.parent.mkdir(parents=True, exist_ok=True)
        golden_path.write_bytes(rendered)
    assert golden_path.is_file(), f"no golden for {set_name}/{file_name}; run with {UPDATE_VARIABLE}=1"
    expected = golden_path.read_bytes()
    if rendered != expected:
        diff = difflib.unified_diff(
            expected.decode("utf-8").splitlines(keepends=True),
            rendered.decode("utf-8").splitlines(keepends=True),
            fromfile=f"golden/{set_name}/{file_name} (expected)",
            tofile=f"golden/{set_name}/{file_name} (actual)",
        )
        pytest.fail("".join(diff))


@pytest.mark.parametrize("set_name", sorted(RENDERED_SETS))
def test_no_golden_is_left_over_from_a_file_no_longer_written(set_name: str) -> None:
    golden_root = GOLDEN_DIRECTORY / set_name
    on_disk = {path.relative_to(golden_root).as_posix() for path in golden_root.rglob("*") if path.is_file()}

    assert on_disk == set(RENDERED_SETS[set_name])
