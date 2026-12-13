"""Driving the LaunchAgents (`sentinel_app.service_control.launchd_control`) with a fake `launchctl`.

The home folder is a real temporary folder, so the plist files are checked on
disk; the fake keeps the set of loaded labels the way launchd would.
"""

from __future__ import annotations

import plistlib
import time
from collections.abc import Sequence
from pathlib import Path

import pytest

from sentinel_app.native_paths import installed_checkout, native_app_paths
from sentinel_app.service_control.commands import CommandResult
from sentinel_app.service_control.control import ProcessStatus, ServiceControlError
from sentinel_app.service_control.launchd_control import LaunchdControl
from sentinel_app.service_units.layout import ServiceLayout

APP = "uk.sentinel.app"
SDR_MANAGER = "uk.sentinel.sdr-manager-local"


class FakeLaunchctl:
    """A launchd that loads on `bootstrap`, unloads on `bootout` and fails the verbs in `failing`."""

    def __init__(self, loaded: set[str] | None = None, failing: Sequence[str] = ()) -> None:
        self.loaded = loaded if loaded is not None else set()
        self.failing = set(failing)
        self.calls: list[list[str]] = []
        self.print_output = "\tstate = running\n\tpid = 4242\n"

    def __call__(self, arguments: Sequence[str]) -> CommandResult:
        self.calls.append(list(arguments))
        verb = arguments[1]
        if verb in self.failing:
            return CommandResult(5, "", "Bootstrap failed: 5: Input/output error\n")
        if verb == "print":
            label = arguments[2].removeprefix("gui/501/")
            return CommandResult(0, self.print_output) if label in self.loaded else CommandResult(113)
        if verb == "bootstrap":
            self.loaded.add(Path(arguments[3]).stem)
        elif verb == "bootout":
            self.loaded.discard(arguments[2].removeprefix("gui/501/"))
        return CommandResult(0)

    def verbs(self) -> list[tuple[str, ...]]:
        """Each call without `launchctl` and with `print` (a read) left out."""
        return [tuple(call[1:]) for call in self.calls if call[1] != "print"]


@pytest.fixture
def launchctl() -> FakeLaunchctl:
    return FakeLaunchctl()


@pytest.fixture
def control(tmp_path: Path, launchctl: FakeLaunchctl) -> LaunchdControl:
    return LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)


@pytest.fixture
def layout(tmp_path: Path) -> ServiceLayout:
    return ServiceLayout(Path("/checkout"), native_app_paths({}, "darwin", tmp_path))


def agents(tmp_path: Path) -> Path:
    return tmp_path / "Library" / "LaunchAgents"


def place_agent(tmp_path: Path, label: str) -> None:
    agents(tmp_path).mkdir(parents=True, exist_ok=True)
    (agents(tmp_path) / f"{label}.plist").write_bytes(plistlib.dumps({"Label": label}))


class TestInstalledLabels:
    def test_none_without_the_folder(self, control: LaunchdControl) -> None:
        assert control.installed_labels() == []

    def test_app_then_sdr_manager_then_decoders_and_nothing_else(self, control: LaunchdControl, tmp_path: Path) -> None:
        for label in ("uk.sentinel.decoder.voice", SDR_MANAGER, "uk.sentinel.decoder.aprs", APP, "com.other.agent"):
            place_agent(tmp_path, label)
        (agents(tmp_path) / "uk.sentinel.notes.txt").write_text("not a plist")

        assert control.installed_labels() == [APP, SDR_MANAGER, "uk.sentinel.decoder.aprs", "uk.sentinel.decoder.voice"]

    def test_decoder_kinds_skip_an_unknown_one(self, control: LaunchdControl, tmp_path: Path) -> None:
        place_agent(tmp_path, "uk.sentinel.decoder.ais")
        place_agent(tmp_path, "uk.sentinel.decoder.morse")

        assert control.enabled_decoder_kinds() == ["ais"]

    def test_is_installed_once_the_app_agent_exists(self, control: LaunchdControl, tmp_path: Path) -> None:
        place_agent(tmp_path, SDR_MANAGER)
        assert not control.is_installed()

        place_agent(tmp_path, APP)

        assert control.is_installed()


class TestInstall:
    def test_writes_the_app_and_sdr_manager_and_loads_them(
        self, control: LaunchdControl, launchctl: FakeLaunchctl, layout: ServiceLayout, tmp_path: Path
    ) -> None:
        written = control.install(layout, start=True)

        assert [path.name for path in written] == [f"{APP}.plist", f"{SDR_MANAGER}.plist"]
        assert plistlib.loads((agents(tmp_path) / f"{APP}.plist").read_bytes())["ProgramArguments"][1:] == [
            "run",
            "app",
        ]
        assert launchctl.verbs() == [
            ("bootstrap", "gui/501", str(agents(tmp_path) / f"{APP}.plist")),
            ("bootstrap", "gui/501", str(agents(tmp_path) / f"{SDR_MANAGER}.plist")),
        ]

    def test_unloads_a_loaded_agent_first_and_rewrites_installed_decoders(
        self, tmp_path: Path, layout: ServiceLayout
    ) -> None:
        # An agent with SDR Manager's label (the old standalone command wrote one) is running.
        launchctl = FakeLaunchctl(loaded={SDR_MANAGER})
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, SDR_MANAGER)
        place_agent(tmp_path, "uk.sentinel.decoder.aprs")

        written = control.install(layout, start=False)

        assert [path.name for path in written][-1] == "uk.sentinel.decoder.aprs.plist"
        assert plistlib.loads((agents(tmp_path) / "uk.sentinel.decoder.aprs.plist").read_bytes())["Label"] == (
            "uk.sentinel.decoder.aprs"
        )
        assert launchctl.verbs() == [("bootout", f"gui/501/{SDR_MANAGER}")]
        assert launchctl.loaded == set()

    def test_a_refused_load_raises_with_launchctls_message(self, tmp_path: Path, layout: ServiceLayout) -> None:
        control = LaunchdControl(tmp_path, runner=FakeLaunchctl(failing=["bootstrap"]), user_id=lambda: 501)

        with pytest.raises(ServiceControlError, match="`launchctl bootstrap gui/501 .*` failed: Bootstrap failed"):
            control.install(layout, start=True)

    def test_a_refusal_with_no_output_names_the_exit_code(self, tmp_path: Path) -> None:
        def refuse(arguments: Sequence[str]) -> CommandResult:
            return CommandResult(0) if arguments[1] == "print" else CommandResult(3)

        control = LaunchdControl(tmp_path, runner=refuse, user_id=lambda: 501)
        place_agent(tmp_path, APP)

        with pytest.raises(ServiceControlError, match="failed: exit code 3"):
            control.stop()


class TestUninstall:
    def test_unloads_each_loaded_agent_and_deletes_every_plist(self, tmp_path: Path) -> None:
        launchctl = FakeLaunchctl(loaded={APP})
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, APP)
        place_agent(tmp_path, "uk.sentinel.decoder.stub")
        place_agent(tmp_path, "com.other.agent")

        removed = control.uninstall()

        assert [path.name for path in removed] == [f"{APP}.plist", "uk.sentinel.decoder.stub.plist"]
        assert [path.name for path in agents(tmp_path).iterdir()] == ["com.other.agent.plist"]
        assert launchctl.verbs() == [("bootout", f"gui/501/{APP}")]

    def test_with_nothing_installed_removes_nothing(self, control: LaunchdControl) -> None:
        assert control.uninstall() == []


class TestStartStopRestart:
    def test_start_loads_only_what_is_not_loaded(self, tmp_path: Path) -> None:
        launchctl = FakeLaunchctl(loaded={APP})
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, APP)
        place_agent(tmp_path, SDR_MANAGER)

        control.start()

        assert launchctl.verbs() == [("bootstrap", "gui/501", str(agents(tmp_path) / f"{SDR_MANAGER}.plist"))]

    def test_stop_unloads_every_loaded_agent(self, tmp_path: Path) -> None:
        launchctl = FakeLaunchctl(loaded={APP, SDR_MANAGER})
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, APP)
        place_agent(tmp_path, SDR_MANAGER)

        control.stop()

        assert launchctl.loaded == set()

    def test_restart_kickstarts_loaded_agents_and_loads_the_rest(self, tmp_path: Path) -> None:
        launchctl = FakeLaunchctl(loaded={APP})
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, APP)
        place_agent(tmp_path, SDR_MANAGER)

        control.restart()

        assert launchctl.verbs() == [
            ("kickstart", "-k", f"gui/501/{APP}"),
            ("bootstrap", "gui/501", str(agents(tmp_path) / f"{SDR_MANAGER}.plist")),
        ]


class TestStatuses:
    def test_running_with_its_pid_and_not_loaded(self, tmp_path: Path) -> None:
        control = LaunchdControl(tmp_path, runner=FakeLaunchctl(loaded={APP}), user_id=lambda: 501)
        place_agent(tmp_path, APP)
        place_agent(tmp_path, SDR_MANAGER)

        assert control.statuses() == [
            ProcessStatus(APP, True, "running (pid 4242)"),
            ProcessStatus(SDR_MANAGER, False, "not loaded"),
        ]

    def test_a_loaded_agent_that_is_not_running_shows_its_state_without_a_pid(self, tmp_path: Path) -> None:
        launchctl = FakeLaunchctl(loaded={APP})
        launchctl.print_output = "\tstate = waiting\n"
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, APP)

        assert control.statuses() == [ProcessStatus(APP, False, "waiting")]

    def test_output_without_a_state_reads_as_unknown(self, tmp_path: Path) -> None:
        launchctl = FakeLaunchctl(loaded={APP})
        launchctl.print_output = "something else entirely\n"
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, APP)

        assert control.statuses() == [ProcessStatus(APP, False, "unknown")]


class TestLogs:
    def test_every_installed_agents_log_in_the_checkouts_log_folder(
        self, control: LaunchdControl, tmp_path: Path
    ) -> None:
        place_agent(tmp_path, APP)
        place_agent(tmp_path, "uk.sentinel.decoder.aprs")
        logs = installed_checkout() / "logs"

        assert control.logs_command(None, None, follow=True, lines=20) == [
            "tail",
            "-n",
            "20",
            "-F",
            str(logs / "app.log"),
            str(logs / "decoder.aprs.log"),
        ]

    def test_one_process_with_a_chosen_log_folder(self, tmp_path: Path) -> None:
        control = LaunchdControl(tmp_path, log_directory=Path("/logs"), runner=FakeLaunchctl(), user_id=lambda: 501)

        assert control.logs_command("decoder", "ais", follow=False, lines=5) == [
            "tail",
            "-n",
            "5",
            "/logs/decoder.ais.log",
        ]
        assert control.logs_command("sdr-manager-local", None, follow=False, lines=5)[-1] == (
            "/logs/sdr-manager-local.log"
        )

    def test_nothing_installed_has_no_logs(self, control: LaunchdControl) -> None:
        with pytest.raises(ServiceControlError, match="not installed"):
            control.logs_command(None, None, follow=False, lines=5)

    def test_an_unknown_decoder_kind_is_refused(self, control: LaunchdControl) -> None:
        with pytest.raises(ValueError):
            control.logs_command("decoder", "morse", follow=False, lines=5)

    def test_the_domain_is_the_users_gui_session(self, tmp_path: Path) -> None:
        assert LaunchdControl(tmp_path, user_id=lambda: 777).domain == "gui/777"


class TestDecoders:
    def test_enable_with_start_writes_the_agent_and_loads_it(
        self, control: LaunchdControl, launchctl: FakeLaunchctl, layout: ServiceLayout, tmp_path: Path
    ) -> None:
        written = control.enable_decoder(layout, "aprs", start=True)

        plist = agents(tmp_path) / "uk.sentinel.decoder.aprs.plist"
        assert written == [plist]
        assert plistlib.loads(plist.read_bytes())["ProgramArguments"][-3:] == ["run", "decoder", "aprs"]
        assert launchctl.verbs() == [("bootstrap", "gui/501", str(plist))]
        assert control.enabled_decoder_kinds() == ["aprs"]

    def test_enable_without_start_writes_the_agent_only(
        self, control: LaunchdControl, launchctl: FakeLaunchctl, layout: ServiceLayout, tmp_path: Path
    ) -> None:
        control.enable_decoder(layout, "stub", start=False)

        assert (agents(tmp_path) / "uk.sentinel.decoder.stub.plist").is_file()
        assert launchctl.verbs() == []

    def test_enable_again_unloads_the_old_definition_first(self, tmp_path: Path, layout: ServiceLayout) -> None:
        launchctl = FakeLaunchctl(loaded={"uk.sentinel.decoder.ais"})
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)

        control.enable_decoder(layout, "ais", start=True)

        plist = agents(tmp_path) / "uk.sentinel.decoder.ais.plist"
        assert launchctl.verbs() == [
            ("bootout", "gui/501/uk.sentinel.decoder.ais"),
            ("bootstrap", "gui/501", str(plist)),
        ]

    def test_disable_unloads_and_deletes_the_agent(self, tmp_path: Path) -> None:
        launchctl = FakeLaunchctl(loaded={"uk.sentinel.decoder.adsb"})
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501)
        place_agent(tmp_path, APP)
        place_agent(tmp_path, "uk.sentinel.decoder.adsb")

        removed = control.disable_decoder("adsb")

        assert removed == [agents(tmp_path) / "uk.sentinel.decoder.adsb.plist"]
        assert [path.name for path in agents(tmp_path).iterdir()] == [f"{APP}.plist"]
        assert launchctl.loaded == set()

    def test_disable_a_decoder_that_was_never_enabled_removes_nothing(
        self, control: LaunchdControl, launchctl: FakeLaunchctl
    ) -> None:
        assert control.disable_decoder("voice") == []
        assert launchctl.verbs() == []


class SlowLaunchctl(FakeLaunchctl):
    """A launchd that, like the real one, still lists an agent for a while after `bootout` returns.

    `print` keeps finding a booted-out label for `prints_until_gone` more calls, and a
    `bootstrap` of a label still listed fails the way launchd does ("Bootstrap failed: 5").
    """

    def __init__(self, loaded: set[str], prints_until_gone: int) -> None:
        super().__init__(loaded=loaded)
        self.prints_until_gone = prints_until_gone
        self.leaving: dict[str, int] = {}

    def __call__(self, arguments: Sequence[str]) -> CommandResult:
        verb = arguments[1]
        if verb == "print":
            label = arguments[2].removeprefix("gui/501/")
            if self.leaving.get(label, 0) > 0:
                self.calls.append(list(arguments))
                self.leaving[label] -= 1
                return CommandResult(0, self.print_output)
        if verb == "bootstrap" and self.leaving.get(Path(arguments[3]).stem, 0) > 0:
            self.calls.append(list(arguments))
            return CommandResult(5, "", "Bootstrap failed: 5: Input/output error\n")
        if verb == "bootout":
            self.leaving[arguments[2].removeprefix("gui/501/")] = self.prints_until_gone
        return super().__call__(arguments)


class FakeClock:
    """A monotonic clock that only moves when `sleep` is called, so no test really waits."""

    def __init__(self) -> None:
        self.now = 0.0
        self.sleeps: list[float] = []

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds


class TestUnloadWaitsForLaunchd:
    def test_reinstalling_over_running_agents_waits_and_then_loads_them(
        self, tmp_path: Path, layout: ServiceLayout
    ) -> None:
        # The bug: bootstrap straight after bootout failed with "Bootstrap failed: 5".
        launchctl = SlowLaunchctl(loaded={APP, SDR_MANAGER}, prints_until_gone=3)
        clock = FakeClock()
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501, clock=clock, sleep=clock.sleep)
        place_agent(tmp_path, APP)
        place_agent(tmp_path, SDR_MANAGER)

        control.install(layout, start=True)

        assert launchctl.loaded == {APP, SDR_MANAGER}
        assert launchctl.leaving == {APP: 0, SDR_MANAGER: 0}
        assert [verb[0] for verb in launchctl.verbs()] == ["bootout", "bootout", "bootstrap", "bootstrap"]
        # Three checks still found each agent, so each unload slept three times.
        assert clock.sleeps == [0.1] * 6

    def test_an_agent_already_gone_after_bootout_is_not_waited_for(self, tmp_path: Path) -> None:
        launchctl = SlowLaunchctl(loaded={APP}, prints_until_gone=0)
        clock = FakeClock()
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501, clock=clock, sleep=clock.sleep)
        place_agent(tmp_path, APP)

        control.stop()

        assert launchctl.loaded == set()
        assert clock.sleeps == []

    def test_an_agent_launchd_never_lets_go_fails_after_the_timeout(self, tmp_path: Path) -> None:
        launchctl = SlowLaunchctl(loaded={APP}, prints_until_gone=10_000)
        clock = FakeClock()
        control = LaunchdControl(tmp_path, runner=launchctl, user_id=lambda: 501, clock=clock, sleep=clock.sleep)
        place_agent(tmp_path, APP)

        with pytest.raises(ServiceControlError, match=rf"{APP} was still loaded 15 seconds after `launchctl bootout`"):
            control.stop()

        # It gave up within one check of the deadline rather than waiting on, and never loaded anything.
        assert 15.0 <= clock.now < 15.0 + 2 * 0.1
        assert [verb[0] for verb in launchctl.verbs()] == ["bootout"]

    def test_by_default_it_waits_with_the_real_clock(self, tmp_path: Path) -> None:
        control = LaunchdControl(tmp_path, runner=FakeLaunchctl(), user_id=lambda: 501)

        assert control.clock is time.monotonic
        assert control.sleep is time.sleep
