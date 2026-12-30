"""The order the sections' and the platform's modules start in, and that sections stay apart.

What each module does in its own hooks is tested in its own repo.
"""

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from tests.in_process_app import IN_PROCESS_LIFECYCLES

APP_ROOT = Path(__file__).resolve().parents[1]


def test_modules_run_core_first_and_sections_after_the_radio_hub():
    # prepare: core's schema/settings before section seeders; start: the
    # config file sync (core) before anything resumes radios.
    assert [module.name for module in IN_PROCESS_LIFECYCLES] == [
        "loop-lag",
        "core",
        "sdr",
        "space",
        "radio",
        "sdr-manager-remote",
        "comms",
        "sea",
        "air",
    ]


@pytest.mark.parametrize(
    ("section_package", "own_packages"),
    [
        ("sentinel_air", ("sentinel_air",)),
        ("sentinel_space", ("sentinel_space",)),
        ("sentinel_sea", ("sentinel_sea",)),
        # MeshCore is a library Comms hosts, not a section (ADR 0012).
        ("sentinel_comms", ("sentinel_comms", "sentinel_meshcore")),
        ("sentinel_sdr", ("sentinel_sdr",)),
    ],
)
def test_importing_one_section_loads_no_other(section_package: str, own_packages: tuple[str, ...]):
    """Sections meet only through the bus, so one must not load another, nor the radio hub.

    In a fresh interpreter: this one has already imported them all.
    """
    probe = (
        "import json, sys\n"
        f"import {section_package}.module\n"
        "print(json.dumps([name for name in sys.modules"
        " if name.startswith(('backend.modules.', 'sentinel_'))]))\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", probe],
        cwd=APP_ROOT,
        env={**os.environ, "PYTHONPATH": str(APP_ROOT / "sentinel")},
        capture_output=True,
        text=True,
        check=True,
    )
    loaded = json.loads(result.stdout.strip().splitlines()[-1])

    assert f"{section_package}.module" in loaded
    # Of core's modules, only the manifest helper.
    assert [name for name in loaded if not name.startswith(own_packages)] == ["backend.modules.manifest"]
