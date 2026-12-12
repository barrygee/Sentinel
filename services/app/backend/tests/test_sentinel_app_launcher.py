"""Preparing the native main app's process before `backend` is imported (`sentinel_app.launcher`)."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

from sentinel_app import launcher
from sentinel_app.launcher import (
    ADSB_DECODER_HOST,
    ADSB_DECODER_PORT,
    find_checkout,
    fixed_environment,
    native_environment,
    prepare_process,
    read_env_file,
)
from sentinel_app.native_paths import NativeAppPaths

CHECKOUT = Path("/opt/sentinel")


def paths_in(folder: Path, log_directory: Path | None = None) -> NativeAppPaths:
    return NativeAppPaths(
        env_file=folder / "sentinel.env",
        data_directory=folder / "data",
        log_directory=log_directory,
    )


class TestFindCheckout:
    def test_the_checkout_is_four_folders_above_the_package(self) -> None:
        module_file = CHECKOUT / "services/app/backend/sentinel_app/launcher.py"

        assert find_checkout(module_file) == CHECKOUT

    def test_the_real_checkout_holds_the_backend_package(self) -> None:
        assert (find_checkout() / "backend" / "config.py").is_file()


class TestReadEnvFile:
    def test_a_missing_file_reads_as_empty(self, tmp_path: Path) -> None:
        assert read_env_file(tmp_path / "absent.env") == {}

    def test_values_are_read_and_blank_ones_are_empty_strings(self, tmp_path: Path) -> None:
        env_file = tmp_path / "sentinel.env"
        env_file.write_text("# a comment\nSENTINEL_COMPONENTS=air,sea\nAISSTREAM_API_KEY=\nBARE_KEY\n")

        assert read_env_file(env_file) == {"SENTINEL_COMPONENTS": "air,sea", "AISSTREAM_API_KEY": "", "BARE_KEY": ""}


class TestFixedEnvironment:
    def test_paths_point_into_the_data_folder_and_the_checkout(self, tmp_path: Path) -> None:
        paths = paths_in(tmp_path)

        environment = fixed_environment(paths, CHECKOUT, 8080)

        assert environment["DB_PATH"] == str(paths.database)
        assert environment["APP_CONFIG_PATH"] == str(paths.live_config_file)
        assert environment["OFFLINE_TILES_DIR"] == str(paths.tiles_directory)
        assert environment["RECORDINGS_DIRECTORY"] == str(paths.recordings_directory)
        assert environment["SENTINEL_DATA_FILES_DIR"] == str(paths.data_directory / "data-files")
        assert environment["DOCS_SOURCE_DIRECTORY"] == str(CHECKOUT)

    def test_the_app_advertises_its_own_port_on_loopback(self, tmp_path: Path) -> None:
        assert fixed_environment(paths_in(tmp_path), CHECKOUT, 9123)["CORE_INTERNAL_URL"] == "http://127.0.0.1:9123"

    def test_nothing_points_at_docker_only_services(self, tmp_path: Path) -> None:
        environment = fixed_environment(paths_in(tmp_path), CHECKOUT, 8080)

        for docker_only in (
            "SENTINEL_CORE_URL",
            "SERVICE_INTERNAL_URL",
            "LEGACY_DB_PATH",
            "GUARD_TRUSTED_PROXIES",
            "GUARD_INTERNAL_NETWORKS",
            "GUARD_CONTAINER_NETWORKS",
        ):
            assert environment[docker_only] == "", docker_only

    def test_the_guard_uses_the_combined_profile_and_loopback_operators(self, tmp_path: Path) -> None:
        environment = fixed_environment(paths_in(tmp_path), CHECKOUT, 8080)

        assert environment["GUARD_PROFILE"] == "sentinel"
        # Not the compose default, which also trusts the Docker host's bridge address.
        assert environment["GUARD_OPERATOR_IPS"] == "127.0.0.1/32,::1/128"

    def test_credential_files_are_where_native_credentials_writes_them(self, tmp_path: Path) -> None:
        from backend.scripts.credential_files import CERTIFICATE_AUTHORITY_FILE
        from backend.scripts.native_credentials import NativeCredentialPaths

        paths = paths_in(tmp_path)
        written = NativeCredentialPaths(paths.credentials_directory)

        environment = fixed_environment(paths, CHECKOUT, 8080)

        assert environment["ACCEPTED_CALLERS_FILE"] == str(written.app_directory / "accepted-callers.json")
        assert environment["SERVICE_HTTP_CREDENTIALS_FILE"] == str(written.http_credentials_file("core"))
        # Its own token, never core's: sdr-manager-local refuses core.
        assert environment["SDR_MANAGER_REMOTE_HTTP_CREDENTIALS_FILE"] == str(
            written.http_credentials_file("sdr-manager-remote")
        )
        assert environment["INTERNAL_CERTIFICATE_AUTHORITY_FILE"] == str(
            written.app_directory / CERTIFICATE_AUTHORITY_FILE
        )

    def test_a_stale_docker_credential_path_in_the_env_file_loses(self, tmp_path: Path) -> None:
        stale_values = {"ACCEPTED_CALLERS_FILE": "/run/service-credentials/accepted-callers.json"}

        environment = native_environment(paths_in(tmp_path), stale_values, CHECKOUT, 8080)

        assert environment["ACCEPTED_CALLERS_FILE"].startswith(str(paths_in(tmp_path).credentials_directory))


class TestNativeEnvironment:
    def test_env_file_values_pass_through(self, tmp_path: Path) -> None:
        environment = native_environment(paths_in(tmp_path), {"SENTINEL_COMPONENTS": "air"}, CHECKOUT, 8080)

        assert environment["SENTINEL_COMPONENTS"] == "air"

    def test_fixed_values_beat_a_stale_docker_line_in_the_env_file(self, tmp_path: Path) -> None:
        stale_values = {
            "SENTINEL_CORE_URL": "http://app:8000",
            "GUARD_PROFILE": "core",
            "DB_PATH": "/app/data/sentinel.db",
        }

        environment = native_environment(paths_in(tmp_path), stale_values, CHECKOUT, 8080)

        assert environment["SENTINEL_CORE_URL"] == ""
        assert environment["GUARD_PROFILE"] == "sentinel"
        assert environment["DB_PATH"] == str(paths_in(tmp_path).database)

    def test_the_hubs_decoder_sockets_listen_on_loopback_only(self, tmp_path: Path) -> None:
        # The raw PCM / voice-audio sockets carry no credential; a .env line
        # carried over from Docker must not open them to the network.
        environment = native_environment(paths_in(tmp_path), {"DECODER_SOCKETS_BIND_HOST": "0.0.0.0"}, CHECKOUT, 8080)

        assert environment["DECODER_SOCKETS_BIND_HOST"] == "127.0.0.1"

    def test_decoders_are_told_to_dial_the_address_the_sockets_listen_on(self, tmp_path: Path) -> None:
        from urllib.parse import urlsplit

        environment = native_environment(paths_in(tmp_path), {}, CHECKOUT, 8080)

        # The hub advertises CORE_INTERNAL_URL (SERVICE_INTERNAL_URL is empty)
        # as the host decoders dial: it must be the address the sockets bind.
        assert environment["SERVICE_INTERNAL_URL"] == ""
        assert urlsplit(environment["CORE_INTERNAL_URL"]).hostname == environment["DECODER_SOCKETS_BIND_HOST"]

    def test_air_reads_off_grid_aircraft_from_the_local_adsb_decoder_by_default(self) -> None:
        from backend.config import Settings

        # The code's default is where `sentinel run decoder adsb` serves it.
        expected = f"http://{ADSB_DECODER_HOST}:{ADSB_DECODER_PORT}/data/aircraft.json"

        assert Settings(_env_file=None).adsb_offgrid_url == expected

    def test_the_env_file_may_point_air_at_another_adsb_receiver(self, tmp_path: Path) -> None:
        elsewhere = {"ADSB_OFFGRID_URL": "http://192.168.1.30:8080/data/aircraft.json"}

        environment = native_environment(paths_in(tmp_path), elsewhere, CHECKOUT, 8080)

        assert environment["ADSB_OFFGRID_URL"] == "http://192.168.1.30:8080/data/aircraft.json"


class TestPrepareProcess:
    @pytest.fixture(autouse=True)
    def restore_process_state(self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
        # monkeypatch puts the working directory and sys.path back after each test.
        monkeypatch.chdir(tmp_path)
        monkeypatch.setattr(sys, "path", list(sys.path))

    def test_sets_the_environment_creates_the_folders_and_moves_into_the_data_folder(self, tmp_path: Path) -> None:
        paths = paths_in(tmp_path, log_directory=tmp_path / "logs")
        paths.env_file.write_text("SENTINEL_COMPONENTS=space\nSENTINEL_CORE_URL=http://app:8000\n")
        target: dict[str, str] = {}

        prepare_process(paths, 8080, target, CHECKOUT)

        assert target["SENTINEL_COMPONENTS"] == "space"
        assert target["SENTINEL_CORE_URL"] == ""
        assert target["DB_PATH"] == str(paths.database)
        for directory in paths.writable_directories():
            assert directory.is_dir(), directory
        assert Path.cwd() == paths.data_directory.resolve()

    def test_a_variable_already_exported_wins(self, tmp_path: Path) -> None:
        target = {"SENTINEL_CORE_URL": "http://127.0.0.1:9000", "GUARD_ENABLED": "false"}

        prepare_process(paths_in(tmp_path), 8080, target, CHECKOUT)

        assert target["SENTINEL_CORE_URL"] == "http://127.0.0.1:9000"
        assert target["GUARD_ENABLED"] == "false"

    def test_works_with_no_env_file(self, tmp_path: Path) -> None:
        target: dict[str, str] = {}

        prepare_process(paths_in(tmp_path), 8080, target, CHECKOUT)

        assert target["GUARD_PROFILE"] == "sentinel"

    def test_puts_the_checkout_first_on_the_import_path_once(self, tmp_path: Path) -> None:
        prepare_process(paths_in(tmp_path), 8080, {}, CHECKOUT)
        prepare_process(paths_in(tmp_path), 8080, {}, CHECKOUT)

        assert sys.path[0] == str(CHECKOUT)
        assert sys.path.count(str(CHECKOUT)) == 1

    def test_defaults_to_the_real_checkout_and_environment(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
    ) -> None:
        monkeypatch.setattr(launcher, "find_checkout", lambda: CHECKOUT)
        saved_environment = dict(os.environ)
        os.environ.pop("DOCS_SOURCE_DIRECTORY", None)
        try:
            prepare_process(paths_in(tmp_path), 8080)

            assert os.environ["DOCS_SOURCE_DIRECTORY"] == str(CHECKOUT)
        finally:
            # It wrote every fixed value into the real environment: put it back as it was.
            os.environ.clear()
            os.environ.update(saved_environment)
