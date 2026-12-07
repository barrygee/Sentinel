"""Event-loop lag monitor (no-Docker plan, task 1.8).

Sentinel without Docker runs core, every section and the radio hub on one event
loop, so one blocking call anywhere (a sync file read, a slow SQLite commit, a
CPU-heavy parse) stalls every other request, WebSocket and poller. This monitor
makes that visible: a background task asks to wake every `interval_s` and
measures how late it actually woke. The lateness is the time the loop spent
busy with something else.

A wake-up later than `warn_threshold_ms` is logged as a warning, at most once per
`warn_every_s` so a loop that is slow for a while can't flood the log. The p95
and maximum over the most recent samples are exposed by `snapshot()`; core's
`/health` reports them, which is where `sentinel doctor` reads loop lag.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import math
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass

from backend.platform.lifecycle import ModuleLifecycle

logger = logging.getLogger(__name__)

DEFAULT_INTERVAL_S = 0.5
DEFAULT_WARN_THRESHOLD_MS = 100.0
DEFAULT_WARN_EVERY_S = 30.0
# 600 samples at 0.5 s = the last five minutes.
DEFAULT_WINDOW_SAMPLES = 600


@dataclass(frozen=True)
class LoopLagSnapshot:
    """Loop lag over the recent window, in milliseconds; `None` before the first sample."""

    p95_ms: float | None
    max_ms: float | None
    samples: int

    def as_json(self) -> dict[str, float | int | None]:
        """The snapshot as a JSON-ready dict, lag rounded to 0.1 ms."""
        return {
            "p95_ms": None if self.p95_ms is None else round(self.p95_ms, 1),
            "max_ms": None if self.max_ms is None else round(self.max_ms, 1),
            "samples": self.samples,
        }


def percentile(sorted_values: list[float], fraction: float) -> float:
    """The nearest-rank percentile of an already-sorted, non-empty list."""
    rank = max(1, math.ceil(fraction * len(sorted_values)))
    return sorted_values[rank - 1]


class LoopLagMonitor:
    """Measures how late the running event loop wakes a sleeping task."""

    def __init__(
        self,
        *,
        interval_s: float = DEFAULT_INTERVAL_S,
        warn_threshold_ms: float = DEFAULT_WARN_THRESHOLD_MS,
        warn_every_s: float = DEFAULT_WARN_EVERY_S,
        window_samples: int = DEFAULT_WINDOW_SAMPLES,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._interval_s = interval_s
        self._warn_threshold_ms = warn_threshold_ms
        self._warn_every_s = warn_every_s
        self._clock = clock
        self._lag_samples_ms: deque[float] = deque(maxlen=window_samples)
        self._last_warning_at: float | None = None
        self._task: asyncio.Task[None] | None = None

    def record(self, lag_ms: float) -> None:
        """Add one measured lag, and warn when it is over the threshold (rate-limited)."""
        self._lag_samples_ms.append(lag_ms)
        if lag_ms <= self._warn_threshold_ms:
            return
        now = self._clock()
        if self._last_warning_at is not None and now - self._last_warning_at < self._warn_every_s:
            return
        self._last_warning_at = now
        logger.warning(
            "event loop lag %.0f ms (over %.0f ms): something blocked the loop",
            lag_ms,
            self._warn_threshold_ms,
        )

    def snapshot(self) -> LoopLagSnapshot:
        """The p95 and maximum lag over the recent window."""
        if not self._lag_samples_ms:
            return LoopLagSnapshot(p95_ms=None, max_ms=None, samples=0)
        ordered = sorted(self._lag_samples_ms)
        return LoopLagSnapshot(p95_ms=percentile(ordered, 0.95), max_ms=ordered[-1], samples=len(ordered))

    async def _run(self) -> None:
        while True:
            expected_wake = self._clock() + self._interval_s
            await asyncio.sleep(self._interval_s)
            # Never negative: a clock that woke early is no lag, not "negative" lag.
            self.record(max(0.0, (self._clock() - expected_wake) * 1000.0))

    async def start(self) -> None:
        """Start sampling on the running loop; clears samples from a previous run."""
        if self._task is not None:
            return
        self._lag_samples_ms.clear()
        self._last_warning_at = None
        self._task = asyncio.create_task(self._run(), name="loop-lag-monitor")

    async def stop(self) -> None:
        """Stop sampling and wait for the task to end."""
        task, self._task = self._task, None
        if task is None:
            return
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task


monitor = LoopLagMonitor()
"""The process's monitor: started by core's lifecycles, read by core's `/health`."""

lifecycle = ModuleLifecycle(name="loop-lag", start=monitor.start, stop=monitor.stop)
