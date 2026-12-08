"""Tests for `native.py`: where a native `sdr-manager-local` keeps its files and the environment it runs in.

Natively (ADR 0009) it shares the main app's data folder and `sentinel.env`,
reads its credentials from what `native_credentials` writes, reaches core on
the loopback service listener and trusts the main process as its one proxy.
Every home folder, data folder and checkout here is a temporary one.

Run with:  uv run --project backend pytest services/sdr-manager-local/backend/tests/test_sdr_manager_local_native.py
"""

from __future__ import annotations

import os
import sys
from collections.abc import Callable
from pathlib import Path

import pytest
from backend.platform.security.access import AccessRules
from backend.platform.security.policy import load_policy
from backend.platform.security.route_inventory import iter_routes
from fastapi import FastAPI
from sentinel_app.native_paths import UnsupportedPlatformError

from sentinel_sdr_manager_local import native
from sentinel_sdr_manager_local.native import (
    CREDENTIAL_FILES,
    NativePaths,
    apply_native_environment,
    checkout_librtlsdr,
    default_environment,
    find_checkout,
    fixed_environment,
    http_port,
    missing_credential_files,
    native_environment,
    native_paths,
    read_env_file,
)


@pytest.fixture
def checkout(tmp_path: Path) -> Path:
    folder = tmp_path / "Sentinel"
    (folder / "backend").mkdir(parents=True)
    (folder / "backend" / "pyproject.toml").write_text("[project]\n")
    return folder


@pytest.fixture
def home(tmp_path: Path) -> Path:
    return tmp_path / "home"


@pytest.fixture
def paths(home: Path, checkout: Path) -> NativePaths:
    return native_paths(home, checkout, environment={}, platform_name="darwin")


@pytest.fixture(autouse=True)
def no_port_override(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SDR_MANAGER_LOCAL_HTTP_PORT", raising=False)


class TestNativePaths:
    def test_on_macos_everything_is_in_the_users_library(self, home: Path, paths: NativePaths) -> None:
        sentinel_folder = home / "Library" / "Application Support" / "Sentinel"

        assert paths.sentinel_data_directory == sentinel_folder
        assert paths.env_file == sentinel_folder / "sentinel.env"
        assert paths.data_directory == sentinel_folder / "sdr-manager-local"
        assert paths.database == sentinel_folder / "sdr-manager-local" / "sdr-manager-local.db"
        assert paths.log_file == home / "Library" / "Logs" / "Sentinel" / "sdr-manager-local.log"

    def test_on_linux_it_uses_the_system_folders(self, home: Path, checkout: Path) -> None:
        paths = native_paths(home, checkout, environment={}, platform_name="linux")

        assert paths.sentinel_data_directory == Path("/var/lib/sentinel")
        assert paths.env_file == Path("/etc/sentinel/sentinel.env")
        assert paths.data_directory == Path("/var/lib/sentinel/sdr-manager-local")
        assert paths.credentials_directory == Path("/var/lib/sentinel/credentials/sdr-manager-local")

    def test_its_credentials_are_the_folder_native_credentials_writes_for_it(self, paths: NativePaths) -> None:
        # The same folder backend.scripts.native_credentials fills (NativeCredentialPaths).
        from backend.scripts.native_credentials import NativeCredentialPaths

        written = NativeCredentialPaths(paths.sentinel_data_directory / "credentials").sdr_manager_local_directory

        assert paths.credentials_directory == written

    def test_a_moved_data_folder_brings_its_own_sentinel_env(self, home: Path, checkout: Path, tmp_path: Path) -> None:
        moved = tmp_path / "dev-data"

        paths = native_paths(home, checkout, environment={"SENTINEL_DATA_DIRECTORY": str(moved)}, platform_name="linux")

        assert paths.sentinel_data_directory == moved.resolve()
        assert paths.env_file == moved.resolve() / "sentinel.env"
        assert paths.credentials_directory == moved.resolve() / "credentials" / "sdr-manager-local"

    def test_sentinel_env_file_moves_only_the_env_file(self, home: Path, checkout: Path, tmp_path: Path) -> None:
        env_file = tmp_path / "elsewhere.env"

        paths = native_paths(home, checkout, environment={"SENTINEL_ENV_FILE": str(env_file)}, platform_name="darwin")

        assert paths.env_file == env_file.resolve()
        assert paths.sentinel_data_directory == home / "Library" / "Application Support" / "Sentinel"

    def test_another_platform_is_refused(self, home: Path, checkout: Path) -> None:
        with pytest.raises(UnsupportedPlatformError):
            native_paths(home, checkout, environment={}, platform_name="win32")

    def test_defaults_to_the_users_home_this_checkout_and_the_real_environment(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
    ) -> None:
        monkeypatch.setenv("HOME", str(tmp_path))
        monkeypatch.setenv("SENTINEL_DATA_DIRECTORY", str(tmp_path / "data"))
        monkeypatch.delenv("SENTINEL_ENV_FILE", raising=False)
        monkeypatch.setattr(native, "find_checkout", lambda: tmp_path / "checkout")

        paths = native_paths()

        assert paths.log_file.is_relative_to(tmp_path / "Library")
        assert paths.checkout == tmp_path / "checkout"
        assert paths.sentinel_data_directory == (tmp_path / "data").resolve()


class TestFindCheckout:
    def test_the_checkout_this_package_is_installed_from(self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
        # From another folder, so the current-folder fallback can't pass for the checkout.
        monkeypatch.chdir(tmp_path)

        checkout = find_checkout()

        assert (checkout / "backend" / "pyproject.toml").is_file()
        assert (checkout / "services" / "sdr-manager-local" / "backend" / "sentinel_sdr_manager_local").is_dir()

    def test_four_folders_above_the_package(self, checkout: Path) -> None:
        module_file = (
            checkout / "services" / "sdr-manager-local" / "backend" / "sentinel_sdr_manager_local" / "native.py"
        )

        assert find_checkout(module_file) == checkout.resolve()

    def test_a_docker_compose_file_alone_is_not_a_checkout(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        # docker-compose.yml goes away with Docker (plan Phase 6); backend/pyproject.toml stays.
        folder = tmp_path / "Old"
        folder.mkdir()
        (folder / "docker-compose.yml").write_text("services: {}\n")
        elsewhere = tmp_path / "elsewhere"
        elsewhere.mkdir()
        monkeypatch.chdir(elsewhere)
        module_file = folder / "services" / "sdr-manager-local" / "backend" / "sentinel_sdr_manager_local" / "native.py"

        assert find_checkout(module_file) == elsewhere.resolve()

    def test_an_install_outside_a_checkout_falls_back_to_the_current_folder(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.chdir(tmp_path)
        module_file = tmp_path / "site-packages" / "a" / "b" / "sentinel_sdr_manager_local" / "native.py"

        assert find_checkout(module_file) == Path.cwd()


class TestReadEnvFile:
    def test_no_env_file_reads_as_empty(self, paths: NativePaths) -> None:
        assert read_env_file(paths) == {}

    def test_every_line_with_blank_and_bare_keys_as_empty_strings(self, paths: NativePaths) -> None:
        paths.env_file.parent.mkdir(parents=True)
        paths.env_file.write_text("SDR_MANAGER_LOCAL_MAX_DEVICES=4\nSENTINEL_WEB_HOSTNAMES=\nBARE_KEY\n# a comment\n")

        assert read_env_file(paths) == {
            "SDR_MANAGER_LOCAL_MAX_DEVICES": "4",
            "SENTINEL_WEB_HOSTNAMES": "",
            "BARE_KEY": "",
        }


class TestHttpPort:
    def test_8000_by_default(self) -> None:
        assert http_port({}) == 8000

    def test_from_env_file(self) -> None:
        assert http_port({"SDR_MANAGER_LOCAL_HTTP_PORT": "9000"}) == 9000

    def test_the_environment_wins_over_the_env_file(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setenv("SDR_MANAGER_LOCAL_HTTP_PORT", "9100")

        assert http_port({"SDR_MANAGER_LOCAL_HTTP_PORT": "9000"}) == 9100

    @pytest.mark.parametrize("raw_port", ["", "eighty", "-1", "80.5"])
    def test_a_value_that_is_not_a_port_number_falls_back_to_8000(self, raw_port: str) -> None:
        assert http_port({"SDR_MANAGER_LOCAL_HTTP_PORT": raw_port}) == 8000


class TestNativeEnvironment:
    def test_the_native_layout(self, paths: NativePaths) -> None:
        credentials = paths.credentials_directory

        assert native_environment(paths, {}) == {
            "PYTHONUNBUFFERED": "1",
            "DB_PATH": str(paths.database),
            "SENTINEL_CORE_URL": "http://127.0.0.1:8081",
            "SERVICE_INTERNAL_URL": "https://127.0.0.1:8000",
            "SDR_MANAGER_LOCAL_TLS_CERTIFICATE_FILE": str(credentials / "certificate.pem"),
            "SDR_MANAGER_LOCAL_TLS_PRIVATE_KEY_FILE": str(credentials / "private-key.pem"),
            "NATS_URL": "",
            "SERVICE_HTTP_CREDENTIALS_FILE": str(credentials / "http-credentials.json"),
            "ACCEPTED_CALLERS_FILE": str(credentials / "accepted-callers.json"),
            "INTERNAL_CERTIFICATE_AUTHORITY_FILE": str(credentials / "certificate-authority.pem"),
            "GUARD_PROFILE": "sdr_manager_local",
            "GUARD_REDIS_URL": "",
            "GUARD_REDIS_PASSWORD_FILE": "",
            "GUARD_TRUSTED_PROXIES": "127.0.0.1/32",
            "GUARD_TRUSTED_PROXY_DEPTH": "1",
            "GUARD_INTERNAL_NETWORKS": "",
            "GUARD_CONTAINER_NETWORKS": "",
            "GUARD_OPERATOR_IPS": "127.0.0.1/32,::1/128",
        }

    def test_the_main_process_on_loopback_is_its_one_trusted_proxy(self, paths: NativePaths) -> None:
        # The guard reads it as built here: a Docker gateway address left in
        # sentinel.env must not make a LAN address a trusted proxy.
        from backend.platform.security.config_builder import split_setting

        environment = native_environment(paths, {"GUARD_TRUSTED_PROXIES": "172.28.0.2"})

        assert split_setting(environment["GUARD_TRUSTED_PROXIES"]) == ["127.0.0.1/32"]
        assert environment["GUARD_TRUSTED_PROXY_DEPTH"] == "1"

    def test_docker_values_in_sentinel_env_never_win(self, paths: NativePaths) -> None:
        # A sentinel.env carried over from a Docker install names the compose
        # subnets, the guard's Redis and the gateway's TLS entrypoint.
        environment = native_environment(
            paths,
            {
                "GUARD_REDIS_URL": "redis://sentinel@redis:6379/0",
                "GUARD_PROFILE": "core",
                "GUARD_INTERNAL_NETWORKS": "172.28.0.0/24",
                "GUARD_CONTAINER_NETWORKS": "172.28.0.128/25",
                "SENTINEL_CORE_URL": "https://localhost:8443",
                "SDR_MANAGER_LOCAL_TLS_CERTIFICATE_FILE": "/run/service-credentials/certificate.pem",
            },
        )

        assert environment["GUARD_PROFILE"] == "sdr_manager_local"
        assert environment["GUARD_REDIS_URL"] == ""
        assert (environment["GUARD_INTERNAL_NETWORKS"], environment["GUARD_CONTAINER_NETWORKS"]) == ("", "")
        assert environment["SENTINEL_CORE_URL"] == "http://127.0.0.1:8081"
        assert environment["SDR_MANAGER_LOCAL_TLS_CERTIFICATE_FILE"] == str(
            paths.credentials_directory / "certificate.pem"
        )

    def test_passes_every_other_sentinel_env_value(self, paths: NativePaths) -> None:
        # backend.config never reads sentinel.env itself (it isn't the working
        # folder's .env), so the guard switches and the like reach it only here.
        environment = native_environment(
            paths, {"SDR_MANAGER_LOCAL_MAX_DEVICES": "4", "GUARD_ENABLED": "false", "NATS_URL": "tls://nats:4222"}
        )

        assert environment["SDR_MANAGER_LOCAL_MAX_DEVICES"] == "4"
        assert environment["GUARD_ENABLED"] == "false"
        assert environment["NATS_URL"] == ""

    def test_registers_on_loopback_on_the_port_it_serves(self, paths: NativePaths) -> None:
        environment = native_environment(paths, {"SDR_MANAGER_LOCAL_HTTP_PORT": "9000"})

        assert environment["SERVICE_INTERNAL_URL"] == "https://127.0.0.1:9000"

    def test_fixed_values_do_not_depend_on_sentinel_env(self, paths: NativePaths) -> None:
        assert fixed_environment(paths, 8000) == native_environment(paths, {})

    def test_its_guard_profile_classifies_every_route_it_serves(
        self, paths: NativePaths, sdr_manager_local_app_factory: Callable[[], FastAPI]
    ) -> None:
        # The guard refuses to start with an unclassified route, so a wrong
        # profile here means a native SDR Manager never starts.
        rules = AccessRules(load_policy(), native_environment(paths, {})["GUARD_PROFILE"])
        unclassified = [
            f"{entry.method} {entry.path}"
            for entry in iter_routes(sdr_manager_local_app_factory().routes)
            if rules.explicit_rule_for(entry.method, entry.path) is None
        ]

        assert unclassified == []


def _build_library(checkout: Path, name: str) -> Path:
    """A stand-in for the library build-librtlsdr.sh installs in `<checkout>/.native/lib`."""
    library = checkout / ".native" / "lib" / name
    library.parent.mkdir(parents=True, exist_ok=True)
    library.write_bytes(b"")
    return library


class TestCheckoutLibrtlsdr:
    def test_none_before_install_sh_built_it(self, checkout: Path) -> None:
        assert checkout_librtlsdr(checkout) is None

    def test_an_empty_native_lib_folder_has_none(self, checkout: Path) -> None:
        (checkout / ".native" / "lib").mkdir(parents=True)

        assert checkout_librtlsdr(checkout) is None

    @pytest.mark.parametrize("name", ["librtlsdr.so.0", "librtlsdr.0.dylib"])
    def test_finds_the_linux_or_the_macos_build(self, checkout: Path, name: str) -> None:
        library = _build_library(checkout, name)

        assert checkout_librtlsdr(checkout) == library

    def test_the_linux_name_comes_first(self, checkout: Path) -> None:
        _build_library(checkout, "librtlsdr.0.dylib")
        linux_library = _build_library(checkout, "librtlsdr.so.0")

        assert checkout_librtlsdr(checkout) == linux_library

    def test_other_names_in_the_folder_are_not_loaded(self, checkout: Path) -> None:
        # The unversioned names are development links; the versioned ones are what the tools link.
        _build_library(checkout, "librtlsdr.so")
        _build_library(checkout, "librtlsdr.dylib")

        assert checkout_librtlsdr(checkout) is None

    def test_a_folder_with_the_librarys_name_is_not_a_library(self, checkout: Path) -> None:
        (checkout / ".native" / "lib" / "librtlsdr.so.0").mkdir(parents=True)

        assert checkout_librtlsdr(checkout) is None


class TestDefaultEnvironment:
    def test_empty_without_a_built_library(self, paths: NativePaths) -> None:
        assert default_environment(paths) == {}

    def test_points_sdr_manager_at_the_checkouts_library(self, paths: NativePaths, checkout: Path) -> None:
        library = _build_library(checkout, "librtlsdr.so.0")

        assert default_environment(paths) == {"SDR_MANAGER_LOCAL_LIBRTLSDR_PATH": str(library)}
        assert native_environment(paths, {})["SDR_MANAGER_LOCAL_LIBRTLSDR_PATH"] == str(library)

    def test_sentinel_envs_library_wins(self, paths: NativePaths, checkout: Path) -> None:
        _build_library(checkout, "librtlsdr.so.0")

        environment = native_environment(paths, {"SDR_MANAGER_LOCAL_LIBRTLSDR_PATH": "/usr/lib/librtlsdr.so.0"})

        assert environment["SDR_MANAGER_LOCAL_LIBRTLSDR_PATH"] == "/usr/lib/librtlsdr.so.0"

    def test_a_blank_line_in_sentinel_env_turns_the_default_off(self, paths: NativePaths, checkout: Path) -> None:
        # Blank = SDR Manager's own search (Settings reads "" as unset), for an operator who wants the system's.
        _build_library(checkout, "librtlsdr.so.0")

        assert (
            native_environment(paths, {"SDR_MANAGER_LOCAL_LIBRTLSDR_PATH": ""})["SDR_MANAGER_LOCAL_LIBRTLSDR_PATH"]
            == ""
        )


class TestApplyNativeEnvironment:
    @pytest.fixture(autouse=True)
    def restore_process_state(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(sys, "path", list(sys.path))
        monkeypatch.chdir(Path.cwd())

    def test_sets_the_environment_creates_its_folder_and_moves_into_it(
        self, paths: NativePaths, checkout: Path
    ) -> None:
        paths.env_file.parent.mkdir(parents=True)
        paths.env_file.write_text("SDR_MANAGER_LOCAL_MAX_DEVICES=3\n")
        target: dict[str, str] = {}

        apply_native_environment(paths, target)

        assert target["DB_PATH"] == str(paths.database)
        assert target["SDR_MANAGER_LOCAL_MAX_DEVICES"] == "3"
        assert paths.data_directory.is_dir()
        assert sys.path[0] == str(checkout)

    def test_never_runs_in_the_checkout_so_a_leftover_docker_env_is_not_read(
        self, paths: NativePaths, checkout: Path
    ) -> None:
        # backend.config reads `.env` from the working folder.
        (checkout / ".env").write_text("GUARD_TRUSTED_PROXIES=172.28.0.2\n")

        apply_native_environment(paths, {})

        assert Path.cwd() == paths.data_directory.resolve()
        assert not (Path.cwd() / ".env").exists()

    def test_a_variable_already_set_wins(self, paths: NativePaths) -> None:
        target = {"SENTINEL_CORE_URL": "http://127.0.0.1:18081"}

        apply_native_environment(paths, target)

        assert target["SENTINEL_CORE_URL"] == "http://127.0.0.1:18081"

    def test_the_checkout_is_not_added_to_the_import_path_twice(self, paths: NativePaths, checkout: Path) -> None:
        sys.path.insert(0, str(checkout))

        apply_native_environment(paths, {})

        assert sys.path.count(str(checkout)) == 1

    def test_sets_the_process_environment_by_default(self, paths: NativePaths, monkeypatch: pytest.MonkeyPatch) -> None:
        # Recorded first, so every variable it sets is put back after the test.
        # setenv then delenv: a delenv of a variable that isn't set records
        # nothing, and the TLS paths would leak into later tests.
        for key in native_environment(paths, {}):
            monkeypatch.setenv(key, "")
            monkeypatch.delenv(key)

        apply_native_environment(paths)

        assert os.environ["DB_PATH"] == str(paths.database)


class TestMissingCredentialFiles:
    def test_every_file_is_missing_before_native_credentials_runs(self, paths: NativePaths) -> None:
        assert missing_credential_files(paths) == list(CREDENTIAL_FILES)

    def test_names_only_what_is_still_missing(self, paths: NativePaths) -> None:
        paths.credentials_directory.mkdir(parents=True)
        (paths.credentials_directory / "http-credentials.json").write_text("{}")

        assert missing_credential_files(paths) == [
            "accepted-callers.json",
            "certificate-authority.pem",
            "certificate.pem",
            "private-key.pem",
        ]

    def test_none_missing_once_native_credentials_has_run(self, paths: NativePaths) -> None:
        # The real generator, so a renamed file on either side fails here.
        from backend.scripts.native_credentials import generate_native_credentials

        generate_native_credentials(paths.sentinel_data_directory / "credentials")

        assert missing_credential_files(paths) == []
