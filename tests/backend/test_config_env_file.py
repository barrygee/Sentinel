"""`Settings` reads `.env`, ignoring keys that are not app settings (backend/config.py)."""

import logging

import pytest

from backend.config import Settings, warn_about_retired_environment_variables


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


class TestRetiredEnvironmentVariables:
    """`warn_about_retired_environment_variables`: renamed variables are ignored, with a warning."""

    def test_warns_about_a_set_old_ais_key_and_names_its_replacement(self, caplog):
        with caplog.at_level(logging.WARNING, logger="backend.config"):
            found = warn_about_retired_environment_variables(
                {"AISSTREAM_API_KEY": "old-key"}
            )
        assert found == ["AISSTREAM_API_KEY"]
        assert len(caplog.records) == 1
        assert caplog.records[0].levelno == logging.WARNING
        assert "AISSTREAM_API_KEY is no longer read" in caplog.messages[0]
        assert "AIS_API_KEY" in caplog.messages[0]
        # The value is a secret: it must never reach the log.
        assert "old-key" not in caplog.text

    @pytest.mark.parametrize(
        "environment",
        [
            {},
            {"AISSTREAM_API_KEY": ""},
            {"AISSTREAM_API_KEY": "   "},
            {"AIS_API_KEY": "new-key"},
        ],
        ids=["absent", "blank", "whitespace", "only-the-new-name"],
    )
    def test_is_silent_when_the_old_name_holds_nothing(self, caplog, environment):
        with caplog.at_level(logging.WARNING, logger="backend.config"):
            found = warn_about_retired_environment_variables(environment)
        assert found == []
        assert caplog.records == []

    def test_old_ais_key_is_not_read_into_settings(self, tmp_path, monkeypatch):
        monkeypatch.delenv("AIS_API_KEY", raising=False)
        monkeypatch.setenv("AISSTREAM_API_KEY", "old-key")
        loaded = Settings(_env_file=tmp_path / "missing.env")
        assert loaded.ais_api_key == ""

    def test_new_ais_key_is_read_into_settings(self, tmp_path, monkeypatch):
        monkeypatch.setenv("AIS_API_KEY", "new-key")
        loaded = Settings(_env_file=tmp_path / "missing.env")
        assert loaded.ais_api_key == "new-key"

    def test_defaults_to_the_process_environment(self, monkeypatch):
        monkeypatch.setenv("AISSTREAM_API_KEY", "old-key")
        assert warn_about_retired_environment_variables() == ["AISSTREAM_API_KEY"]
