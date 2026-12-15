"""Tests for Land's APRS receiver (sentinel_land/services/aprs_receiver.py).

The consequence here is hardware: a dongle decoding or not. With a radio
designated, that radio must decode; with none, whatever is decoding is released.
The radio hub is reached over the bus, which these tests replace with a recorder.
"""

from __future__ import annotations

import asyncio
import logging
from unittest.mock import AsyncMock

import pytest

from sentinel_land.services import aprs_receiver


class Settings:
    """Stand-in for core's settings: what read_setting answers."""

    def __init__(self, *, designated: object = None, decoding: object = None) -> None:
        self.values = {
            ("land", "aprsSdrRadioId"): designated,
            ("sdr", "aprs_radio_id"): decoding,
            # Radios are Land's only source, so a stored "online" must not matter.
            ("app", "connectivityMode"): "online",
            ("land", "sourceOverride"): "online",
        }

    async def read_setting(self, db, namespace: str, key: str, default=None):
        return self.values.get((namespace, key), default)


@pytest.fixture()
def hub(monkeypatch):
    """Records each request to the radio hub and answers ok."""
    request = AsyncMock(return_value={"ok": True})
    monkeypatch.setattr(aprs_receiver.bus, "request", request)
    return request


def use(monkeypatch, settings: Settings) -> None:
    monkeypatch.setattr(aprs_receiver, "read_setting", settings.read_setting)


def subjects(hub: AsyncMock) -> list[tuple[str, int]]:
    return [(call.args[0], call.args[1]["radio_id"]) for call in hub.await_args_list]


class TestDesiredReceiver:
    async def test_the_designated_radio_whatever_the_stored_mode(self, monkeypatch):
        use(monkeypatch, Settings(designated=3))
        assert await aprs_receiver.desired_receiver("db") == 3

    @pytest.mark.parametrize("designated", [None, "3", True])
    async def test_none_without_a_usable_designated_radio(self, monkeypatch, designated):
        use(monkeypatch, Settings(designated=designated))
        assert await aprs_receiver.desired_receiver("db") is None


class TestReconcile:
    async def test_starts_the_designated_radio(self, monkeypatch, hub):
        use(monkeypatch, Settings(designated=3, decoding=None))
        assert await aprs_receiver.reconcile("db") == {"ok": True}
        assert subjects(hub) == [("hub.decode.aprs.start", 3)]
        assert hub.await_args.args[1]["db"] == "db"

    async def test_restarts_even_when_it_is_already_decoding(self, monkeypatch, hub):
        # Starting the running radio is a no-op on the hub, and it recovers a
        # start that failed last time.
        use(monkeypatch, Settings(designated=3, decoding=3))
        await aprs_receiver.reconcile("db")
        assert subjects(hub) == [("hub.decode.aprs.start", 3)]

    async def test_a_refused_start_is_logged_and_returned(self, monkeypatch, hub, caplog):
        hub.return_value = {"ok": False, "message": "dongle unplugged"}
        use(monkeypatch, Settings(designated=3))
        with caplog.at_level(logging.WARNING, logger=aprs_receiver.__name__):
            assert await aprs_receiver.reconcile("db") == {"ok": False, "message": "dongle unplugged"}
        assert "could not start APRS decode on radio 3: dongle unplugged" in caplog.text

    async def test_stops_whatever_is_decoding_when_the_designation_is_cleared(self, monkeypatch, hub):
        use(monkeypatch, Settings(designated=None, decoding=5))
        await aprs_receiver.reconcile("db")
        assert subjects(hub) == [("hub.decode.aprs.stop", 5)]

    async def test_does_nothing_when_nothing_is_wanted_or_decoding(self, monkeypatch, hub):
        use(monkeypatch, Settings(designated=None, decoding=None))
        assert await aprs_receiver.reconcile("db") is None
        hub.assert_not_awaited()


class _FakeSession:
    async def __aenter__(self):
        return "db"

    async def __aexit__(self, *exc_info):
        return False


class TestReconcileNow:
    async def test_reports_success_with_a_session_of_its_own(self, monkeypatch):
        monkeypatch.setattr(aprs_receiver, "AsyncSessionLocal", _FakeSession)
        reconcile = AsyncMock()
        monkeypatch.setattr(aprs_receiver, "reconcile", reconcile)
        assert await aprs_receiver.reconcile_now() is True
        reconcile.assert_awaited_once_with("db")

    async def test_a_failure_is_logged_and_reported_never_raised(self, monkeypatch, caplog):
        monkeypatch.setattr(aprs_receiver, "AsyncSessionLocal", _FakeSession)
        monkeypatch.setattr(aprs_receiver, "reconcile", AsyncMock(side_effect=RuntimeError("core down")))
        with caplog.at_level(logging.ERROR, logger=aprs_receiver.__name__):
            assert await aprs_receiver.reconcile_now() is False
        assert "APRS receiver reconcile failed" in caplog.text


class TestSettingsTriggers:
    @pytest.fixture()
    def reconciles(self, monkeypatch):
        calls: list[int] = []

        async def reconcile_now() -> bool:
            calls.append(1)
            return True

        monkeypatch.setattr(aprs_receiver, "reconcile_now", reconcile_now)
        return calls

    async def test_a_change_of_receiver_reconciles_in_the_background(self, reconciles):
        await aprs_receiver._on_settings_changed({"keys": ["aprsSdrRadioId"]})
        # Not awaited by the settings save: it runs as a task.
        assert reconciles == []
        await asyncio.gather(*aprs_receiver._background)
        assert reconciles == [1]
        await asyncio.sleep(0)
        assert not aprs_receiver._background  # released once done

    @pytest.mark.parametrize("payload", [{"keys": ["aprsRetentionMinutes"]}, {"keys": ["sourceOverride"]}, {}])
    async def test_other_changes_start_nothing(self, reconciles, payload):
        await aprs_receiver._on_settings_changed(payload)
        assert not aprs_receiver._background
        assert reconciles == []
