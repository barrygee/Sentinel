"""Gives this app's backend tests the platform's fixtures (`client`, `db_setup`, `core_is_up`...).

They come from the submodule's own `conftest.py`, so both repos test against the
same app: the platform's composer with every installed component, which here
is all of them.
"""

from __future__ import annotations

import os
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import pytest

APP_ROOT = Path(__file__).parent
PLATFORM_CONFTEST = APP_ROOT / "sentinel" / "conftest.py"

# Serve this app's web build, as the launcher does. Without it the platform looks in its own folder,
# which has none, and the route golden lacks the build's mounts. Must be set before the app is imported.
os.environ["SPA_DIST_DIRECTORY"] = str(APP_ROOT / "spa-dist")


def pytest_configure(config: pytest.Config) -> None:
    """Load the platform's conftest as a plugin, so its fixtures apply to every test here.

    By file, not `import conftest`: that name is already this file's.

    Raises:
        pytest.UsageError: the submodule has not been fetched.
    """
    spec = spec_from_file_location("platform_conftest", PLATFORM_CONFTEST)
    if not PLATFORM_CONFTEST.is_file() or spec is None or spec.loader is None:
        raise pytest.UsageError("sentinel/ is empty: run `git submodule update --init`")
    platform_conftest = module_from_spec(spec)
    spec.loader.exec_module(platform_conftest)
    config.pluginmanager.register(platform_conftest, "platform_conftest")


@pytest.fixture(autouse=True)
def isolate_sdr_data_files(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep tests from overwriting the SDR seed files, which are in the submodule's `backend/data/`.

    Saving a frequency or the band plan also writes its data file, at the path
    `sdr_data` holds when it is called. So both paths, and the bundled seeds
    read while they are missing, point into a folder of the test's own: each
    test starts from no file at all.
    """
    from sentinel_sdr.services import sdr_data

    for data_file in ("FREQUENCIES_FILE", "FREQUENCIES_SEED_FILE"):
        monkeypatch.setattr(sdr_data, data_file, tmp_path / "sdr_frequencies.json")
    for data_file in ("BANDPLAN_FILE", "BANDPLAN_SEED_FILE"):
        monkeypatch.setattr(sdr_data, data_file, tmp_path / "sdr_bandplan.json")
