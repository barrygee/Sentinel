"""Regression: a radio hub that never answers must not hang Land or Sea.

Land once started before the broker allowed its new subjects; its startup
receiver reconcile sent `hub.decode.aprs.stop` with no timeout, the request was
refused and never answered, and Land never finished starting. Now the startup
reconcile runs in the background and every hub request has a bounded timeout.
"""

from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock

import pytest

import sentinel_land.module as land
import sentinel_sea.module as sea
from sentinel_land.services import aprs_receiver
from sentinel_sea.services import sea_ais_receiver
from sentinel_sea.services.vessel_upkeep import upkeep


class _FakeFeed:
    async def start(self) -> None:
        pass

    async def stop(self) -> None:
        pass


async def _never_answers() -> bool:
    await asyncio.Event().wait()  # a request nobody replies to
    return True


async def test_land_finishes_starting_while_the_hub_never_answers(monkeypatch):
    monkeypatch.setattr(land, "aprs_is_feed", _FakeFeed())
    monkeypatch.setattr(land, "aprs_kiss_feed", _FakeFeed())
    monkeypatch.setattr(
        land.aprs_store, "cleanup_expired", lambda now_ms: asyncio.sleep(0)
    )
    monkeypatch.setattr(land.aprs_receiver, "reconcile_now", _never_answers)
    monkeypatch.setattr(land, "_cleanup_task", None)
    monkeypatch.setattr(land, "_receiver_retry_task", None)
    await asyncio.wait_for(land.lifecycle.start(), timeout=1)
    assert (
        land._receiver_retry_task is not None and not land._receiver_retry_task.done()
    )
    await land.lifecycle.stop()


async def test_sea_finishes_starting_while_the_hub_never_answers(monkeypatch):
    monkeypatch.setattr(upkeep, "start", AsyncMock())
    monkeypatch.setattr(upkeep, "stop", AsyncMock())
    monkeypatch.setattr(sea.sea_ais_receiver, "reconcile_now", _never_answers)
    monkeypatch.setattr(sea, "_receiver_retry_task", None)
    await asyncio.wait_for(sea.lifecycle.start(), timeout=1)
    assert sea._receiver_retry_task is not None and not sea._receiver_retry_task.done()
    await sea.lifecycle.stop()


@pytest.mark.parametrize(
    "receiver,designated_key,decoding_key,kind",
    [
        (aprs_receiver, ("land", "aprsSdrRadioId"), ("sdr", "aprs_radio_id"), "aprs"),
        (sea_ais_receiver, ("sea", "aisSdrRadioId"), ("sdr", "ais_radio_id"), "ais"),
    ],
)
@pytest.mark.parametrize("designated,expected_subject", [(3, "start"), (None, "stop")])
async def test_every_hub_request_has_a_bounded_timeout(
    monkeypatch, receiver, designated_key, decoding_key, kind, designated, expected_subject
):
    values = {designated_key: designated, decoding_key: 3}

    async def read_setting(db, namespace, key, default=None):
        return values.get((namespace, key), default)

    async def off_grid(domain, db):
        return "offgrid"

    request = AsyncMock(return_value={"ok": True})
    monkeypatch.setattr(receiver, "read_setting", read_setting)
    # Only Land's receiver still follows the connectivity mode.
    monkeypatch.setattr(aprs_receiver, "resolve_effective_mode", off_grid)
    monkeypatch.setattr(receiver.bus, "request", request)

    await receiver.reconcile("db")

    assert request.await_args.args[0] == f"hub.decode.{kind}.{expected_subject}"
    assert (
        request.await_args.kwargs["timeout"] == receiver.HUB_REQUEST_TIMEOUT_S == 30.0
    )


async def test_a_request_that_times_out_fails_the_reconcile_and_frees_the_lock(
    monkeypatch,
):
    monkeypatch.setattr(
        aprs_receiver, "reconcile", AsyncMock(side_effect=TimeoutError())
    )
    assert await aprs_receiver.reconcile_now() is False
    assert not aprs_receiver._reconcile_lock.locked()
