"""
tests/backend/test_upstream_rate_limit.py

Tests for backend/services/upstream_rate_limit.py, which spaces Air's calls to
the ADS-B decoder. The clock and sleep are replaced, so nothing really waits.
"""

import asyncio
from types import SimpleNamespace

import pytest

from backend.services import upstream_rate_limit
from backend.services.upstream_rate_limit import (
    MinimumIntervalRateLimiter,
    UpstreamThrottledError,
)

INTERVAL_SECONDS = 2.0


@pytest.fixture()
def clock(monkeypatch) -> SimpleNamespace:
    """A hand-wound clock that records each sleep instead of waiting."""
    fake_clock = SimpleNamespace(now=100.0, sleeps=[])

    async def record_sleep(seconds: float) -> None:
        fake_clock.sleeps.append(seconds)

    monkeypatch.setattr(
        upstream_rate_limit, "time", SimpleNamespace(monotonic=lambda: fake_clock.now)
    )
    monkeypatch.setattr(
        upstream_rate_limit,
        "asyncio",
        SimpleNamespace(Lock=asyncio.Lock, sleep=record_sleep),
    )
    return fake_clock


async def test_the_first_call_does_not_wait(clock):
    await MinimumIntervalRateLimiter(INTERVAL_SECONDS).acquire("decoder", 0)
    assert clock.sleeps == []


async def test_a_second_call_waits_for_the_rest_of_the_interval(clock):
    limiter = MinimumIntervalRateLimiter(INTERVAL_SECONDS)
    await limiter.acquire("decoder", 5)
    clock.now += 0.5
    await limiter.acquire("decoder", 5)
    assert clock.sleeps == [1.5]


async def test_a_call_after_the_interval_does_not_wait(clock):
    limiter = MinimumIntervalRateLimiter(INTERVAL_SECONDS)
    await limiter.acquire("decoder", 0)
    clock.now += INTERVAL_SECONDS
    await limiter.acquire("decoder", 0)
    assert clock.sleeps == []


async def test_calls_arriving_together_each_get_their_own_slot(clock):
    limiter = MinimumIntervalRateLimiter(INTERVAL_SECONDS)
    await asyncio.gather(*(limiter.acquire("decoder", 10) for _ in range(3)))
    assert clock.sleeps == [2.0, 4.0]


async def test_a_wait_of_exactly_the_maximum_is_allowed(clock):
    limiter = MinimumIntervalRateLimiter(INTERVAL_SECONDS)
    await limiter.acquire("decoder", 0)
    await limiter.acquire("decoder", INTERVAL_SECONDS)
    assert clock.sleeps == [INTERVAL_SECONDS]


async def test_a_refused_call_does_not_wait_or_use_up_a_slot(clock):
    limiter = MinimumIntervalRateLimiter(INTERVAL_SECONDS)
    await limiter.acquire("decoder", 0)
    with pytest.raises(UpstreamThrottledError, match="decoder"):
        await limiter.acquire("decoder", 1.9)
    assert clock.sleeps == []

    # Had the refusal reserved a slot, this wait would be two intervals.
    await limiter.acquire("decoder", 10)
    assert clock.sleeps == [INTERVAL_SECONDS]


async def test_hosts_do_not_throttle_each_other(clock):
    limiter = MinimumIntervalRateLimiter(INTERVAL_SECONDS)
    await limiter.acquire("decoder-one", 0)
    await limiter.acquire("decoder-two", 0)
    assert clock.sleeps == []
