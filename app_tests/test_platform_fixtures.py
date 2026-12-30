"""The app's root conftest.py: it brings in the platform's fixtures, or says why it can't."""

from pathlib import Path
from types import ModuleType

import pytest

APP_ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture()
def app_conftest(request: pytest.FixtureRequest) -> ModuleType:
    """The root conftest.py, as pytest loaded it for this run."""
    plugin = request.config.pluginmanager.get_plugin(str(APP_ROOT / "conftest.py"))
    assert plugin is not None
    return plugin


def test_the_platforms_own_conftest_is_loaded(request: pytest.FixtureRequest) -> None:
    platform_conftest = request.config.pluginmanager.get_plugin("platform_conftest")

    assert platform_conftest is not None
    assert Path(platform_conftest.__file__) == APP_ROOT / "sentinel" / "conftest.py"


def test_the_platforms_client_serves_sdr(client) -> None:
    response = client.get("/api/sdr/recordings")

    assert response.status_code == 200
    assert response.json() == []


def test_an_unfetched_submodule_says_how_to_fetch_it(
    app_conftest: ModuleType, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    config = pytest.Config.fromdictargs({}, [])
    monkeypatch.setattr(app_conftest, "PLATFORM_CONFTEST", tmp_path / "sentinel" / "conftest.py")

    with pytest.raises(pytest.UsageError, match="git submodule update --init"):
        app_conftest.pytest_configure(config)

    assert not config.pluginmanager.has_plugin("platform_conftest")
