"""
tests/backend/test_modules_lifecycle.py

Tests for backend/modules/ — each module's lifecycle hooks (B8), which took
over the startup/shutdown sequence that used to live inline in
core's lifespan (backend/core/app.py).

The order inside each hook is behaviour (e.g. prune stale settings before the
seeders, release SDR Manager pollers before tearing down broadcasters), so each
hook is checked against recorders patched in where the module looks them up.
"""

import asyncio
import logging
from typing import Any
from types import SimpleNamespace

import pytest

from backend.modules import core
from sentinel_air import module as air
from sentinel_comms import module as comms
from sentinel_radio import module as radio_hub
from sentinel_sea import module as sea
from sentinel_sdr import module as sdr
from sentinel_sea.services.vessel_upkeep import upkeep
from sentinel_space import module as space

from tests.in_process_app import IN_PROCESS_LIFECYCLES


def recorder(calls: list[str], name: str, *, is_async: bool = True) -> Any:
    if is_async:

        async def record_async(*args: Any, **kwargs: Any) -> None:
            calls.append(name)

        return record_async

    def record(*args: Any, **kwargs: Any) -> None:
        calls.append(name)

    return record


class TestModuleOrder:
    def test_modules_run_core_first_and_sections_after_the_radio_hub(self):
        # prepare: core's schema/settings before section seeders; start: the
        # config file sync (core) before anything resumes radios.
        assert [module.name for module in IN_PROCESS_LIFECYCLES] == [
            "loop-lag",
            "core",
            "sdr",
            "space",
            "radio",
            "sdr-manager-remote",
            "comms",
            "sea",
            "air",
        ]


class TestCoreModule:
    async def test_prepare_builds_schema_and_settings_in_order(self, monkeypatch):
        calls: list[str] = []
        for name in (
            "create_tables",
            "migrate_sdr_radios_to_settings",
            "migrate_renamed_namespaces",
            "prune_removed_settings",
            "seed_default_settings",
        ):
            monkeypatch.setattr(core, name, recorder(calls, name))

        await core.lifecycle.prepare()

        assert calls == [
            "create_tables",
            "migrate_sdr_radios_to_settings",
            "migrate_renamed_namespaces",
            "prune_removed_settings",
            "seed_default_settings",
        ]

    async def test_start_syncs_the_config_file_before_the_offline_map_runner(
        self, monkeypatch
    ):
        calls: list[str] = []
        monkeypatch.setattr(
            core.app_config_file.sync, "start", recorder(calls, "config.start")
        )
        monkeypatch.setattr(
            core.offline_map_job_runner, "start", recorder(calls, "offline.start")
        )

        await core.lifecycle.start()

        assert calls == ["config.start", "offline.start"]

    async def test_stop_stops_the_offline_runner_then_the_config_file_sync(
        self, monkeypatch
    ):
        calls: list[str] = []
        monkeypatch.setattr(
            core.app_config_file.sync, "stop", recorder(calls, "config.stop")
        )
        monkeypatch.setattr(
            core.offline_map_job_runner, "stop", recorder(calls, "offline.stop")
        )

        await core.lifecycle.stop()

        assert calls == ["offline.stop", "config.stop"]

    def test_wake_wakes_the_offline_map_runner_and_ends_alert_streams(
        self, monkeypatch
    ):
        calls: list[str] = []
        monkeypatch.setattr(
            core.offline_map_job_runner,
            "wake",
            recorder(calls, "offline.wake", is_async=False),
        )
        monkeypatch.setattr(
            core.notifications.streams,
            "wake",
            recorder(calls, "streams.wake", is_async=False),
        )
        core.lifecycle.wake()
        assert calls == ["offline.wake", "streams.wake"]

    async def test_start_reopens_alert_streams_closed_by_a_previous_wake(
        self, monkeypatch
    ):
        for name in ("start",):
            monkeypatch.setattr(core.app_config_file.sync, name, recorder([], name))
            monkeypatch.setattr(core.offline_map_job_runner, name, recorder([], name))
        monkeypatch.setattr(
            core.registry, "start", recorder([], "registry", is_async=False)
        )
        core.notifications.streams.wake()
        await core.lifecycle.start()
        assert core.notifications.streams._closing is False

    @pytest.mark.parametrize("mode", ["full", "sdr-manager-local-only"])
    async def test_start_logs_the_mode_core_runs_in(self, monkeypatch, caplog, mode):
        monkeypatch.setattr(core.settings, "sentinel_mode", mode)
        monkeypatch.setattr(core.app_config_file.sync, "start", recorder([], "config"))
        monkeypatch.setattr(
            core.offline_map_job_runner, "start", recorder([], "offline")
        )
        monkeypatch.setattr(
            core.registry, "start", recorder([], "registry", is_async=False)
        )

        with caplog.at_level(logging.INFO, logger="backend.modules.core"):
            await core.lifecycle.start()

        assert f"core: starting in {mode} mode" in caplog.messages


class TestAirModule:
    async def test_start_starts_the_squawk_watcher_and_stop_stops_it(self, monkeypatch):
        calls: list[str] = []
        monkeypatch.setattr(
            air.watcher, "start", recorder(calls, "watcher.start", is_async=False)
        )
        monkeypatch.setattr(air.watcher, "stop", recorder(calls, "watcher.stop"))
        await air.lifecycle.start()
        await air.lifecycle.stop()
        assert calls == ["watcher.start", "watcher.stop"]

    def test_air_starts_after_the_radio_hub(self):
        # The watcher asks the hub where the off-grid receiver is.
        order = [module.name for module in IN_PROCESS_LIFECYCLES]
        assert order.index("radio") < order.index("air")


class TestSdrModule:
    async def test_prepare_creates_its_tables_then_seeds_frequencies_then_the_band_plan(
        self, monkeypatch
    ):
        calls: list[str] = []
        monkeypatch.setattr(sdr, "create_sdr_tables", recorder(calls, "tables"))
        monkeypatch.setattr(
            sdr, "seed_sdr_data_from_files", recorder(calls, "frequencies")
        )
        monkeypatch.setattr(
            sdr, "seed_sdr_bandplan_from_file", recorder(calls, "bandplan")
        )

        await sdr.lifecycle.prepare()

        assert calls == ["tables", "frequencies", "bandplan"]


class TestSdrRecordingsReconcile:
    """The SDR section ends recordings never stopped and collects the radio hub's IQ captures."""

    @pytest.fixture(autouse=True)
    def no_reconcile_running(self, monkeypatch):
        monkeypatch.setattr(sdr, "_reconcile_task", None)

        async def no_abandoned_recordings() -> list[int]:
            return []

        monkeypatch.setattr(
            sdr.abandoned_recordings,
            "finalise_abandoned_recordings",
            no_abandoned_recordings,
        )

    async def test_start_reconciles_at_once_and_stop_cancels_the_loop(
        self, monkeypatch
    ):
        ran = asyncio.Event()

        async def reconcile() -> None:
            ran.set()

        monkeypatch.setattr(
            sdr.sdr_iq_capture_transfer, "reconcile_iq_captures", reconcile
        )

        await sdr.lifecycle.start()
        task = sdr._reconcile_task
        await asyncio.wait_for(ran.wait(), timeout=1)
        assert task is not None and not task.done()

        await sdr.lifecycle.stop()

        assert task.cancelled()
        assert sdr._reconcile_task is None

    async def test_a_failed_run_is_logged_and_the_loop_runs_again(
        self, monkeypatch, caplog
    ):
        outcomes = iter([RuntimeError("database is locked"), None])
        runs: list[str] = []
        sleeps: list[float] = []

        async def reconcile() -> None:
            runs.append("run")
            outcome = next(outcomes)
            if outcome is not None:
                raise outcome

        async def record_sleep(seconds: float) -> None:
            sleeps.append(seconds)
            if len(sleeps) == 2:
                raise asyncio.CancelledError

        monkeypatch.setattr(
            sdr.sdr_iq_capture_transfer, "reconcile_iq_captures", reconcile
        )
        monkeypatch.setattr(sdr.asyncio, "sleep", record_sleep)

        with (
            caplog.at_level(logging.ERROR, logger="sentinel_sdr.module"),
            pytest.raises(asyncio.CancelledError),
        ):
            await sdr._reconcile_recordings_loop()

        assert runs == ["run", "run"]
        assert sleeps == [sdr.sdr_iq_capture_transfer.RECONCILE_INTERVAL_S] * 2
        assert "IQ capture reconcile failed" in caplog.text

    async def test_a_failed_finalise_is_logged_and_the_iq_reconcile_still_runs(
        self, monkeypatch, caplog
    ):
        runs: list[str] = []

        async def finalise() -> list[int]:
            runs.append("finalise")
            raise RuntimeError("database is locked")

        async def reconcile() -> None:
            runs.append("reconcile")

        async def stop_after_one_pass(seconds: float) -> None:
            raise asyncio.CancelledError

        monkeypatch.setattr(
            sdr.abandoned_recordings, "finalise_abandoned_recordings", finalise
        )
        monkeypatch.setattr(
            sdr.sdr_iq_capture_transfer, "reconcile_iq_captures", reconcile
        )
        monkeypatch.setattr(sdr.asyncio, "sleep", stop_after_one_pass)

        with (
            caplog.at_level(logging.ERROR, logger="sentinel_sdr.module"),
            pytest.raises(asyncio.CancelledError),
        ):
            await sdr._reconcile_recordings_loop()

        assert runs == ["finalise", "reconcile"]
        assert "Ending abandoned recordings failed" in caplog.text

    async def test_stop_without_start_is_a_no_op(self):
        await sdr.lifecycle.stop()

        assert sdr._reconcile_task is None


class TestSpaceModule:
    async def test_prepare_creates_its_tables_then_backfills_the_radio_store(
        self, monkeypatch
    ):
        # Core no longer creates Space's tables, so in-process Space must.
        calls: list[str] = []
        monkeypatch.setattr(space, "create_space_tables", recorder(calls, "tables"))
        monkeypatch.setattr(
            space, "backfill_satellite_radio_store", recorder(calls, "backfill")
        )

        await space.lifecycle.prepare()

        assert calls == ["tables", "backfill"]


class TestRadioHubModule:
    async def test_start_resumes_decodes(self, monkeypatch):
        calls: list[str] = []
        monkeypatch.setattr(
            radio_hub.decode_router, "resume_persisted_aprs", recorder(calls, "aprs")
        )
        monkeypatch.setattr(
            radio_hub.decode_router, "resume_persisted_ais", recorder(calls, "ais")
        )

        await radio_hub.lifecycle.start()

        assert calls == ["aprs", "ais"]

    async def test_stop_stops_decoders_then_broadcasters(self, monkeypatch):
        calls: list[str] = []
        monkeypatch.setattr(
            radio_hub.sdr_decode_service,
            "shutdown_all_decoders",
            recorder(calls, "decoders"),
        )
        monkeypatch.setattr(
            radio_hub.sdr_service, "shutdown_all", recorder(calls, "broadcasters")
        )

        await radio_hub.lifecycle.stop()

        assert calls == ["decoders", "broadcasters"]

    def test_wake_wakes_subscribers_and_decoders(self, monkeypatch):
        calls: list[str] = []
        monkeypatch.setattr(
            radio_hub.sdr_service,
            "wake_all_subscribers",
            recorder(calls, "subscribers", is_async=False),
        )
        monkeypatch.setattr(
            radio_hub.sdr_decode_service,
            "wake_all_decoders",
            recorder(calls, "decoders", is_async=False),
        )

        radio_hub.lifecycle.wake()

        assert calls == ["subscribers", "decoders"]


class TestSeaModule:
    async def test_stop_stops_the_vessel_upkeep(self, monkeypatch):
        stopped: list[str] = []

        async def upkeep_stop() -> None:
            stopped.append("upkeep")

        monkeypatch.setattr(upkeep, "stop", upkeep_stop)
        await sea.lifecycle.stop()

        assert stopped == ["upkeep"]

    async def test_start_starts_the_upkeep_then_reconciles_the_ais_receiver(
        self, monkeypatch
    ):
        calls: list[str] = []

        async def upkeep_start() -> None:
            calls.append("upkeep")

        async def reconcile_now() -> bool:
            calls.append("receiver")
            return True

        monkeypatch.setattr(upkeep, "start", upkeep_start)
        monkeypatch.setattr(sea.sea_ais_receiver, "reconcile_now", reconcile_now)
        monkeypatch.setattr(sea, "_receiver_retry_task", None)
        await sea.lifecycle.start()
        # The reconcile runs in the background, after the upkeep has started.
        await asyncio.wait_for(sea._receiver_retry_task, timeout=1)
        assert calls == ["upkeep", "receiver"]

    def test_sea_starts_after_the_radio_hub(self):
        # The receiver asks the hub to decode, so the hub must be up first.
        order = [module.name for module in IN_PROCESS_LIFECYCLES]
        assert order.index("radio") < order.index("sea")


class TestSeaReceiverRetry:
    """A failed startup reconcile (core or the hub still starting) is retried
    every minute until it succeeds once (P6.4)."""

    @pytest.fixture(autouse=True)
    def quiet_upkeep(self, monkeypatch):
        async def upkeep_start() -> None:
            pass

        async def upkeep_stop() -> None:
            pass

        monkeypatch.setattr(upkeep, "start", upkeep_start)
        monkeypatch.setattr(upkeep, "stop", upkeep_stop)
        monkeypatch.setattr(sea, "_receiver_retry_task", None)

    def outcomes(self, monkeypatch, *results: bool) -> list[bool]:
        """Make reconcile_now return `results` in turn; returns the calls made."""
        remaining = iter(results)
        made: list[bool] = []

        async def reconcile_now() -> bool:
            result = next(remaining)
            made.append(result)
            return result

        monkeypatch.setattr(sea.sea_ais_receiver, "reconcile_now", reconcile_now)
        return made

    async def test_a_successful_startup_reconcile_needs_no_retry(self, monkeypatch):
        made = self.outcomes(monkeypatch, True)
        sleeps: list[float] = []

        async def record_sleep(seconds: float) -> None:
            sleeps.append(seconds)

        await sea.lifecycle.start()
        monkeypatch.setattr(sea.asyncio, "sleep", record_sleep)
        await asyncio.wait_for(sea._receiver_retry_task, timeout=1)

        assert made == [True]
        assert sleeps == []

    async def test_a_failed_start_schedules_a_retry(self, monkeypatch):
        self.outcomes(monkeypatch, False)

        await sea.lifecycle.start()
        try:
            assert sea._receiver_retry_task is not None
            assert not sea._receiver_retry_task.done()
        finally:
            await sea.lifecycle.stop()

    async def test_retries_a_minute_apart_until_one_succeeds(self, monkeypatch):
        made = self.outcomes(monkeypatch, False, False, True)
        sleeps: list[float] = []

        async def record_sleep(seconds: float) -> None:
            sleeps.append(seconds)

        monkeypatch.setattr(sea.asyncio, "sleep", record_sleep)

        await sea._reconcile_receiver_until_done()

        # The first try is immediate; each retry waits a minute.
        assert made == [False, False, True]
        assert sleeps == [sea.RECEIVER_RETRY_S] * 2
        assert sea.RECEIVER_RETRY_S == 60

    async def test_stop_cancels_a_pending_retry(self, monkeypatch):
        self.outcomes(monkeypatch, False)
        await sea.lifecycle.start()
        retry = sea._receiver_retry_task

        await sea.lifecycle.stop()

        assert retry is not None and retry.cancelled()
        assert sea._receiver_retry_task is None

    async def test_stop_still_stops_the_upkeep_after_a_retry(self, monkeypatch):
        self.outcomes(monkeypatch, False)
        stopped: list[str] = []

        async def upkeep_stop() -> None:
            stopped.append("upkeep")

        monkeypatch.setattr(upkeep, "stop", upkeep_stop)
        await sea.lifecycle.start()

        await sea.lifecycle.stop()

        assert stopped == ["upkeep"]


class TestReconcileNowReportsFailure:
    async def test_true_when_the_reconcile_ran(self, monkeypatch):
        async def reconcile(db) -> None:
            return None

        monkeypatch.setattr(sea.sea_ais_receiver, "reconcile", reconcile)

        assert await sea.sea_ais_receiver.reconcile_now() is True

    async def test_false_and_logged_when_it_raised(self, monkeypatch, caplog):
        async def reconcile(db) -> None:
            raise LookupError("no responder for hub.decode.ais.start")

        monkeypatch.setattr(sea.sea_ais_receiver, "reconcile", reconcile)

        assert await sea.sea_ais_receiver.reconcile_now() is False
        assert "AIS receiver reconcile failed" in caplog.text


class TestImportedAlone:
    """A section service imports its own module, which must load no other
    section's — the radio hub's responders above all (P6.4)."""

    def probe(self, code: str) -> list[str]:
        import json
        import os
        import subprocess
        import sys
        from pathlib import Path

        repo_root = Path(__file__).resolve().parents[2]
        environment = {
            **os.environ,
            "PYTHONPATH": str(repo_root),
        }
        result = subprocess.run(
            [sys.executable, "-c", code],
            cwd=repo_root,
            env=environment,
            capture_output=True,
            text=True,
            check=True,
        )
        return json.loads(result.stdout.strip().splitlines()[-1])

    def test_importing_one_module_loads_no_other(self):
        loaded = self.probe(
            "import json, sys\n"
            "import sentinel_comms.module\n"
            "print(json.dumps(sorted(m for m in sys.modules"
            " if m.startswith(('backend.modules.', 'sentinel_radio', 'sentinel_')))))\n"
        )

        # Comms's own package, the MeshCore library it hosts (ADR 0012: a library,
        # not a section, and it imports nothing from Sentinel), and of core's
        # modules only the manifest helper.
        assert [
            module
            for module in loaded
            if not module.startswith(("sentinel_comms", "sentinel_meshcore"))
        ] == ["backend.modules.manifest"]
        assert "sentinel_comms.module" in loaded


class _FakeFeed:
    """Stands in for the KISS TNC feed, recording start/stop/wake."""

    def __init__(self) -> None:
        self.started = 0
        self.stopped = 0
        self.woken = 0

    def wake(self) -> None:
        self.woken += 1

    async def start(self) -> None:
        self.started += 1

    async def stop(self) -> None:
        self.stopped += 1


class TestCommsModule:
    @pytest.fixture(autouse=True)
    def no_leftover_task(self, monkeypatch):
        monkeypatch.setattr(comms, "_cleanup_task", None)
        monkeypatch.setattr(comms, "_receiver_retry_task", None)

    @pytest.fixture(autouse=True)
    def fake_feed_and_receiver(self, monkeypatch):
        """Keep the lifecycle off the network, the radio hub and core's settings."""
        feed = _FakeFeed()
        monkeypatch.setattr(comms, "aprs_kiss_feed", feed)
        reconciles: list[bool] = []

        async def reconcile_now() -> bool:
            outcome = (
                self.reconcile_outcomes.pop(0) if self.reconcile_outcomes else True
            )
            reconciles.append(outcome)
            return outcome

        self.reconcile_outcomes: list[bool] = []
        monkeypatch.setattr(comms.aprs_receiver, "reconcile_now", reconcile_now)
        self.mesh_reloads = 0

        async def reload_mesh_settings() -> None:
            self.mesh_reloads += 1

        monkeypatch.setattr(comms.mesh, "reload_settings", reload_mesh_settings)
        self.feed = feed
        self.reconciles = reconciles

    async def test_start_reads_the_meshcore_settings_once(self, monkeypatch):
        monkeypatch.setattr(
            comms.aprs_store, "cleanup_expired", lambda now_ms: asyncio.sleep(0)
        )
        await comms.lifecycle.start()
        assert self.mesh_reloads == 1
        await comms.lifecycle.stop()

    async def test_prepare_creates_the_comms_and_meshcore_tables(self, monkeypatch):
        created: list[str] = []

        async def create_comms_tables() -> None:
            created.append("comms")

        async def create_mesh_tables() -> None:
            created.append("mesh")

        monkeypatch.setattr(comms, "create_comms_tables", create_comms_tables)
        monkeypatch.setattr(comms.mesh.container, "create_tables", create_mesh_tables)
        await comms.lifecycle.prepare()
        assert created == ["comms", "mesh"]

    async def test_meshcore_pruning_runs_only_between_start_and_stop(self, monkeypatch):
        monkeypatch.setattr(
            comms.aprs_store, "cleanup_expired", lambda now_ms: asyncio.sleep(0)
        )
        calls: list[str] = []

        async def start_mesh() -> None:
            # After the settings are read, so the first prune uses the operator's retention.
            calls.append(f"start after {self.mesh_reloads} reload")

        async def stop_mesh() -> None:
            calls.append("stop")

        monkeypatch.setattr(comms.mesh.container, "start", start_mesh)
        monkeypatch.setattr(comms.mesh.container, "stop", stop_mesh)
        await comms.lifecycle.start()
        assert calls == ["start after 1 reload"]
        await comms.lifecycle.stop()
        assert calls == ["start after 1 reload", "stop"]

    async def test_unreadable_meshcore_settings_do_not_stop_comms_starting(
        self, monkeypatch, caplog
    ):
        """Core's settings can be unreachable at start: the mesh is left with no
        sources, and the KISS feed and receiver still start."""
        monkeypatch.setattr(
            comms.aprs_store, "cleanup_expired", lambda now_ms: asyncio.sleep(0)
        )

        async def failing_reload() -> None:
            raise RuntimeError("core is down")

        monkeypatch.setattr(comms.mesh, "reload_settings", failing_reload)
        with caplog.at_level(logging.WARNING):
            await comms.lifecycle.start()
        assert "could not read the MeshCore settings" in caplog.text
        assert self.feed.started == 1
        await asyncio.wait_for(comms._receiver_retry_task, timeout=1)
        assert self.reconciles == [True]
        await comms.lifecycle.stop()

    async def test_start_starts_the_feed_and_reconciles_the_receiver_once(
        self, monkeypatch
    ):
        monkeypatch.setattr(
            comms.aprs_store, "cleanup_expired", lambda now_ms: asyncio.sleep(0)
        )
        await comms.lifecycle.start()
        assert self.feed.started == 1
        # The reconcile runs in the background; one that works ends its task.
        await asyncio.wait_for(comms._receiver_retry_task, timeout=1)
        assert self.reconciles == [True]
        await comms.lifecycle.stop()
        assert self.feed.stopped == 1

    def test_wake_lets_go_of_every_connection_for_shutdown(self, monkeypatch):
        woken: list[str] = []
        monkeypatch.setattr(
            comms, "aprs_kiss_feed", SimpleNamespace(wake=lambda: woken.append("kiss"))
        )
        monkeypatch.setattr(
            comms.mesh, "container", SimpleNamespace(wake=lambda: woken.append("mesh"))
        )
        comms.lifecycle.wake()
        assert woken == ["kiss", "mesh"]

    async def test_a_failed_startup_reconcile_is_retried_until_it_works(
        self, monkeypatch
    ):
        """Comms can start before core or the radio hub; the receiver must still
        be put right without waiting for a settings change."""
        monkeypatch.setattr(
            comms.aprs_store, "cleanup_expired", lambda now_ms: asyncio.sleep(0)
        )
        sleeps: list[float] = []
        real_sleep = asyncio.sleep

        async def record_sleep(seconds: float) -> None:
            sleeps.append(seconds)
            await real_sleep(0)

        self.reconcile_outcomes = [False, False, True]
        await comms.lifecycle.start()
        retry = comms._receiver_retry_task
        assert retry is not None
        monkeypatch.setattr(comms.asyncio, "sleep", record_sleep)
        await asyncio.wait_for(retry, timeout=1)
        assert self.reconciles == [False, False, True]
        assert sleeps.count(comms.RECEIVER_RETRY_S) == 2
        await comms.lifecycle.stop()

    async def test_stop_cancels_a_pending_receiver_retry(self, monkeypatch):
        monkeypatch.setattr(
            comms.aprs_store, "cleanup_expired", lambda now_ms: asyncio.sleep(0)
        )
        self.reconcile_outcomes = [False]
        await comms.lifecycle.start()
        retry = comms._receiver_retry_task
        assert retry is not None and not retry.done()
        await comms.lifecycle.stop()
        assert retry.cancelled()
        assert comms._receiver_retry_task is None
        assert self.feed.stopped == 1

    async def test_start_runs_cleanup_immediately_and_stop_cancels_the_loop(
        self, monkeypatch
    ):
        ran = asyncio.Event()

        async def cleanup_expired(now_ms: int) -> None:
            ran.set()

        monkeypatch.setattr(comms.aprs_store, "cleanup_expired", cleanup_expired)

        await comms.lifecycle.start()
        task = comms._cleanup_task
        await asyncio.wait_for(ran.wait(), timeout=1)
        # Still alive: it is sleeping until the next daily run.
        assert task is not None and not task.done()

        await comms.lifecycle.stop()

        assert task.cancelled()
        assert comms._cleanup_task is None

    async def test_a_failed_cleanup_is_logged_and_the_loop_keeps_running(
        self, monkeypatch, caplog
    ):
        ran = asyncio.Event()

        async def cleanup_expired(now_ms: int) -> None:
            ran.set()
            raise RuntimeError("db locked")

        monkeypatch.setattr(comms.aprs_store, "cleanup_expired", cleanup_expired)

        with caplog.at_level(logging.ERROR, logger="sentinel_comms.module"):
            await comms.lifecycle.start()
            task = comms._cleanup_task
            await asyncio.wait_for(ran.wait(), timeout=1)
            await asyncio.sleep(0)
            assert task is not None and not task.done()
            await comms.lifecycle.stop()

        assert "APRS station cleanup failed" in caplog.text

    async def test_a_failed_cleanup_is_retried_after_a_minute_not_a_day(
        self, monkeypatch
    ):
        """When Comms runs in its own container its first run can fall while
        core (which holds the retention setting) is still starting."""
        outcomes = iter([RuntimeError("core not up yet"), None, None])
        sleeps: list[float] = []

        async def cleanup_expired(now_ms: int) -> None:
            outcome = next(outcomes)
            if outcome is not None:
                raise outcome

        async def record_sleep(seconds: float) -> None:
            sleeps.append(seconds)
            if len(sleeps) == 2:
                raise asyncio.CancelledError

        monkeypatch.setattr(comms.aprs_store, "cleanup_expired", cleanup_expired)
        monkeypatch.setattr(comms.asyncio, "sleep", record_sleep)

        with pytest.raises(asyncio.CancelledError):
            await comms._daily_cleanup_loop()

        assert sleeps == [comms.CLEANUP_RETRY_S, comms.CLEANUP_INTERVAL_S]
        assert comms.CLEANUP_RETRY_S == 60
        assert comms.CLEANUP_INTERVAL_S == 24 * 60 * 60

    async def test_stop_without_start_is_a_no_op(self):
        await comms.lifecycle.stop()

        assert comms._cleanup_task is None
