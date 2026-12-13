"""The supervisor's defences against a previous run's leftover `rtl_tcp`.

Three behaviours, each closing one way a leftover silenced a dongle:

- an internal port another process holds is skipped (with one warning),
  because `rtl_tcp` does not fail on a taken port — it listens on a random
  one and the relay connects to the leftover instead;
- every spawned pid is recorded in the ledger and dropped once confirmed
  exited, so the next start can stop whatever this run leaves behind;
- `stop_all` stops every device at once, so shutdown fits inside the time a
  service manager allows before it SIGKILLs the service (and orphans the rest).
"""

from __future__ import annotations

import asyncio
import dataclasses
import json
from pathlib import Path

import pytest
from sdr_manager_local_fake_clock import FakeClock
from sdr_manager_local_service_fakes import FakePortProber
from test_sdr_manager_local_supervisor import INTERNAL_PORT_BASE, MAX_DEVICES, NoticeCollector
from test_sdr_manager_local_supervisor_lifecycle import (
    DEVICE_ID,
    FakeManagedProcess,
    FakeProcessSpawner,
    ScriptedDeviceRegistry,
    build_supervisor,
    cancel_background_tasks,
    runnable_device,
    settle,
    spawn_running_pair,
)

from sentinel_sdr_manager_local.schemas.events import NoticeItem
from sentinel_sdr_manager_local.services import supervisor as supervisor_module
from sentinel_sdr_manager_local.services.device_registry import RunnableDevice
from sentinel_sdr_manager_local.services.event_bus import EventBus
from sentinel_sdr_manager_local.services.supervised_process_ledger import SupervisedProcessLedger
from sentinel_sdr_manager_local.services.supervisor import SupervisorService


class SwitchablePortProber:
    """A `PortProber` whose busy ports a test can change between calls."""

    def __init__(self, busy_ports: set[int]) -> None:
        self.busy_ports = busy_ports
        self.probes: list[tuple[str, int]] = []

    def is_bindable(self, host: str, port: int) -> bool:
        self.probes.append((host, port))
        return port not in self.busy_ports


class RecordingLedger(SupervisedProcessLedger):
    """An in-memory ledger that also keeps the order of every record/forget."""

    def __init__(self) -> None:
        super().__init__(None)
        self.events: list[tuple[str, int]] = []
        self.live: dict[int, str] = {}

    def record(self, pid: int, program: str) -> None:
        super().record(pid, program)
        self.events.append(("record", pid))
        self.live[pid] = program

    def forget(self, pid: int) -> None:
        super().forget(pid)
        self.events.append(("forget", pid))
        self.live.pop(pid, None)


def port_notices(collector: NoticeCollector) -> list[NoticeItem]:
    return [
        message.data
        for message in collector.messages
        if message.event == "notice"
        and isinstance(message.data, NoticeItem)
        and message.data.code == "internal_port_in_use"
    ]


def second_device() -> RunnableDevice:
    return dataclasses.replace(runnable_device(), device_id="dongle-b", output_port=2355, control_port=2357)


# ── Internal port probing ─────────────────────────────────────────────────────


class TestInternalPortProbing:
    @pytest.mark.asyncio
    async def test_a_port_another_process_holds_is_skipped(self) -> None:
        prober = SwitchablePortProber({INTERNAL_PORT_BASE})
        supervisor = build_supervisor(port_prober=prober)

        assert await supervisor._allocate_internal_port(DEVICE_ID) == INTERNAL_PORT_BASE + 1  # noqa: SLF001
        # Probed on loopback, where rtl_tcp itself binds (`-a 127.0.0.1`).
        assert prober.probes == [("127.0.0.1", INTERNAL_PORT_BASE), ("127.0.0.1", INTERNAL_PORT_BASE + 1)]

    @pytest.mark.asyncio
    async def test_rtl_tcp_is_started_on_the_free_port_not_the_taken_one(self) -> None:
        """End to end through `_spawn_pair`: both rtl_tcp and the relay's upstream move together."""
        spawner = FakeProcessSpawner()
        supervisor = build_supervisor(spawner=spawner, port_prober=FakePortProber(frozenset({INTERNAL_PORT_BASE})))

        await supervisor._spawn_pair(DEVICE_ID, runnable_device())  # noqa: SLF001
        await settle()

        rtl_tcp_argv, _, _ = spawner.spawns[0]
        _, relay_env, _ = spawner.spawns[1]
        assert rtl_tcp_argv[rtl_tcp_argv.index("-p") + 1] == str(INTERNAL_PORT_BASE + 1)
        assert relay_env["RELAY_UPSTREAM_PORT"] == str(INTERNAL_PORT_BASE + 1)
        await cancel_background_tasks(supervisor)

    @pytest.mark.asyncio
    async def test_a_taken_port_is_reported_once_not_on_every_respawn(self) -> None:
        event_bus = EventBus(clock=FakeClock())
        supervisor = build_supervisor(port_prober=SwitchablePortProber({INTERNAL_PORT_BASE}))
        supervisor._event_bus = event_bus  # noqa: SLF001 - observe the real bus

        async with NoticeCollector(event_bus) as collector:
            await supervisor._allocate_internal_port(DEVICE_ID)  # noqa: SLF001
            supervisor._release_internal_port(DEVICE_ID)  # noqa: SLF001
            await supervisor._allocate_internal_port(DEVICE_ID)  # noqa: SLF001
            await collector.notice_count()

        notices = port_notices(collector)
        assert len(notices) == 1
        assert notices[0].level == "warn"
        assert notices[0].device_id == DEVICE_ID
        assert f"loopback port {INTERNAL_PORT_BASE}" in notices[0].message
        assert f"lsof -nP -iTCP:{INTERNAL_PORT_BASE} -sTCP:LISTEN" in notices[0].message

    @pytest.mark.asyncio
    async def test_a_port_taken_again_after_being_freed_is_reported_again(self) -> None:
        """A fresh leftover on the same port is a new problem the operator needs to hear about."""
        event_bus = EventBus(clock=FakeClock())
        prober = SwitchablePortProber({INTERNAL_PORT_BASE})
        supervisor = build_supervisor(port_prober=prober)
        supervisor._event_bus = event_bus  # noqa: SLF001

        async with NoticeCollector(event_bus) as collector:
            await supervisor._allocate_internal_port(DEVICE_ID)  # noqa: SLF001
            supervisor._release_internal_port(DEVICE_ID)  # noqa: SLF001
            prober.busy_ports = set()
            assert await supervisor._allocate_internal_port(DEVICE_ID) == INTERNAL_PORT_BASE  # noqa: SLF001
            supervisor._release_internal_port(DEVICE_ID)  # noqa: SLF001
            prober.busy_ports = {INTERNAL_PORT_BASE}
            await supervisor._allocate_internal_port(DEVICE_ID)  # noqa: SLF001
            await collector.notice_count()

        assert len(port_notices(collector)) == 2

    @pytest.mark.asyncio
    async def test_every_port_taken_fails_the_spawn_as_port_in_use(self) -> None:
        all_ports = frozenset(range(INTERNAL_PORT_BASE, INTERNAL_PORT_BASE + MAX_DEVICES))
        spawner = FakeProcessSpawner()
        registry = ScriptedDeviceRegistry()
        supervisor = build_supervisor(spawner=spawner, registry=registry, port_prober=FakePortProber(all_ports))

        await supervisor._spawn_pair(DEVICE_ID, runnable_device())  # noqa: SLF001

        assert spawner.spawns == []
        assert (DEVICE_ID, "error", "port_in_use") in registry.transitions

    @pytest.mark.asyncio
    async def test_without_a_prober_every_port_is_trusted(self) -> None:
        """Simulated dongles bind nothing, so the container passes no prober for them."""
        supervisor = build_supervisor(port_prober=None)

        assert await supervisor._allocate_internal_port(DEVICE_ID) == INTERNAL_PORT_BASE  # noqa: SLF001

    @pytest.mark.asyncio
    async def test_a_port_held_by_another_device_is_not_probed(self) -> None:
        prober = SwitchablePortProber(set())
        supervisor = build_supervisor(port_prober=prober)
        await supervisor._allocate_internal_port("dongle-other")  # noqa: SLF001
        prober.probes.clear()

        assert await supervisor._allocate_internal_port(DEVICE_ID) == INTERNAL_PORT_BASE + 1  # noqa: SLF001
        assert prober.probes == [("127.0.0.1", INTERNAL_PORT_BASE + 1)]


# ── The supervised-process ledger ─────────────────────────────────────────────


class TestLedgerBookkeeping:
    @pytest.mark.asyncio
    async def test_both_processes_of_a_spawned_pair_are_recorded(self) -> None:
        spawner = FakeProcessSpawner()
        ledger = RecordingLedger()
        supervisor = build_supervisor(spawner=spawner, process_ledger=ledger)

        rtl_tcp, relay = await spawn_running_pair(supervisor, spawner)

        assert ledger.live == {rtl_tcp.pid: "rtl_tcp", relay.pid: "rtl_tcp_relay"}
        await cancel_background_tasks(supervisor)

    @pytest.mark.asyncio
    async def test_the_recorded_programs_appear_on_the_real_command_lines(self) -> None:
        """The ledger only stops a pid whose command line still names its program."""
        spawner = FakeProcessSpawner()
        ledger = RecordingLedger()
        supervisor = build_supervisor(spawner=spawner, process_ledger=ledger)

        await spawn_running_pair(supervisor, spawner)

        rtl_tcp_argv, _, _ = spawner.spawns[0]
        relay_argv, _, _ = spawner.spawns[1]
        programs = list(ledger.live.values())
        assert programs[0] in " ".join(rtl_tcp_argv)
        assert programs[1] in " ".join(relay_argv)
        await cancel_background_tasks(supervisor)

    @pytest.mark.asyncio
    async def test_a_stopped_pair_is_forgotten(self) -> None:
        spawner = FakeProcessSpawner()
        ledger = RecordingLedger()
        supervisor = build_supervisor(spawner=spawner, process_ledger=ledger)
        await spawn_running_pair(supervisor, spawner)

        await supervisor.stop_device(DEVICE_ID, reason="disabled")

        assert ledger.live == {}

    @pytest.mark.asyncio
    async def test_a_crashed_pair_is_forgotten_before_it_respawns(self) -> None:
        spawner = FakeProcessSpawner()
        ledger = RecordingLedger()
        supervisor = build_supervisor(spawner=spawner, process_ledger=ledger)
        rtl_tcp, relay = await spawn_running_pair(supervisor, spawner)

        rtl_tcp.exit_with(1)
        await settle()

        assert ("forget", rtl_tcp.pid) in ledger.events
        assert ("forget", relay.pid) in ledger.events
        assert rtl_tcp.pid not in ledger.live and relay.pid not in ledger.live
        await supervisor.stop_all(grace_period_s=0.0)

    @pytest.mark.asyncio
    async def test_an_rtl_tcp_that_exits_at_once_is_forgotten(self) -> None:
        spawner = FakeProcessSpawner(immediate_exit_names=frozenset({f"{DEVICE_ID}-rtl_tcp"}))
        ledger = RecordingLedger()
        supervisor = build_supervisor(spawner=spawner, process_ledger=ledger)

        await supervisor._spawn_pair(DEVICE_ID, runnable_device())  # noqa: SLF001

        rtl_tcp = spawner.processes_by_name[f"{DEVICE_ID}-rtl_tcp"]
        assert ledger.events == [("record", rtl_tcp.pid), ("forget", rtl_tcp.pid)]

    @pytest.mark.asyncio
    async def test_rtl_tcp_is_forgotten_when_the_relay_cannot_start(self) -> None:
        spawner = FakeProcessSpawner(fail_spawn_names=frozenset({f"{DEVICE_ID}-relay"}))
        ledger = RecordingLedger()
        supervisor = build_supervisor(spawner=spawner, process_ledger=ledger)

        await supervisor._spawn_pair(DEVICE_ID, runnable_device())  # noqa: SLF001

        rtl_tcp = spawner.processes_by_name[f"{DEVICE_ID}-rtl_tcp"]
        assert ledger.events == [("record", rtl_tcp.pid), ("forget", rtl_tcp.pid)]
        assert ledger.live == {}

    @pytest.mark.asyncio
    async def test_a_process_that_survives_sigkill_stays_recorded(self, monkeypatch: pytest.MonkeyPatch) -> None:
        """Forgetting a still-running process would hide it from the next start's clean-up."""
        monkeypatch.setattr(supervisor_module, "KILL_CONFIRM_TIMEOUT_S", 0.01)
        ledger = RecordingLedger()
        supervisor = build_supervisor(process_ledger=ledger)
        unkillable = UnkillableProcess(4242)
        ledger.record(unkillable.pid, "rtl_tcp")

        await supervisor._stop_process(unkillable, grace_period_s=0.0, escalate_immediately=True)  # noqa: SLF001

        assert unkillable.killed
        assert ledger.live == {4242: "rtl_tcp"}

    @pytest.mark.asyncio
    async def test_the_ledger_file_is_written_through_a_real_pair(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / "supervised-processes.json"
        spawner = FakeProcessSpawner()
        supervisor = build_supervisor(spawner=spawner, process_ledger=SupervisedProcessLedger(ledger_path))

        rtl_tcp, relay = await spawn_running_pair(supervisor, spawner)
        assert json.loads(ledger_path.read_text()) == [
            {"pid": rtl_tcp.pid, "program": "rtl_tcp"},
            {"pid": relay.pid, "program": "rtl_tcp_relay"},
        ]

        await supervisor.stop_all(grace_period_s=0.0)
        assert json.loads(ledger_path.read_text()) == []


class UnkillableProcess(FakeManagedProcess):
    """A process in uninterruptible sleep: signals are recorded but it never exits."""

    def terminate(self) -> None:
        self.terminated = True

    def kill(self) -> None:
        self.killed = True


class TestReapLeftoverProcesses:
    @pytest.mark.asyncio
    async def test_delegates_to_the_ledger_and_returns_the_stopped_pids(self, tmp_path: Path) -> None:
        ledger_path = tmp_path / "supervised-processes.json"
        ledger_path.write_text(json.dumps([{"pid": 7001, "program": "rtl_tcp"}]))
        killed: list[int] = []
        ledger = SupervisedProcessLedger(ledger_path, lambda pid: "rtl_tcp -p 14000", killed.append)
        supervisor = build_supervisor(process_ledger=ledger)

        assert await supervisor.reap_leftover_processes() == [7001]
        assert killed == [7001]

    @pytest.mark.asyncio
    async def test_a_supervisor_without_a_ledger_has_nothing_to_reap(self) -> None:
        supervisor = build_supervisor()

        assert await supervisor.reap_leftover_processes() == []


# ── Shutdown ──────────────────────────────────────────────────────────────────


class SlowToStopProcess(FakeManagedProcess):
    """Exits only once `release` is set after SIGTERM — like an rtl_tcp finishing a USB transfer."""

    def __init__(self, pid: int, release: asyncio.Event) -> None:
        super().__init__(pid)
        self._release = release

    def terminate(self) -> None:
        self.terminated = True

        async def exit_when_released() -> None:
            await self._release.wait()
            self.exit_with(-15)

        self._exit_task = asyncio.ensure_future(exit_when_released())


class TestStopAll:
    @pytest.mark.asyncio
    async def test_every_device_is_stopped_at_once_not_one_after_another(self) -> None:
        """Both devices' pairs must get SIGTERM before either finishes its grace period.

        Each process here only exits once *every* process has been sent
        SIGTERM. Stopped one device after another, the first device would wait
        out its whole grace period and be SIGKILLed; stopped together, none is.
        """
        release = asyncio.Event()
        processes: list[SlowToStopProcess] = []
        supervisor = build_supervisor()
        for device in (runnable_device(), second_device()):
            pair = [SlowToStopProcess(len(processes) + 1, release), SlowToStopProcess(len(processes) + 2, release)]
            processes.extend(pair)
            supervisor._pairs[device.device_id] = supervisor_module._RunningPair(  # noqa: SLF001
                device_id=device.device_id,
                internal_port=INTERNAL_PORT_BASE + len(processes),
                rtl_tcp_process=pair[0],
                relay_process=pair[1],
                spawned_output_port=device.output_port,
                spawned_ppm_correction=0,
                spawned_center_hz=None,
                spawned_sample_rate=None,
                spawned_gain_db=None,
                spawned_gain_auto=True,
                spawned_allow_list=None,
            )

        async def release_once_all_terminated() -> None:
            while not all(process.terminated for process in processes):
                await asyncio.sleep(0)
            release.set()

        releaser = asyncio.create_task(release_once_all_terminated())
        await supervisor.stop_all(grace_period_s=1.0)
        await releaser

        assert all(process.terminated for process in processes)
        assert not any(process.killed for process in processes)
        assert supervisor._pairs == {}  # noqa: SLF001

    @pytest.mark.asyncio
    async def test_with_nothing_running_it_returns_at_once(self) -> None:
        supervisor: SupervisorService = build_supervisor()

        await supervisor.stop_all()

        assert supervisor._pairs == {}  # noqa: SLF001
