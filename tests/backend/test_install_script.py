"""install.sh's command line (task 2.9): help, and the options it refuses before changing anything.

The install itself downloads and builds, so it is not run here; shellcheck
checks the script in CI (the `shellcheck` job).
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
INSTALL_SCRIPT = REPO_ROOT / "install.sh"

pytestmark = pytest.mark.skipif(shutil.which("bash") is None, reason="needs bash")


def run_install(*arguments: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(INSTALL_SCRIPT), *arguments],
        capture_output=True,
        text=True,
        check=False,
        timeout=30,
    )


def test_is_executable() -> None:
    assert INSTALL_SCRIPT.stat().st_mode & 0o111


def test_help_prints_the_header_comment() -> None:
    result = run_install("--help")

    assert result.returncode == 0
    assert "Usage: ./install.sh [options]" in result.stdout
    assert "--decoders LIST" in result.stdout


@pytest.mark.parametrize(
    ("arguments", "message"),
    [
        (["--decoders", "aprs,sonar"], "unknown decoder 'sonar'"),
        (["--decoders"], "--decoders needs a list"),
        (["--user", "Bad User"], "is not a plain account name"),
        (["--frobnicate"], "unknown option: --frobnicate"),
    ],
)
def test_refuses_bad_options_before_doing_anything(
    arguments: list[str], message: str
) -> None:
    result = run_install(*arguments)

    assert result.returncode == 1
    assert message in result.stderr
    assert "==>" not in result.stdout
