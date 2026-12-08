"""Land's off-grid KISS TNC feed (``sentinel_land.services.aprs_kiss``).

What matters: KISS framing and AX.25 addresses decode into exactly the TNC2
line the APRS parser reads (so a station from the TNC is stored like one from
the SDR); junk, oversized and non-APRS frames are dropped rather than stored;
the feed connects only while Land is enabled, off grid and has a valid address;
it reconnects with back-off when the TNC drops; and it never writes to the TNC,
so it cannot transmit.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import socket
from unittest.mock import AsyncMock, MagicMock

import pytest

from sentinel_land.services import aprs_kiss
from sentinel_land.services.aprs_kiss import (
    FEND,
    FESC,
    MAX_FRAME_BYTES,
    TFEND,
    TFESC,
    AprsKissFeed,
    KissConfig,
    KissFrameReader,
    ax25_to_tnc2,
    config_from_settings,
    kiss_unescape,
)

# ── building frames ───────────────────────────────────────────────────────────


def address(call: str, ssid: int = 0, *, repeated: bool = False, last: bool = False) -> bytes:
    """One AX.25 address field: six shifted callsign bytes, then the SSID byte."""
    padded = call.ljust(6)[:6].encode("ascii")
    ssid_byte = 0x60 | (ssid << 1) | (0x80 if repeated else 0) | (0x01 if last else 0)
    return bytes(byte << 1 for byte in padded) + bytes((ssid_byte,))


def ui_frame(info: bytes = b"!5130.00N/00007.00W>Car", *, digipeaters: list[bytes] | None = None) -> bytes:
    """An APRS UI frame from M0ABC-9 to APRS, with the given digipeater fields."""
    digis = digipeaters or []
    fields = [address("APRS"), address("M0ABC", 9, last=not digis), *digis]
    return b"".join(fields) + bytes((0x03, 0xF0)) + info


def kiss(frame: bytes, *, command: int = 0x00) -> bytes:
    """``frame`` wrapped as one KISS frame, byte-stuffed."""
    stuffed = frame.replace(bytes((FESC,)), bytes((FESC, TFESC))).replace(bytes((FEND,)), bytes((FESC, TFEND)))
    return bytes((FEND, command)) + stuffed + bytes((FEND,))


TNC2_LINE = "M0ABC-9>APRS:!5130.00N/00007.00W>Car"
ADDRESS = "192.168.1.20:8001"


def offgrid_settings(**overrides: object) -> dict[str, object]:
    """Land enabled, off grid, with a KISS TNC address."""
    return {"land.enabled": True, "land.sourceOverride": "offgrid", "land.aprsKissServer": ADDRESS, **overrides}


# ── KISS and AX.25 decoding ───────────────────────────────────────────────────


class TestKissUnescape:
    def test_restores_both_escaped_bytes_and_leaves_others_alone(self):
        assert kiss_unescape(bytes((1, FESC, TFEND, 2, FESC, TFESC, 3))) == bytes((1, FEND, 2, FESC, 3))

    def test_an_escape_before_an_ordinary_byte_keeps_that_byte(self):
        # Not valid KISS, but the byte is passed through rather than lost.
        assert kiss_unescape(bytes((FESC, 0x41))) == b"A"


class TestAx25ToTnc2:
    def test_a_direct_packet(self):
        assert ax25_to_tnc2(ui_frame()) == TNC2_LINE

    def test_marks_the_last_digipeater_that_repeated_it(self):
        digis = [address("WIDE1", 0, repeated=True), address("WIDE2", 1, repeated=True), address("WIDE2", 0, last=True)]
        assert ax25_to_tnc2(ui_frame(digipeaters=digis)) == "M0ABC-9>APRS,WIDE1,WIDE2-1*,WIDE2:!5130.00N/00007.00W>Car"

    def test_no_star_when_no_digipeater_has_repeated_it(self):
        digis = [address("WIDE1", 1, last=True)]
        assert ax25_to_tnc2(ui_frame(digipeaters=digis)) == "M0ABC-9>APRS,WIDE1-1:!5130.00N/00007.00W>Car"

    def test_line_breaks_in_the_info_field_become_spaces(self):
        assert ax25_to_tnc2(ui_frame(b">Hello\r\nthere\r")) == "M0ABC-9>APRS:>Hello  there"

    @pytest.mark.parametrize(
        "frame",
        [
            pytest.param(b"", id="empty"),
            pytest.param(address("APRS") + address("M0ABC")[:3], id="address cut short"),
            pytest.param(address("APRS", last=True) + bytes((0x03, 0xF0)) + b"!x", id="one address only"),
            pytest.param(address("") + address("M0ABC", last=True) + bytes((0x03, 0xF0)) + b"!x", id="blank call"),
            pytest.param(b"".join(address(f"D{index}") for index in range(11)) + b"\x03\xf0!x", id="eleven addresses"),
            pytest.param(address("APRS") + address("M0ABC", last=True) + bytes((0x13, 0xF0)) + b"!x", id="not UI"),
            pytest.param(address("APRS") + address("M0ABC", last=True) + bytes((0x03, 0xCF)) + b"!x", id="has layer 3"),
            pytest.param(ui_frame(b"  \r\n"), id="no info"),
        ],
    )
    def test_anything_that_is_not_an_aprs_ui_frame_is_dropped(self, frame):
        assert ax25_to_tnc2(frame) is None


class TestKissFrameReader:
    def test_returns_each_data_frame_without_its_command_byte(self):
        reader = KissFrameReader()
        assert reader.feed(kiss(b"one") + kiss(b"two")) == [b"one", b"two"]

    def test_joins_a_frame_split_across_reads(self):
        reader = KissFrameReader()
        data = kiss(ui_frame())
        assert reader.feed(data[:5]) == []
        assert reader.feed(data[5:]) == [ui_frame()]

    def test_unstuffs_escaped_bytes_inside_a_frame(self):
        payload = bytes((1, FEND, 2, FESC, 3))
        assert KissFrameReader().feed(kiss(payload)) == [payload]

    def test_takes_data_frames_on_any_tnc_port(self):
        assert KissFrameReader().feed(kiss(b"x", command=0x10)) == [b"x"]

    def test_drops_command_frames_and_empty_frames(self):
        # 0x06 is SetHardware: not data. FEND FEND is an empty frame.
        assert KissFrameReader().feed(kiss(b"x", command=0x06) + bytes((FEND, FEND))) == []

    def test_drops_an_oversized_frame_whole_then_carries_on(self):
        reader = KissFrameReader()
        junk = bytes((FEND, 0x00)) + b"z" * (MAX_FRAME_BYTES + 10) + bytes((FEND,))
        assert reader.feed(junk + kiss(b"ok")) == [b"ok"]


# ── settings → what the feed should do ───────────────────────────────────────


class TestConfigFromSettings:
    def test_connects_off_grid_with_an_address(self):
        config = config_from_settings(offgrid_settings())
        assert (config.status, config.host, config.port, config.wanted) == ("connecting", "192.168.1.20", 8001, True)

    def test_follows_the_app_wide_mode_when_land_has_no_override(self):
        settings = {"land.enabled": True, "app.connectivityMode": "offgrid", "land.aprsKissServer": ADDRESS}
        assert config_from_settings(settings).wanted

    @pytest.mark.parametrize(
        "settings",
        [
            pytest.param(offgrid_settings(**{"land.enabled": False}), id="land disabled"),
            pytest.param(offgrid_settings(**{"land.sourceOverride": "online"}), id="online"),
            pytest.param(offgrid_settings(**{"land.aprsKissServer": ""}), id="no address"),
            pytest.param(offgrid_settings(**{"land.aprsKissServer": None}), id="unset"),
        ],
    )
    def test_stays_disconnected_otherwise(self, settings):
        config = config_from_settings(settings)
        assert (config.status, config.wanted) == ("disabled", False)

    def test_reports_an_unusable_address(self):
        config = config_from_settings(offgrid_settings(**{"land.aprsKissServer": "tnc"}))
        assert config.status == "invalid-config"
        assert config.error is not None and "host:port" in config.error
        assert not config.wanted


# ── one connection ────────────────────────────────────────────────────────────


class FakeWriter:
    """The writing half of a fake connection. Any write fails the test: the feed must never transmit."""

    def __init__(self, sock: object = None) -> None:
        self.closed = False
        self._sock = sock

    def write(self, data: bytes) -> None:  # pragma: no cover - reaching it is the failure
        raise AssertionError(f"the KISS feed wrote to the TNC: {data!r}")

    def get_extra_info(self, name: str):
        return self._sock if name == "socket" else None

    def close(self) -> None:
        self.closed = True

    async def wait_closed(self) -> None:
        raise ConnectionResetError("already gone")  # must be swallowed


class FakeTnc:
    """An in-memory TNC: each connect returns a reader fed with one batch of bytes."""

    def __init__(self, *batches: bytes, eof: bool = True, sock: object = None) -> None:
        self.batches = list(batches)
        self.eof = eof
        self.sock = sock
        self.connects: list[tuple[str, int]] = []
        self.writers: list[FakeWriter] = []

    async def connect(self, host: str, port: int):
        self.connects.append((host, port))
        reader = asyncio.StreamReader()
        if self.batches:
            reader.feed_data(self.batches.pop(0))
        if self.eof:
            reader.feed_eof()
        writer = FakeWriter(self.sock)
        self.writers.append(writer)
        return reader, writer


WANTED = KissConfig(status="connecting", host="192.168.1.20", port=8001)


class TestSession:
    async def test_stores_each_aprs_packet_then_reports_the_tnc_closing(self):
        sock = MagicMock()
        tnc = FakeTnc(kiss(ui_frame()) + kiss(b"not ax25") + kiss(ui_frame(b"not aprs at all \x00")), sock=sock)
        stored = AsyncMock()
        feed = AprsKissFeed(connect=tnc.connect, store_event=stored)
        feed.reconnect_attempt = 3

        with pytest.raises(ConnectionError, match="closed the connection"):
            await feed._session(WANTED)

        assert tnc.connects == [("192.168.1.20", 8001)]
        assert feed.status == "live" and feed.connected_at is not None
        # Data arrived, so the back-off ladder starts again.
        assert feed.reconnect_attempt == 0
        sock.setsockopt.assert_called_once_with(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
        assert tnc.writers[0].closed
        event, _ = stored.await_args_list[0].args
        assert (event["from"], event["raw"]) == ("M0ABC-9", TNC2_LINE)
        # The non-AX.25 frame is dropped; the two APRS frames are stored and counted.
        assert stored.await_count == feed.packets == 2
        assert stored.await_args_list[-1].args[1] == feed.last_packet_at

    async def test_a_socket_that_refuses_keepalive_is_not_fatal(self):
        sock = MagicMock()
        sock.setsockopt.side_effect = OSError("unsupported")
        feed = AprsKissFeed(connect=FakeTnc(kiss(ui_frame()), sock=sock).connect, store_event=AsyncMock())
        with pytest.raises(ConnectionError):
            await feed._session(WANTED)
        assert feed.packets == 1

    async def test_a_store_failure_is_logged_and_listening_goes_on(self, caplog):
        stored = AsyncMock(side_effect=[RuntimeError("db locked"), None])
        feed = AprsKissFeed(connect=FakeTnc(kiss(ui_frame()) + kiss(ui_frame())).connect, store_event=stored)
        with caplog.at_level(logging.ERROR, logger=aprs_kiss.__name__), pytest.raises(ConnectionError):
            await feed._session(WANTED)
        assert stored.await_count == 2
        assert "could not store a KISS TNC packet" in caplog.text

    async def test_a_frame_the_parser_rejects_is_not_counted(self, monkeypatch):
        monkeypatch.setattr(aprs_kiss, "parse_aprs_packet", lambda line: None)
        stored = AsyncMock()
        feed = AprsKissFeed(store_event=stored)
        await feed._handle_frame(ui_frame())
        stored.assert_not_awaited()
        assert feed.packets == 0


@pytest.mark.parametrize(
    "failure,text",
    [
        (None, "connection closed"),
        (TimeoutError(), "the TNC did not answer"),
        (ConnectionRefusedError(61, "Connection refused"), "Connection refused"),
        (OSError("no strerror"), "no strerror"),
        (ConnectionError("the TNC closed the connection"), "the TNC closed the connection"),
        (RuntimeError(), "RuntimeError"),
    ],
)
def test_a_failure_is_described_in_operator_words(failure, text):
    assert aprs_kiss._describe(failure) == text


class TestBackOff:
    async def test_waits_longer_each_time_then_holds_at_the_longest(self, monkeypatch):
        waits: list[float] = []

        async def wait(seconds: float) -> None:
            waits.append(seconds)

        feed = AprsKissFeed(store_event=AsyncMock())
        monkeypatch.setattr(feed, "_wait", wait)
        for _ in range(6):
            await feed._back_off(ConnectionRefusedError(61, "Connection refused"))
        assert waits == [5.0, 15.0, 30.0, 60.0, 60.0, 60.0]
        assert (feed.status, feed.error, feed.reconnect_attempt) == ("reconnecting", "Connection refused", 6)
        assert feed.next_attempt_at is None and feed.connected_at is None

    async def test_says_when_the_next_attempt_is_while_waiting(self, monkeypatch):
        seen: list[int | None] = []
        feed = AprsKissFeed(store_event=AsyncMock())

        async def wait(seconds: float) -> None:
            seen.append(feed.next_attempt_at)

        monkeypatch.setattr(feed, "_wait", wait)
        monkeypatch.setattr(aprs_kiss, "now_ms", lambda: 1_000)
        await feed._back_off(None)
        assert seen == [1_000 + 5_000]


# ── the supervisor ────────────────────────────────────────────────────────────


class TestSupervisor:
    @pytest.fixture(autouse=True)
    def fast(self, monkeypatch):
        monkeypatch.setattr(aprs_kiss, "CHECK_INTERVAL_S", 0.01)
        monkeypatch.setattr(aprs_kiss, "BACKOFF_S", (0.01,))

    async def _run_until(self, feed: AprsKissFeed, condition, timeout: float = 2.0) -> None:
        await feed.start()
        try:
            async with asyncio.timeout(timeout):
                while not condition():
                    await asyncio.sleep(0.005)
        finally:
            await feed.stop()

    async def test_reports_why_it_is_idle_and_keeps_checking(self, monkeypatch):
        feed = AprsKissFeed(store_event=AsyncMock())
        feed.reconnect_attempt = 4
        reads = AsyncMock(return_value=KissConfig(status="invalid-config", error="why"))
        monkeypatch.setattr(feed, "read_config", reads)
        await self._run_until(feed, lambda: reads.await_count >= 2)
        assert (feed.status, feed.error, feed.reconnect_attempt) == ("invalid-config", "why", 0)
        assert feed.snapshot()["server"] is None

    async def test_keeps_trying_when_the_settings_cannot_be_read(self, monkeypatch, caplog):
        feed = AprsKissFeed(store_event=AsyncMock())
        reads = AsyncMock(side_effect=[RuntimeError("core down"), KissConfig(status="disabled")])
        monkeypatch.setattr(feed, "read_config", reads)
        with caplog.at_level(logging.WARNING, logger=aprs_kiss.__name__):
            await self._run_until(feed, lambda: reads.await_count >= 2)
        assert "could not read the KISS TNC settings" in caplog.text

    async def test_reconnects_after_the_tnc_drops_it(self, monkeypatch):
        tnc = FakeTnc(kiss(ui_frame()), kiss(ui_frame()))
        stored = AsyncMock()
        feed = AprsKissFeed(connect=tnc.connect, store_event=stored)
        monkeypatch.setattr(feed, "read_config", AsyncMock(return_value=WANTED))
        await self._run_until(feed, lambda: len(tnc.connects) >= 2 and stored.await_count >= 2)
        # The dropped connection was closed before the next one was opened.
        assert tnc.writers[0].closed

    async def test_a_changed_address_replaces_the_live_connection(self, monkeypatch):
        tnc = FakeTnc(eof=False)
        feed = AprsKissFeed(connect=tnc.connect, store_event=AsyncMock())
        moved = KissConfig(status="connecting", host="10.0.0.9", port=8001)
        configs: list[object] = [WANTED, WANTED, RuntimeError("blip"), moved]

        async def read_config() -> KissConfig:
            latest = configs.pop(0) if len(configs) > 1 else configs[0]
            if isinstance(latest, Exception):
                raise latest
            return latest  # type: ignore[return-value]

        monkeypatch.setattr(feed, "read_config", read_config)
        await self._run_until(feed, lambda: ("10.0.0.9", 8001) in tnc.connects)
        assert tnc.connects[0] == ("192.168.1.20", 8001)
        assert tnc.writers[0].closed

    async def test_an_unreachable_tnc_reads_as_reconnecting_with_the_reason(self, monkeypatch):
        refused = AsyncMock(side_effect=ConnectionRefusedError(61, "Connection refused"))
        feed = AprsKissFeed(connect=refused, store_event=AsyncMock())
        monkeypatch.setattr(feed, "read_config", AsyncMock(return_value=WANTED))
        await self._run_until(feed, lambda: feed.status == "reconnecting")
        assert feed.error == "Connection refused"
        assert feed.snapshot()["server"] == ADDRESS

    async def test_start_is_idempotent_and_stop_without_start_is_safe(self):
        feed = AprsKissFeed(store_event=AsyncMock())
        await feed.stop()
        feed.read_config = AsyncMock(return_value=KissConfig(status="disabled"))  # type: ignore[method-assign]
        await feed.start()
        first = feed._task
        await feed.start()
        assert feed._task is first
        await feed.stop()
        assert feed._task is None
        assert first is not None and first.cancelled()

    async def test_wake_cancels_the_supervisor_for_shutdown(self):
        feed = AprsKissFeed(store_event=AsyncMock())
        feed.wake()  # nothing running: no-op
        feed.read_config = AsyncMock(return_value=KissConfig(status="disabled"))  # type: ignore[method-assign]
        await feed.start()
        task = feed._task
        feed.wake()
        with contextlib.suppress(asyncio.CancelledError):
            await task
        assert task is not None and task.cancelled()

    async def test_a_poke_ends_the_wait_early(self):
        feed = AprsKissFeed(store_event=AsyncMock())
        waiting = asyncio.create_task(feed._wait(60))
        await asyncio.sleep(0)
        feed.poke()
        await asyncio.wait_for(waiting, timeout=1)
        assert not feed._poke.is_set()


class _FakeSession:
    async def __aenter__(self):
        return "db"

    async def __aexit__(self, *exc_info):
        return False


async def test_read_config_reads_lands_settings_through_core(monkeypatch):
    monkeypatch.setattr(aprs_kiss, "AsyncSessionLocal", _FakeSession)
    settings_map = AsyncMock(return_value=offgrid_settings())
    monkeypatch.setattr(aprs_kiss, "domain_settings_map", settings_map)
    config = await AprsKissFeed(store_event=AsyncMock()).read_config()
    settings_map.assert_awaited_once_with("land", "db")
    assert config == WANTED


def test_the_snapshot_reports_the_connection():
    feed = AprsKissFeed(store_event=AsyncMock())
    assert feed.snapshot() == {
        "status": "disabled",
        "error": None,
        "server": None,
        "connectedAt": None,
        "lastPacketAt": None,
        "packets": 0,
        "reconnectAttempt": 0,
        "nextAttemptAt": None,
    }
    feed._config = WANTED
    feed.status = "live"
    assert feed.snapshot()["server"] == ADDRESS


class TestSettingsTriggers:
    async def test_a_change_to_a_setting_the_feed_reads_pokes_it(self, monkeypatch):
        poke = MagicMock()
        monkeypatch.setattr(aprs_kiss.feed, "poke", poke)
        await aprs_kiss._on_settings_changed("land")({"keys": ["aprsKissServer"]})
        await aprs_kiss._on_settings_changed("app")({"keys": ["connectivityMode"]})
        assert poke.call_count == 2

    async def test_other_changes_leave_it_alone(self, monkeypatch):
        poke = MagicMock()
        monkeypatch.setattr(aprs_kiss.feed, "poke", poke)
        await aprs_kiss._on_settings_changed("land")({"keys": ["aprsRetentionMinutes"]})
        await aprs_kiss._on_settings_changed("app")({"keys": ["location"]})
        await aprs_kiss._on_settings_changed("land")({})
        poke.assert_not_called()
