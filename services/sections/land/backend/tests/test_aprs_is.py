"""Tests for Land's read-only APRS-IS feed (sentinel_land/services/aprs_is.py).

What matters most:

* the feed only connects when Land is enabled, online and its centre has a
  position, and says why not otherwise (the map's notice reads that);
* the login line is read-only (passcode -1) and carries the range filter
  around the chosen centre — this machine, or an SDR host;
* a dropped connection backs off politely and recovers, a silent one is
  replaced, and a changed setting reconnects at once;
* packets are parsed and stored exactly as the SDR decoder's are, and the
  stored picture is cleared when Land moves between APRS-IS and the SDR.

No test touches the network: the TCP connection is a pair of in-memory streams.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import re
from unittest.mock import AsyncMock, MagicMock

import pytest

from sentinel_land.services import aprs_is
from sentinel_land.services.aprs_is import AprsIsFeed, FeedConfig, config_from_settings

PACKET = b"M0ABC-9>APRS,TCPIP*,qAC,T2TEST:!5130.00N/00007.00W>Car\r\n"
LOCATION = {"latitude": 51.5, "longitude": -0.12}


def online_settings(**overrides: object) -> dict[str, object]:
    """Land enabled and online, everything else at its default."""
    return {"land.enabled": True, "land.sourceOverride": "online", **overrides}


def wanted_config(**overrides: object) -> FeedConfig:
    values: dict[str, object] = {
        "status": "connecting",
        "host": "rotate.aprs2.net",
        "port": 14580,
        "login": "M0ABC",
        "latitude": 51.5,
        "longitude": -0.12,
        "range_km": 100,
    }
    values.update(overrides)
    return FeedConfig(**values)  # type: ignore[arg-type]


class FakeWriter:
    """The writing half of a fake TCP connection: records what was sent."""

    def __init__(self) -> None:
        self.sent = b""
        self.closed = False

    def write(self, data: bytes) -> None:
        self.sent += data

    async def drain(self) -> None:
        return None

    def close(self) -> None:
        self.closed = True

    async def wait_closed(self) -> None:
        raise ConnectionResetError("already gone")  # must be swallowed


class FakeServer:
    """An in-memory APRS-IS server: each connect returns a reader fed with ``lines``."""

    def __init__(self, *line_batches: list[bytes], eof: bool = True) -> None:
        self.batches = list(line_batches)
        self.eof = eof
        self.connects: list[tuple[str, int]] = []
        self.writers: list[FakeWriter] = []

    async def connect(self, host: str, port: int, *, limit: int):
        self.connects.append((host, port))
        reader = asyncio.StreamReader(limit=limit)
        for line in self.batches.pop(0) if self.batches else []:
            reader.feed_data(line)
        if self.eof:
            reader.feed_eof()
        writer = FakeWriter()
        self.writers.append(writer)
        return reader, writer


# ── settings → what the feed should do ───────────────────────────────────────


class TestConfigFromSettings:
    def test_connects_with_the_defaults_around_this_machine(self):
        config = config_from_settings(online_settings(), LOCATION, "Q0ABCD")
        assert config.wanted
        assert (config.host, config.port) == ("rotate.aprs2.net", 14580)
        assert config.login == "Q0ABCD"
        assert config.range_km == 100
        assert config.filter == "r/51.5000/-0.1200/100"

    def test_uses_the_operators_server_callsign_and_range(self):
        settings = online_settings(
            **{
                "land.aprsIsServer": "euro.aprs2.net:10152",
                "land.aprsCallsign": "m0abc-9",
                "land.aprsRangeKm": 25,
            }
        )
        config = config_from_settings(settings, LOCATION, "Q0ABCD")
        assert (config.host, config.port, config.login, config.range_km) == ("euro.aprs2.net", 10152, "M0ABC-9", 25)

    def test_a_blank_range_means_the_default(self):
        config = config_from_settings(online_settings(**{"land.aprsRangeKm": ""}), LOCATION, "X")
        assert config.range_km == 100

    def test_disabled_land_does_nothing_but_still_reports_its_mode(self):
        config = config_from_settings({"land.enabled": False, "land.sourceOverride": "offgrid"}, LOCATION, "X")
        assert (config.status, config.mode, config.wanted) == ("disabled", "offgrid", False)

    def test_off_grid_with_a_designated_receiver_leaves_aprs_to_the_sdr(self):
        settings = {"land.enabled": True, "land.sourceOverride": "offgrid", "land.aprsSdrRadioId": 2}
        config = config_from_settings(settings, LOCATION, "X")
        assert (config.status, config.mode, config.wanted) == ("offgrid", "offgrid", False)

    @pytest.mark.parametrize("receiver", [None, "2", True])
    def test_off_grid_without_a_usable_receiver_says_where_to_choose_one(self, receiver):
        settings = {"land.enabled": True, "land.sourceOverride": "offgrid", "land.aprsSdrRadioId": receiver}
        config = config_from_settings(settings, LOCATION, "X")
        assert config.status == "no-receiver"
        assert "Off Grid APRS SDR" in config.error

    def test_off_grid_a_kiss_tnc_alone_is_a_source(self):
        settings = {"land.enabled": True, "land.sourceOverride": "offgrid", "land.aprsKissServer": "tnc:8001"}
        assert config_from_settings(settings, LOCATION, "X").status == "offgrid"

    @pytest.mark.parametrize("kiss", ["", "   ", 8001])
    def test_off_grid_a_blank_or_odd_kiss_address_is_no_source(self, kiss):
        settings = {"land.enabled": True, "land.sourceOverride": "offgrid", "land.aprsKissServer": kiss}
        assert config_from_settings(settings, LOCATION, "X").status == "no-receiver"

    def test_follows_the_app_wide_mode_when_land_has_no_override(self):
        settings = {"land.enabled": True, "app.connectivityMode": "offgrid", "land.aprsSdrRadioId": 1}
        assert config_from_settings(settings, LOCATION, "X").status == "offgrid"

    @pytest.mark.parametrize(
        "location",
        [None, "Newcastle", {"latitude": "north", "longitude": 0}, {"latitude": 95, "longitude": 0}, {}],
    )
    def test_no_usable_position_for_this_machine_asks_for_one(self, location):
        config = config_from_settings(online_settings(), location, "X")
        assert config.status == "no-location"
        assert config.error == "Set this machine's location in Settings to use APRS-IS"

    def test_no_position_for_an_sdr_host_names_the_host(self):
        settings = online_settings(**{"land.aprsRangeOrigin": {"kind": "sdr-manager", "sdrManagerHostId": 3}})
        config = config_from_settings(settings, None, "X", centre_name="The chosen SDR host")
        assert config.status == "no-location"
        assert config.error == "The chosen SDR host has no known position yet"

    def test_an_unusable_centre_setting_is_reported_not_guessed(self):
        settings = online_settings(**{"land.aprsRangeOrigin": {"kind": "moon"}})
        config = config_from_settings(settings, LOCATION, "X")
        assert config.status == "invalid-config"
        assert "range origin" in config.error

    @pytest.mark.parametrize(
        "key,value",
        [
            ("land.aprsIsServer", "rotate.aprs2.net:14580\nfilter r/0/0/9999"),
            ("land.aprsCallsign", "M0ABC pass 12345"),
            ("land.aprsRangeKm", 5000),
        ],
    )
    def test_a_stored_value_that_could_not_be_saved_today_is_refused(self, key, value):
        # A hand-edited config can reach the database; nothing unsafe may reach the login line.
        config = config_from_settings(online_settings(**{key: value}), LOCATION, "X")
        assert config.status == "invalid-config"
        assert key.split(".")[1] in config.error


class TestFeedConfig:
    def test_logs_in_read_only_with_the_range_filter(self):
        line = wanted_config(login="Q0WXYZ", latitude=54.95159, longitude=-1.53581, range_km=50).login_line()
        assert line == b"user Q0WXYZ pass -1 vers Sentinel 1.0 filter r/54.9516/-1.5358/50\r\n"

    def test_only_a_connecting_config_wants_a_connection(self):
        assert wanted_config().wanted
        for status in ("disabled", "offgrid", "no-receiver", "no-location", "invalid-config"):
            assert not FeedConfig(status=status).wanted  # type: ignore[arg-type]


def test_the_generated_login_is_a_read_only_name_no_one_holds():
    for _ in range(50):
        assert re.fullmatch(r"Q0[A-Z]{4}", aprs_is.generated_login())


@pytest.mark.parametrize(
    "failure,text",
    [
        (None, "connection closed"),
        (TimeoutError(), "the server stopped answering"),
        (ConnectionRefusedError(61, "Connection refused"), "Connection refused"),
        (ConnectionError("the server closed the connection"), "the server closed the connection"),
        (RuntimeError(), "RuntimeError"),
    ],
)
def test_a_failure_is_described_in_operator_words(failure, text):
    assert aprs_is._describe(failure) == text


# ── one connection ───────────────────────────────────────────────────────────


class TestSession:
    async def test_logs_in_after_the_banner_and_stores_each_packet(self):
        server = FakeServer([b"# aprsc 2.1.14\r\n", b"# logresp M0ABC unverified, server T2TEST\r\n", PACKET])
        stored = AsyncMock()
        feed = AprsIsFeed(connect=server.connect, store_event=stored)
        feed.reconnect_attempt = 3

        with pytest.raises(ConnectionError, match="closed the connection"):
            await feed._session(wanted_config())

        assert server.connects == [("rotate.aprs2.net", 14580)]
        assert server.writers[0].sent == wanted_config().login_line()
        assert feed.status == "live"
        assert feed.server_name == "T2TEST"
        assert feed.connected_at is not None
        assert feed.packets == 1
        (event, heard_at), _ = stored.await_args
        assert event["from"] == "M0ABC-9"
        assert heard_at == feed.last_packet_at
        # Traffic proved the connection works, so the back-off starts over.
        assert feed.reconnect_attempt == 0
        assert server.writers[0].closed

    async def test_a_server_that_closes_before_its_banner_is_a_failure(self):
        server = FakeServer([])
        feed = AprsIsFeed(connect=server.connect, store_event=AsyncMock())
        with pytest.raises(ConnectionError):
            await feed._session(wanted_config())
        assert server.writers[0].sent == b""  # never logged in
        assert server.writers[0].closed

    async def test_a_silent_connection_times_out(self, monkeypatch):
        monkeypatch.setattr(aprs_is, "READ_TIMEOUT_S", 0.01)
        server = FakeServer([b"# aprsc\r\n"], eof=False)
        feed = AprsIsFeed(connect=server.connect, store_event=AsyncMock())
        with pytest.raises(TimeoutError):
            await feed._session(wanted_config())
        assert server.writers[0].closed


class TestHandleLine:
    async def test_ignores_blank_overlong_and_unparsable_lines(self):
        stored = AsyncMock()
        feed = AprsIsFeed(store_event=stored)
        for line in (b"\r\n", b"X" * (aprs_is.MAX_LINE_BYTES + 1), b"not a packet\r\n"):
            await feed._handle_line(line)
        stored.assert_not_awaited()
        assert feed.packets == 0

    async def test_reads_the_server_name_only_from_the_login_reply(self):
        feed = AprsIsFeed(store_event=AsyncMock())
        await feed._handle_line(b"# aprsc 2.1.14 5 Dec 2026 T2TEST 1.2.3.4:14580\r\n")
        assert feed.server_name is None
        await feed._handle_line(b"# logresp Q0ABCD unverified, server T2NUERNBG\r\n")
        assert feed.server_name == "T2NUERNBG"
        await feed._handle_line(b"# logresp Q0ABCD unverified, server \r\n")
        assert feed.server_name is None

    async def test_a_store_failure_is_logged_and_the_feed_carries_on(self, caplog):
        feed = AprsIsFeed(store_event=AsyncMock(side_effect=RuntimeError("db locked")))
        with caplog.at_level(logging.ERROR, logger=aprs_is.__name__):
            await feed._handle_line(PACKET)
        assert feed.packets == 1
        assert "could not store an APRS-IS packet" in caplog.text


# ── supervision ──────────────────────────────────────────────────────────────


class TestBackOff:
    async def test_waits_longer_each_failure_in_a_row_up_to_the_last_step(self, monkeypatch):
        feed = AprsIsFeed(store_event=AsyncMock())
        waits: list[float] = []
        seen_next_attempt: list[int | None] = []

        async def record_wait(seconds: float) -> None:
            waits.append(seconds)
            seen_next_attempt.append(feed.next_attempt_at)

        monkeypatch.setattr(feed, "_wait", record_wait)
        for _ in range(len(aprs_is.BACKOFF_S) + 2):
            await feed._back_off(ConnectionRefusedError(61, "Connection refused"))

        assert waits == [*aprs_is.BACKOFF_S, aprs_is.BACKOFF_S[-1], aprs_is.BACKOFF_S[-1]]
        assert feed.status == "reconnecting"
        assert feed.error == "Connection refused"
        assert feed.reconnect_attempt == len(aprs_is.BACKOFF_S) + 2
        # The map is told when the next attempt is due, while it is pending.
        assert all(isinstance(due, int) for due in seen_next_attempt)
        assert feed.next_attempt_at is None


class TestFollowSource:
    async def test_clears_the_stored_picture_when_land_changes_source(self, monkeypatch):
        cleared = AsyncMock(return_value=7)
        monkeypatch.setattr(aprs_is.aprs_store, "clear_all", cleared)
        feed = AprsIsFeed(store_event=AsyncMock())

        await feed._follow_source(wanted_config())  # first source: nothing to clear
        await feed._follow_source(wanted_config(range_km=20))  # same source
        cleared.assert_not_awaited()

        await feed._follow_source(FeedConfig(status="offgrid", mode="offgrid"))
        await feed._follow_source(FeedConfig(status="no-receiver", mode="offgrid"))  # still the SDR
        assert cleared.await_count == 1
        await feed._follow_source(wanted_config())
        assert cleared.await_count == 2

    async def test_states_that_name_no_source_neither_clear_nor_count(self, monkeypatch):
        cleared = AsyncMock(return_value=0)
        monkeypatch.setattr(aprs_is.aprs_store, "clear_all", cleared)
        feed = AprsIsFeed(store_event=AsyncMock())
        await feed._follow_source(wanted_config())
        for config in (
            FeedConfig(status="disabled", mode="offgrid"),
            FeedConfig(status="disabled"),
            FeedConfig(status="no-location"),
        ):
            await feed._follow_source(config)
        await feed._follow_source(wanted_config())
        cleared.assert_not_awaited()


class TestSupervisor:
    @pytest.fixture(autouse=True)
    def fast(self, monkeypatch):
        monkeypatch.setattr(aprs_is, "CHECK_INTERVAL_S", 0.01)
        monkeypatch.setattr(aprs_is, "BACKOFF_S", (0.01,))
        monkeypatch.setattr(aprs_is.aprs_store, "clear_all", AsyncMock(return_value=0))

    async def _run_until(self, feed: AprsIsFeed, condition, timeout: float = 2.0) -> None:
        await feed.start()
        try:
            async with asyncio.timeout(timeout):
                while not condition():
                    await asyncio.sleep(0.005)
        finally:
            await feed.stop()

    async def test_reports_why_it_is_idle(self, monkeypatch):
        feed = AprsIsFeed(store_event=AsyncMock())
        reads = AsyncMock(return_value=FeedConfig(status="no-location", error="why"))
        monkeypatch.setattr(feed, "read_config", reads)
        # Twice round: idle, it re-checks the settings on its interval.
        await self._run_until(feed, lambda: reads.await_count >= 2)
        assert feed.status == "no-location"
        assert feed.error == "why"
        assert feed.snapshot()["server"] is None

    async def test_keeps_trying_when_the_settings_cannot_be_read(self, monkeypatch, caplog):
        feed = AprsIsFeed(store_event=AsyncMock())
        reads = AsyncMock(side_effect=[RuntimeError("core down"), FeedConfig(status="disabled")])
        monkeypatch.setattr(feed, "read_config", reads)
        with caplog.at_level(logging.WARNING, logger=aprs_is.__name__):
            await self._run_until(feed, lambda: reads.await_count >= 2)
        assert "could not read the APRS-IS settings" in caplog.text

    async def test_reconnects_after_the_server_drops_it(self, monkeypatch):
        server = FakeServer([b"# aprsc\r\n", PACKET], [b"# aprsc\r\n", PACKET])
        stored = AsyncMock()
        feed = AprsIsFeed(connect=server.connect, store_event=stored)
        monkeypatch.setattr(feed, "read_config", AsyncMock(return_value=wanted_config()))
        await self._run_until(feed, lambda: len(server.connects) >= 2 and stored.await_count >= 2)
        assert feed.reconnect_attempt >= 1

    async def test_a_changed_setting_replaces_the_live_connection(self, monkeypatch):
        server = FakeServer([b"# aprsc\r\n"], [b"# aprsc\r\n"], eof=False)
        feed = AprsIsFeed(connect=server.connect, store_event=AsyncMock())
        configs = [wanted_config(), wanted_config(), RuntimeError("blip"), wanted_config(range_km=10)]

        async def read_config() -> FeedConfig:
            latest = configs.pop(0) if len(configs) > 1 else configs[0]
            if isinstance(latest, Exception):
                raise latest
            return latest

        monkeypatch.setattr(feed, "read_config", read_config)
        await self._run_until(feed, lambda: len(server.writers) >= 2 and server.writers[1].sent != b"")
        assert server.writers[0].closed
        # The second login asks for the new range.
        assert server.writers[1].sent.endswith(b"/10\r\n")

    async def test_start_is_idempotent_and_stop_without_start_is_safe(self):
        feed = AprsIsFeed(store_event=AsyncMock())
        await feed.stop()
        feed.read_config = AsyncMock(return_value=FeedConfig(status="disabled"))  # type: ignore[method-assign]
        await feed.start()
        first = feed._task
        await feed.start()
        assert feed._task is first
        await feed.stop()
        assert feed._task is None
        assert first is not None and first.cancelled()

    async def test_wake_cancels_the_supervisor_for_shutdown(self):
        feed = AprsIsFeed(store_event=AsyncMock())
        feed.wake()  # nothing running: no-op
        feed.read_config = AsyncMock(return_value=FeedConfig(status="disabled"))  # type: ignore[method-assign]
        await feed.start()
        task = feed._task
        feed.wake()
        with contextlib.suppress(asyncio.CancelledError):
            await task
        assert task is not None and task.cancelled()

    async def test_a_poke_ends_the_wait_early(self):
        feed = AprsIsFeed(store_event=AsyncMock())
        waiting = asyncio.create_task(feed._wait(60))
        await asyncio.sleep(0)
        feed.poke()
        await asyncio.wait_for(waiting, timeout=1)
        assert not feed._poke.is_set()


class TestSnapshot:
    def test_describes_a_wanted_connection(self):
        feed = AprsIsFeed(store_event=AsyncMock())
        feed._config = wanted_config()
        feed.status = "live"
        snapshot = feed.snapshot()
        assert snapshot["mode"] == "online"
        assert snapshot["source"] == "aprs-is"
        assert snapshot["server"] == "rotate.aprs2.net:14580"
        assert snapshot["login"] == "M0ABC"
        assert snapshot["rangeKm"] == 100
        # There is no passcode to leak.
        assert "pass" not in str(snapshot).lower()

    def test_names_the_sdr_as_the_source_off_grid(self):
        feed = AprsIsFeed(store_event=AsyncMock())
        feed._config = FeedConfig(status="offgrid", mode="offgrid")
        snapshot = feed.snapshot()
        assert (snapshot["source"], snapshot["server"], snapshot["login"], snapshot["rangeKm"]) == (
            "sdr",
            None,
            None,
            None,
        )


# ── where the centre is ──────────────────────────────────────────────────────


class _FakeSession:
    async def __aenter__(self):
        return "db"

    async def __aexit__(self, *exc_info):
        return False


class TestReadConfig:
    @pytest.fixture(autouse=True)
    def no_database(self, monkeypatch):
        monkeypatch.setattr(aprs_is, "AsyncSessionLocal", _FakeSession)

    async def test_this_machine_uses_the_location_saved_in_settings(self, monkeypatch):
        monkeypatch.setattr(aprs_is, "domain_settings_map", AsyncMock(return_value=online_settings()))
        read_setting = AsyncMock(return_value=LOCATION)
        monkeypatch.setattr("backend.platform.settings_client.read_setting", read_setting)
        request = AsyncMock()
        monkeypatch.setattr(aprs_is.bus, "request", request)

        config = await AprsIsFeed(store_event=AsyncMock()).read_config()

        read_setting.assert_awaited_once_with("db", "app", "location", default=None)
        request.assert_not_awaited()
        assert config.filter == "r/51.5000/-0.1200/100"

    async def test_an_sdr_host_centre_asks_sdr_manager_remote_for_its_position(self, monkeypatch):
        settings = online_settings(**{"land.aprsRangeOrigin": {"kind": "sdr-manager", "sdrManagerHostId": 7}})
        monkeypatch.setattr(aprs_is, "domain_settings_map", AsyncMock(return_value=settings))
        request = AsyncMock(return_value={"ok": True, "found": True, "latitude": 54.95, "longitude": -1.53})
        monkeypatch.setattr(aprs_is.bus, "request", request)

        config = await AprsIsFeed(store_event=AsyncMock()).read_config()

        subject, payload = request.await_args.args
        assert subject == "sdr-manager.remote.host.location"
        assert payload == {"db": "db", "host_id": 7}
        assert config.filter == "r/54.9500/-1.5300/100"

    async def test_an_sdr_host_with_no_position_is_named_in_the_reason(self, monkeypatch):
        settings = online_settings(**{"land.aprsRangeOrigin": {"kind": "sdr-manager", "sdrManagerHostId": 7}})
        monkeypatch.setattr(aprs_is, "domain_settings_map", AsyncMock(return_value=settings))
        monkeypatch.setattr(aprs_is.bus, "request", AsyncMock(return_value={"ok": True, "found": False}))

        config = await AprsIsFeed(store_event=AsyncMock()).read_config()

        assert config.status == "no-location"
        assert config.error == "The chosen SDR host has no known position yet"

    @pytest.mark.parametrize(
        "radios,host_answer,expected",
        [
            pytest.param(
                [{"id": 3, "sdr_manager_host_id": 7}],
                {"ok": True, "found": True, "latitude": 54.95, "longitude": -1.53},
                "r/54.9500/-1.5300/100",
                id="at its SDR host",
            ),
            pytest.param(
                [{"id": 3, "sdr_manager_host_id": None, "latitude": 55.1, "longitude": -1.6}],
                None,
                "r/55.1000/-1.6000/100",
                id="where a plain radio was placed",
            ),
        ],
    )
    async def test_the_aprs_receiver_centre_follows_the_designated_sdr(
        self, monkeypatch, radios, host_answer, expected
    ):
        settings = online_settings(
            **{"land.aprsRangeOrigin": {"kind": "aprs-receiver", "sdrManagerHostId": None}, "land.aprsSdrRadioId": 3}
        )
        monkeypatch.setattr(aprs_is, "domain_settings_map", AsyncMock(return_value=settings))
        read_setting = AsyncMock(return_value=radios)
        monkeypatch.setattr("backend.platform.settings_client.read_setting", read_setting)
        request = AsyncMock(return_value=host_answer)
        monkeypatch.setattr(aprs_is.bus, "request", request)

        config = await AprsIsFeed(store_event=AsyncMock()).read_config()

        read_setting.assert_awaited_once_with("db", "sdr", "radios", default=[])
        assert config.filter == expected
        assert request.await_count == (1 if host_answer else 0)

    @pytest.mark.parametrize(
        "radio_id,radios",
        [
            pytest.param(None, [{"id": 3, "latitude": 55, "longitude": -1}], id="no receiver set"),
            pytest.param(True, [{"id": 1, "latitude": 55, "longitude": -1}], id="a boolean id"),
            pytest.param(3, "not a list", id="radios not a list"),
            pytest.param(3, [{"id": 4, "latitude": 55, "longitude": -1}, "junk"], id="receiver not listed"),
            pytest.param(3, [{"id": 3, "latitude": 55, "longitude": None}], id="no position"),
        ],
    )
    async def test_an_aprs_receiver_without_a_position_is_named_in_the_reason(self, monkeypatch, radio_id, radios):
        settings = online_settings(
            **{"land.aprsRangeOrigin": {"kind": "aprs-receiver"}, "land.aprsSdrRadioId": radio_id}
        )
        monkeypatch.setattr(aprs_is, "domain_settings_map", AsyncMock(return_value=settings))
        monkeypatch.setattr("backend.platform.settings_client.read_setting", AsyncMock(return_value=radios))

        config = await AprsIsFeed(store_event=AsyncMock()).read_config()

        assert config.status == "no-location"
        assert config.error is not None and config.error.startswith("The APRS receiver SDR")

    async def test_a_failed_position_request_reads_as_no_position(self, monkeypatch, caplog):
        monkeypatch.setattr(aprs_is.bus, "request", AsyncMock(side_effect=TimeoutError()))
        with caplog.at_level(logging.WARNING, logger=aprs_is.__name__):
            assert await AprsIsFeed._host_location("db", 7) is None
        assert "could not ask for SDR host 7" in caplog.text


class TestSettingsTriggers:
    async def test_a_change_to_a_setting_the_feed_reads_pokes_it(self, monkeypatch):
        poke = MagicMock()
        monkeypatch.setattr(aprs_is.feed, "poke", poke)
        await aprs_is._on_settings_changed("land")({"keys": ["aprsRangeOrigin"]})
        await aprs_is._on_settings_changed("app")({"keys": ["location"]})
        assert poke.call_count == 2

    async def test_other_changes_leave_it_alone(self, monkeypatch):
        poke = MagicMock()
        monkeypatch.setattr(aprs_is.feed, "poke", poke)
        await aprs_is._on_settings_changed("land")({"keys": ["aprsRetentionMinutes"]})
        await aprs_is._on_settings_changed("app")({"keys": ["mapTheme"]})
        await aprs_is._on_settings_changed("land")({})
        poke.assert_not_called()
