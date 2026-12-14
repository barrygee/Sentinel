"""`Settings` reads `.env`, ignoring keys that are not app settings (backend/config.py)."""

from backend.config import Settings


def test_keys_that_are_not_settings_are_ignored(tmp_path, monkeypatch):
    # A real environment variable would win over the file under test.
    monkeypatch.delenv("CORE_INTERNAL_URL", raising=False)
    env_file = tmp_path / ".env"
    env_file.write_text(
        "SOME_OTHER_TOOL=space,land,air\nCORE_INTERNAL_URL=http://127.0.0.1:9000\n"
    )

    loaded = Settings(_env_file=env_file)

    assert loaded.core_internal_url == "http://127.0.0.1:9000"
    assert not hasattr(loaded, "some_other_tool")


def test_the_ais_key_is_read_into_settings(tmp_path, monkeypatch):
    monkeypatch.setenv("AIS_API_KEY", "new-key")
    loaded = Settings(_env_file=tmp_path / "missing.env")
    assert loaded.ais_api_key == "new-key"
