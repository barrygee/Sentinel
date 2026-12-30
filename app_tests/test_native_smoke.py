"""CI's native install smoke: `scripts/ci/native-smoke.sh`, and the deployments `ci.yml` runs it with.

The script runs for real, from a stand-in checkout. Every command that would touch the machine (sudo,
systemctl, curl and so on) is a stand-in on `PATH`, which writes its arguments to a log.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

import pytest
import yaml

APP_ROOT = Path(__file__).resolve().parents[1]
SMOKE_JOB = yaml.safe_load((APP_ROOT / ".github/workflows/ci.yml").read_text())["jobs"]["native-smoke"]
LEGS = {leg["deployment"]: leg for leg in SMOKE_JOB["strategy"]["matrix"]["include"]}
MANIFEST_COMPONENTS = json.loads((APP_ROOT / "sentinel-app.json").read_text())["components"]
APP_UNIT = "sentinel-suite-app.service"

STAND_IN_COMMANDS = {
    "sudo": 'exec "$@"',
    "sleep": "",
    "journalctl": 'echo "the journal"',
    "sentinel-suite": 'if [[ "$*" == "config path" ]]; then echo "$FAKE_ENV_FILE"; fi',
    "ps": 'if [[ "$*" == *comm=* ]]; then echo "$FAKE_INIT"; else echo "  $FAKE_USER_ID"; fi',
    "systemctl": """
case "$1" in
    list-units) for unit in $FAKE_UNITS; do echo "$unit loaded active running"; done ;;
    show) echo 4242 ;;
    is-active) [[ " $FAKE_UNITS " == *" ${*: -1} "* ]] ;;
esac""",
    # `-w` asks for the status alone; otherwise the body is printed, or curl fails as with `-f`.
    "curl": """
url="${*: -1}"
if [[ "$*" != *http_code* ]]; then
    if [[ -n "$FAKE_DOWN_PATH" && "$url" == *"$FAKE_DOWN_PATH" ]]; then exit 22; fi
    echo "$FAKE_BODY"
elif [[ "$url" == http://localhost:8160/internal/* ]]; then echo -n "$FAKE_WEB_INTERNAL_STATUS"
elif [[ "$url" == http://127.0.0.1:8161/health ]]; then echo -n 200
elif [[ "$*" == *Authorization* ]]; then echo -n 401
else echo -n 404
fi""",
}


@dataclass
class SmokeMachine:
    """A pretend machine to run the script on."""

    folder: Path
    environment: dict[str, str] = field(default_factory=dict)

    def __post_init__(self) -> None:
        commands = self.folder / "commands"
        commands.mkdir()
        for name, body in STAND_IN_COMMANDS.items():
            command = commands / name
            command.write_text(f'#!/bin/bash\necho "{name} $*" >>"$CALL_LOG"\n{body}\n')
            command.chmod(0o755)
        self.checkout = self.folder / "checkout"
        self.script = self.checkout / "scripts/ci/native-smoke.sh"
        self.script.parent.mkdir(parents=True)
        shutil.copy(APP_ROOT / "scripts/ci/native-smoke.sh", self.script)
        self.installed = self.folder / "installed"
        self.env_file = self.folder / "sentinel.env"
        self.env_file.write_text("SENTINEL_MODE=full\n")
        self.call_log = self.folder / "calls.log"
        self.call_log.touch()
        self.environment = {
            "PATH": f"{commands}:/usr/bin:/bin",
            "CALL_LOG": str(self.call_log),
            "NATIVE_SMOKE_TARGET": "host",
            "NATIVE_SMOKE_DIRECTORY": str(self.installed),
            "FAKE_ENV_FILE": str(self.env_file),
            "FAKE_INIT": "systemd",
            "FAKE_USER_ID": "991",
            "FAKE_UNITS": APP_UNIT,
            "FAKE_BODY": '{"status": "ok"}',
            "FAKE_DOWN_PATH": "",
            "FAKE_WEB_INTERNAL_STATUS": "404",
        }

    def run(self, *arguments: str, **settings: str) -> subprocess.CompletedProcess[str]:
        """Run the script with `settings` added to its environment."""
        return subprocess.run(
            ["/bin/bash", str(self.script), *arguments],
            env=self.environment | settings,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )

    @property
    def calls(self) -> list[str]:
        return self.call_log.read_text().splitlines()


@pytest.fixture
def machine(tmp_path: Path) -> SmokeMachine:
    return SmokeMachine(tmp_path)


class TestRefusals:
    @pytest.mark.parametrize("target", ["", "container"])
    def test_does_nothing_unless_told_the_machine_is_throwaway(self, machine: SmokeMachine, target: str) -> None:
        result = machine.run("install", NATIVE_SMOKE_TARGET=target)

        assert result.returncode == 1
        assert "set NATIVE_SMOKE_TARGET=host" in result.stderr
        assert machine.calls == []
        assert not machine.installed.exists()

    def test_does_nothing_without_systemd(self, machine: SmokeMachine) -> None:
        result = machine.run("install", FAKE_INIT="launchd")

        assert result.returncode == 1
        assert "run by systemd" in result.stderr
        assert not machine.installed.exists()

    @pytest.mark.parametrize("arguments", [(), ("uninstall",)])
    def test_an_unknown_step_fails_with_the_usage(self, machine: SmokeMachine, arguments: tuple[str, ...]) -> None:
        result = machine.run(*arguments)

        assert result.returncode == 1
        assert "install|configure|wait|check|logs" in result.stderr


class TestInstall:
    @pytest.fixture(autouse=True)
    def checkout_with_an_installer(self, machine: SmokeMachine) -> None:
        installer = machine.checkout / "install.sh"
        installer.write_text('#!/bin/bash\necho "installer $PWD $*"\nexit "${FAKE_INSTALLER_STATUS:-0}"\n')
        installer.chmod(0o755)
        for folder in (".git", "spa-dist", "sentinel/node_modules", "node_modules", ".venv", ".dev-data"):
            (machine.checkout / folder).mkdir(parents=True)
            (machine.checkout / folder / "a-file").touch()

    def test_copies_the_checkout_without_what_the_install_makes_itself(self, machine: SmokeMachine) -> None:
        assert machine.run("install").returncode == 0

        for copied in (".git", "spa-dist"):
            assert (machine.installed / copied / "a-file").exists()
        for left_out in ("node_modules", ".venv", ".dev-data"):
            assert not (machine.installed / left_out).exists()

    @pytest.mark.parametrize(("setting", "option"), [({}, "none"), ({"NATIVE_SMOKE_DECODERS": "all"}, "all")])
    def test_runs_the_copys_installer(self, machine: SmokeMachine, setting: dict[str, str], option: str) -> None:
        result = machine.run("install", **setting)

        assert f"installer {machine.installed} --yes --decoders {option}\n" in result.stdout

    def test_a_failed_install_fails_the_step(self, machine: SmokeMachine) -> None:
        assert machine.run("install", FAKE_INSTALLER_STATUS="3").returncode == 3


class TestConfigure:
    def test_adds_the_legs_settings_and_restarts(self, machine: SmokeMachine) -> None:
        assert machine.run("configure", NATIVE_SMOKE_COMPONENTS="space,sdr").returncode == 0

        settings = machine.env_file.read_text().splitlines()
        assert settings[0] == "SENTINEL_MODE=full"
        assert "SENTINEL_COMPONENTS=space,sdr" in settings
        assert "SDR_MANAGER_LOCAL_HARDWARE=fake" in settings
        assert machine.calls[-1] == "sentinel-suite restart"

    def test_without_components_the_manifests_are_used(self, machine: SmokeMachine) -> None:
        assert machine.run("configure").returncode == 0

        assert "SENTINEL_COMPONENTS" not in machine.env_file.read_text()

    @pytest.mark.parametrize(("deployment", "switched_off"), [("absent", True), ("service", False)])
    def test_switches_sdr_manager_off_only_when_absent(
        self, machine: SmokeMachine, deployment: str, switched_off: bool
    ) -> None:
        sections = f"space:service,sdr-manager-local:{deployment}"
        assert machine.run("configure", SENTINEL_E2E_SECTIONS=sections).returncode == 0

        assert ("systemctl disable --now sentinel-suite-sdr-manager-local.service" in machine.calls) is switched_off


class TestWait:
    @pytest.mark.parametrize("deployment", LEGS)
    def test_asks_every_component_the_leg_deploys(self, machine: SmokeMachine, deployment: str) -> None:
        sections = LEGS[deployment]["sections"]
        assert machine.run("wait", SENTINEL_E2E_SECTIONS=sections).returncode == 0

        asked = [call for call in machine.calls if call.startswith("curl") and "/api/" in call]
        assert len(set(asked)) == sections.count(":service")
        assert all("Sec-Fetch-Site: same-origin" in call for call in asked)

    @pytest.mark.parametrize(
        "problem",
        [
            {"FAKE_DOWN_PATH": "/health"},
            {"FAKE_DOWN_PATH": "/api/sea/status"},
            {"FAKE_BODY": "<!DOCTYPE html>"},
        ],
        ids=["the app is down", "a component is down", "a component answers with the web page"],
    )
    def test_gives_up_when_something_never_answers(self, machine: SmokeMachine, problem: dict[str, str]) -> None:
        result = machine.run("wait", SENTINEL_E2E_SECTIONS="sea:service", **problem)

        assert result.returncode == 1
        assert "never answered: sea:service" in result.stderr
        assert machine.calls.count("sleep 2") == 90

    def test_a_component_it_cannot_probe_fails(self, machine: SmokeMachine) -> None:
        result = machine.run("wait", SENTINEL_E2E_SECTIONS="land:service")

        assert result.returncode == 1
        assert "no probe for land" in result.stderr


class TestCheck:
    DECODER_UNITS = tuple(f"sentinel-suite-decoder@{kind}.service" for kind in ("aprs", "ais", "adsb"))

    def test_passes_on_a_sound_install(self, machine: SmokeMachine) -> None:
        units = " ".join((APP_UNIT, *self.DECODER_UNITS))
        result = machine.run("check", FAKE_UNITS=units, NATIVE_SMOKE_DECODERS="all")

        assert result.returncode == 0, result.stderr
        assert f"{APP_UNIT} runs as user id 991" in result.stdout

    @pytest.mark.parametrize(
        ("problem", "message"),
        [
            ({"FAKE_UNITS": ""}, "no Sentinel Suite process is running"),
            ({"FAKE_USER_ID": "0"}, f"{APP_UNIT} runs as root"),
            ({"FAKE_WEB_INTERNAL_STATUS": "200"}, "expected 200 404 401 404"),
            ({"NATIVE_SMOKE_DECODERS": "ais"}, "the ais decoder isn't running"),
        ],
        ids=["nothing runs", "a process runs as root", "the web page serves /internal/", "a decoder is down"],
    )
    def test_fails_on_an_unsound_one(self, machine: SmokeMachine, problem: dict[str, str], message: str) -> None:
        result = machine.run("check", **problem)

        assert result.returncode == 1
        assert message in result.stderr

    @pytest.mark.parametrize("missing_unit", DECODER_UNITS)
    def test_all_means_each_of_the_three_decoders(self, machine: SmokeMachine, missing_unit: str) -> None:
        units = " ".join(unit for unit in (APP_UNIT, *self.DECODER_UNITS) if unit != missing_unit)

        assert machine.run("check", FAKE_UNITS=units, NATIVE_SMOKE_DECODERS="all").returncode == 1


def test_logs_shows_the_status_and_the_journal(machine: SmokeMachine) -> None:
    result = machine.run("logs")

    assert result.returncode == 0
    assert "sentinel-suite status" in machine.calls
    assert "the journal" in result.stdout


class TestDeployments:
    """What each leg installs must be what its specs are told to expect, or they check the wrong thing."""

    @pytest.mark.parametrize("deployment", LEGS)
    def test_the_specs_expect_what_the_leg_installs(self, deployment: str) -> None:
        leg = LEGS[deployment]
        expected = dict(entry.split(":") for entry in leg["sections"].split(","))
        installed = set(leg["components"].split(",")) if "components" in leg else set(MANIFEST_COMPONENTS)

        # SDR Manager is a service of its own, not a component. The docs have no spec of their own.
        assert set(expected) == set(MANIFEST_COMPONENTS) - {"docs"} | {"sdr-manager-local"}
        running = {component for component, state in expected.items() if state == "service"}
        assert running - {"sdr-manager-local"} == installed - {"docs"}

    @pytest.mark.parametrize("deployment", LEGS)
    def test_the_voice_decoder_is_never_built(self, deployment: str) -> None:
        # `all` leaves voice out: install.sh builds it only by name.
        assert LEGS[deployment].get("decoders", "none") in {"none", "all"}
