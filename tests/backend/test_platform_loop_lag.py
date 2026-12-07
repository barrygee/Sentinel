"""The event-loop lag monitor (backend/platform/loop_lag.py, no-Docker plan task 1.8)."""

from __future__ import annotations

import asyncio
import logging
import time

import pytest

from backend.platform import loop_lag
from backend.platform.loop_lag import LoopLagMonitor, LoopLagSnapshot, percentile


class FakeClock:
    """A monotonic clock the test moves by hand."""

    def __init__(self, now: float = 1000.0) -> None:
        self.now = now

    def __call__(self) -> float:
        return self.now


class TestPercentile:
    def test_takes_the_nearest_rank(self):
        values = [float(value) for value in range(1, 21)]

        # Rank ceil(0.95 * 20) = 19.
        assert percentile(values, 0.95) == 19.0

    def test_rounds_the_rank_up(self):
        # ceil(0.95 * 10) = 10: the top value, not an interpolation below it.
        assert percentile([float(value) for value in range(1, 11)], 0.95) == 10.0

    def test_a_single_value_is_every_percentile(self):
        assert percentile([42.0], 0.95) == 42.0

    def test_a_zero_fraction_is_the_smallest_value_not_an_index_error(self):
        assert percentile([3.0, 7.0, 9.0], 0.0) == 3.0


class TestSnapshot:
    def test_has_no_lag_before_the_first_sample(self):
        assert LoopLagMonitor().snapshot() == LoopLagSnapshot(
            p95_ms=None, max_ms=None, samples=0
        )

    def test_reports_the_p95_maximum_and_count(self):
        monitor = LoopLagMonitor(warn_threshold_ms=10_000)
        # Recorded out of order: the snapshot must sort them.
        for lag_ms in [5.0, 1.0, 20.0, 3.0, 2.0, 4.0, 8.0, 6.0, 7.0, 9.0]:
            monitor.record(lag_ms)

        assert monitor.snapshot() == LoopLagSnapshot(
            p95_ms=20.0, max_ms=20.0, samples=10
        )

    def test_p95_ignores_a_single_spike_among_many_samples(self):
        monitor = LoopLagMonitor(warn_threshold_ms=10_000)
        for _ in range(99):
            monitor.record(1.0)
        monitor.record(500.0)

        snapshot = monitor.snapshot()
        assert snapshot.p95_ms == 1.0
        assert snapshot.max_ms == 500.0
        assert snapshot.samples == 100

    def test_keeps_only_the_most_recent_window(self):
        monitor = LoopLagMonitor(window_samples=3, warn_threshold_ms=10_000)
        for lag_ms in [900.0, 1.0, 2.0, 3.0]:
            monitor.record(lag_ms)

        # The 900 ms sample fell out of the window.
        assert monitor.snapshot() == LoopLagSnapshot(p95_ms=3.0, max_ms=3.0, samples=3)


class TestSnapshotAsJson:
    def test_rounds_lag_to_a_tenth_of_a_millisecond(self):
        snapshot = LoopLagSnapshot(p95_ms=12.345, max_ms=250.06, samples=7)

        assert snapshot.as_json() == {"p95_ms": 12.3, "max_ms": 250.1, "samples": 7}

    def test_keeps_null_lag_before_the_first_sample(self):
        snapshot = LoopLagSnapshot(p95_ms=None, max_ms=None, samples=0)

        assert snapshot.as_json() == {"p95_ms": None, "max_ms": None, "samples": 0}


class TestRecordWarnings:
    def warnings(self, caplog: pytest.LogCaptureFixture) -> list[str]:
        return [
            record.getMessage()
            for record in caplog.records
            if record.name == "backend.platform.loop_lag"
            and record.levelno == logging.WARNING
        ]

    def test_lag_at_the_threshold_is_not_a_warning(self, caplog):
        caplog.set_level(logging.WARNING)
        monitor = LoopLagMonitor(warn_threshold_ms=100.0)

        monitor.record(99.0)
        monitor.record(100.0)

        assert self.warnings(caplog) == []
        assert monitor.snapshot().samples == 2

    def test_lag_over_the_threshold_is_a_warning(self, caplog):
        caplog.set_level(logging.WARNING)
        monitor = LoopLagMonitor(warn_threshold_ms=100.0)

        monitor.record(250.4)

        assert self.warnings(caplog) == [
            "event loop lag 250 ms (over 100 ms): something blocked the loop"
        ]

    def test_warns_at_most_once_per_interval_but_records_every_sample(self, caplog):
        caplog.set_level(logging.WARNING)
        clock = FakeClock()
        monitor = LoopLagMonitor(
            warn_threshold_ms=100.0, warn_every_s=30.0, clock=clock
        )

        monitor.record(200.0)
        clock.now += 29.9
        monitor.record(300.0)

        assert len(self.warnings(caplog)) == 1
        assert monitor.snapshot().max_ms == 300.0
        assert monitor.snapshot().samples == 2

    def test_warns_again_once_the_interval_has_passed(self, caplog):
        caplog.set_level(logging.WARNING)
        clock = FakeClock()
        monitor = LoopLagMonitor(
            warn_threshold_ms=100.0, warn_every_s=30.0, clock=clock
        )

        monitor.record(200.0)
        clock.now += 30.0
        monitor.record(300.0)

        assert self.warnings(caplog) == [
            "event loop lag 200 ms (over 100 ms): something blocked the loop",
            "event loop lag 300 ms (over 100 ms): something blocked the loop",
        ]

    def test_a_quiet_sample_does_not_reset_the_warning_interval(self, caplog):
        caplog.set_level(logging.WARNING)
        clock = FakeClock()
        monitor = LoopLagMonitor(
            warn_threshold_ms=100.0, warn_every_s=30.0, clock=clock
        )

        monitor.record(200.0)
        clock.now += 10.0
        monitor.record(1.0)
        clock.now += 10.0
        monitor.record(400.0)

        assert len(self.warnings(caplog)) == 1


class SampleCollectingMonitor(LoopLagMonitor):
    """Records every measured lag, and signals once `wanted` samples have arrived."""

    def __init__(self, wanted: int, **kwargs) -> None:
        super().__init__(**kwargs)
        self.measured: list[float] = []
        self.wanted = wanted
        self.enough = asyncio.Event()

    def record(self, lag_ms: float) -> None:
        super().record(lag_ms)
        self.measured.append(lag_ms)
        if len(self.measured) >= self.wanted:
            self.enough.set()


class TestSampling:
    async def test_measures_how_late_the_loop_woke_and_never_reports_negative_lag(self):
        # Clock readings, in call order: before sleep 1, after sleep 1 (0.3 s late
        # for a 0.01 s sleep), before sleep 2, after sleep 2 (earlier than
        # expected: a clock can't make lag negative). Then the clock stands still.
        readings = iter([0.0, 0.31, 1.0, 0.5])

        def scripted_clock() -> float:
            return next(readings, 0.0)

        monitor = SampleCollectingMonitor(
            wanted=2, interval_s=0.01, warn_threshold_ms=10_000, clock=scripted_clock
        )
        await monitor.start()
        try:
            await asyncio.wait_for(monitor.enough.wait(), timeout=5)
        finally:
            await monitor.stop()

        assert monitor.measured[0] == pytest.approx(300.0)
        assert monitor.measured[1] == 0.0

    async def test_sees_a_blocking_call_on_the_real_loop(self):
        monitor = SampleCollectingMonitor(
            wanted=1, interval_s=0.01, warn_threshold_ms=10_000
        )
        await monitor.start()
        try:
            # Let the monitor take its first reading and start sleeping, then
            # block the loop on purpose: its wake-up is held up behind the block.
            await asyncio.sleep(0)
            time.sleep(0.15)
            await asyncio.wait_for(monitor.enough.wait(), timeout=5)
        finally:
            await monitor.stop()

        assert monitor.measured[0] >= 100.0


class TestStartAndStop:
    async def test_stop_ends_the_sampling_task(self):
        monitor = LoopLagMonitor(interval_s=0.01)
        await monitor.start()
        task = monitor._task
        assert task is not None and not task.done()

        await monitor.stop()

        assert task.cancelled()
        assert monitor._task is None

    async def test_starting_twice_keeps_one_task(self):
        monitor = LoopLagMonitor(interval_s=0.01)
        await monitor.start()
        first_task = monitor._task
        try:
            await monitor.start()
            assert monitor._task is first_task
        finally:
            await monitor.stop()

    async def test_stop_before_start_does_nothing(self):
        monitor = LoopLagMonitor()

        await monitor.stop()

        assert monitor._task is None

    async def test_stop_twice_is_harmless(self):
        monitor = LoopLagMonitor(interval_s=0.01)
        await monitor.start()

        await monitor.stop()
        await monitor.stop()

        assert monitor._task is None

    async def test_a_restart_forgets_the_previous_run(self, caplog):
        caplog.set_level(logging.WARNING)
        clock = FakeClock()
        # A long interval: no sample of its own arrives during the test.
        monitor = LoopLagMonitor(
            interval_s=60, warn_threshold_ms=100.0, warn_every_s=30.0, clock=clock
        )
        monitor.record(500.0)
        await monitor.start()
        await monitor.stop()

        assert monitor.snapshot().samples == 0
        # The warning interval was reset too: a new slow sample warns at once.
        monitor.record(400.0)
        assert (
            len(
                [
                    record
                    for record in caplog.records
                    if record.levelno == logging.WARNING
                ]
            )
            == 2
        )


class TestModuleLifecycle:
    def test_the_lifecycle_runs_the_process_monitor(self):
        assert loop_lag.lifecycle.name == "loop-lag"
        assert loop_lag.lifecycle.start == loop_lag.monitor.start
        assert loop_lag.lifecycle.stop == loop_lag.monitor.stop
        assert loop_lag.lifecycle.prepare is None
        assert loop_lag.lifecycle.wake is None

    async def test_the_lifecycle_starts_and_stops_sampling(self):
        await loop_lag.lifecycle.start()
        try:
            assert loop_lag.monitor._task is not None
        finally:
            await loop_lag.lifecycle.stop()

        assert loop_lag.monitor._task is None
