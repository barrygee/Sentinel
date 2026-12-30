"""Write (or check) `docs/reference/api-access-matrix.md`: who may call each route of the suite.

The platform's own copy covers only the routes it has without a section. This one builds the
app with all five sections, from the same request-guard policy (`sentinel/backend/security/guard-policy.json`).
A route no rule covers fails the run: the app would refuse to start with it.

    PYTHONPATH=sentinel uv run python scripts/api_access_matrix.py          # write it
    PYTHONPATH=sentinel uv run python scripts/api_access_matrix.py --check  # CI: exit 1 if stale
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parents[1]
MATRIX_PATH = APP_ROOT / "docs" / "reference" / "api-access-matrix.md"

# The web build's folders are routes too. Set before the platform is imported, which reads it.
os.environ["SPA_DIST_DIRECTORY"] = str(APP_ROOT / "spa-dist")

# Both from the script: importing it first sets the environment SDR Manager's app needs to build.
from backend.scripts.guard_policy_artifacts import load_policy, render_matrix  # noqa: E402

# What the platform's page says about itself, and what is true of this one.
PLATFORM_WORDING = {
    "`backend/security/guard-policy.json`": "the platform's `sentinel/backend/security/guard-policy.json`",
    "`backend/scripts/guard_policy_artifacts.py`": "`scripts/api_access_matrix.py`",
    "(../security-guard.md)": "(https://github.com/barrygee/sentinel-platform/blob/main/docs/security-guard.md)",
}


def suite_matrix() -> tuple[str, list[str]]:
    """The access matrix as Markdown, and every route no rule covers.

    Raises:
        ValueError: the platform's wording has changed, so the page would describe the wrong files.
    """
    matrix, unclassified = render_matrix(load_policy())
    for platform_text, suite_text in PLATFORM_WORDING.items():
        if platform_text not in matrix:
            raise ValueError(f"the platform's matrix no longer says {platform_text}: update PLATFORM_WORDING")
        matrix = matrix.replace(platform_text, suite_text)
    return matrix, unclassified


def main(arguments: list[str] | None = None) -> int:
    """Write the matrix, or with `--check` report whether it is current (exit 1 if not)."""
    parser = argparse.ArgumentParser(description="Write or check the suite's API access matrix.")
    parser.add_argument("--check", action="store_true", help="fail if the page is stale or a route has no rule")
    parsed = parser.parse_args(arguments)

    matrix, unclassified = suite_matrix()
    problems = [f"no rule in the guard policy: {route}" for route in unclassified]
    current = MATRIX_PATH.read_text(encoding="utf-8") if MATRIX_PATH.exists() else None
    if current != matrix:
        if parsed.check:
            problems.append(f"{MATRIX_PATH.relative_to(APP_ROOT)} is stale: run scripts/api_access_matrix.py")
        else:
            MATRIX_PATH.write_text(matrix, encoding="utf-8")
            print(f"wrote {MATRIX_PATH.relative_to(APP_ROOT)}")
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
