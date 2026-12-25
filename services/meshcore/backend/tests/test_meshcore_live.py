"""The live stream and the standalone app's prompt stop (``live.broadcaster``, ``shutdown_wake``).

What matters: every open map gets every event; one that stops reading, leaves or
never starts can't hold memory or a place; and open streams don't hold up a shutdown.
"""

from __future__ import annotations

import asyncio
import signal
import threading

import pytest

from sentinel_meshcore.live import broadcaster as broadcaster_module
from sentinel_meshcore.live.broadcaster import LiveBroadcaster, TooManyStreamsError
from sentinel_meshcore.shutdown_wake import waking_on_shutdown
from sentinel_meshcore.standalone import create_standalone_app

RETRY_FRAME = "retry: 3000\n\n"


async def opened(broadcaster: LiveBroadcaster):
    """A stream that has begun, as a browser's has once it gets its first bytes."""
    stream = broadcaster.open()
    assert await anext(stream) == RETRY_FRAME
    return stream


async def rest_of(stream) -> list[str]:
    async with asyncio.timeout(2):
        return [frame async for frame in stream]


class TestBroadcaster:
    async def test_every_open_map_gets_the_event(self):
        broadcaster = LiveBroadcaster()
        streams = [await opened(broadcaster), await opened(broadcaster)]
        broadcaster.send("node", '{"name":"Hill"}')
        for stream in streams:
            assert await anext(stream) == 'event: node\ndata: {"name":"Hill"}\n\n'

    async def test_a_map_that_leaves_is_forgotten(self):
        broadcaster = LiveBroadcaster()
        assert not broadcaster.has_listeners
        stream = await opened(broadcaster)
        assert broadcaster.has_listeners
        await stream.aclose()
        assert not broadcaster.has_listeners

    async def test_a_quiet_stream_is_kept_alive_and_still_delivers(self, monkeypatch):
        monkeypatch.setattr(broadcaster_module, "KEEPALIVE_S", 0.01)
        broadcaster = LiveBroadcaster()
        stream = await opened(broadcaster)
        assert await anext(stream) == ": keep-alive\n\n"
        broadcaster.send("packet", "{}")
        assert await anext(stream) == "event: packet\ndata: {}\n\n"

    async def test_refuses_more_than_the_limit_until_one_leaves(self, monkeypatch):
        monkeypatch.setattr(broadcaster_module, "MAX_STREAMS", 1)
        broadcaster = LiveBroadcaster()
        first = await opened(broadcaster)
        with pytest.raises(TooManyStreamsError):
            broadcaster.open()
        await first.aclose()
        await opened(broadcaster)

    async def test_a_stream_never_begun_takes_no_place(self, monkeypatch):
        monkeypatch.setattr(broadcaster_module, "MAX_STREAMS", 1)
        broadcaster = LiveBroadcaster()
        await broadcaster.open().aclose()
        assert not broadcaster.has_listeners
        await opened(broadcaster)

    async def test_a_stalled_map_is_ended_and_others_carry_on(self, monkeypatch, caplog):
        monkeypatch.setattr(broadcaster_module, "QUEUE_LIMIT", 2)
        broadcaster = LiveBroadcaster()
        stalled, reading = await opened(broadcaster), await opened(broadcaster)
        for number in range(3):
            broadcaster.send("packet", str(number))
            assert await anext(reading) == f"event: packet\ndata: {number}\n\n"
        assert await rest_of(stalled) == []
        assert "stopped reading" in caplog.text
        assert broadcaster.has_listeners

    async def test_ending_all_ends_waiting_and_later_streams_until_reopened(self):
        broadcaster = LiveBroadcaster()
        stream = await opened(broadcaster)
        waiting = asyncio.create_task(rest_of(stream))
        await asyncio.sleep(0)
        broadcaster.end_all()
        assert await waiting == []
        assert await rest_of(broadcaster.open()) == [RETRY_FRAME]
        broadcaster.reopen()
        await opened(broadcaster)
        assert broadcaster.has_listeners


class TestWakingOnShutdown:
    @pytest.fixture(autouse=True)
    def _restore_handlers(self):
        previous = {number: signal.getsignal(number) for number in (signal.SIGINT, signal.SIGTERM)}
        yield
        for number, handler in previous.items():
            signal.signal(number, handler)

    @pytest.mark.parametrize("stop_signal", [signal.SIGINT, signal.SIGTERM])
    def test_wakes_before_the_servers_own_handler(self, stop_signal):
        events: list = []

        def server_handler(number, _frame):
            events.append(number)

        signal.signal(stop_signal, server_handler)
        with waking_on_shutdown(lambda: events.append("wake")):
            signal.raise_signal(stop_signal)
        assert events == ["wake", stop_signal]
        assert signal.getsignal(stop_signal) is server_handler

    def test_copes_with_a_signal_that_was_ignored(self):
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        events: list[str] = []
        with waking_on_shutdown(lambda: events.append("wake")):
            signal.raise_signal(signal.SIGTERM)
        assert events == ["wake"]

    def test_leaves_signals_alone_off_the_main_thread(self):
        before = signal.getsignal(signal.SIGTERM)
        during: list = []

        def run() -> None:
            with waking_on_shutdown(lambda: None):
                during.append(signal.getsignal(signal.SIGTERM))

        thread = threading.Thread(target=run)
        thread.start()
        thread.join()
        assert during == [before]


async def test_standalone_app_ends_its_open_streams_when_told_to_stop(tmp_path):
    """The server waits for open streams before it runs the app's shutdown, so the signal itself must end them."""
    before = signal.signal(signal.SIGTERM, signal.SIG_IGN)
    try:
        app = create_standalone_app(database_file=tmp_path / "mesh.db")
        async with app.router.lifespan_context(app):
            stream = await opened(app.state.meshcore.live)
            signal.raise_signal(signal.SIGTERM)
            assert await rest_of(stream) == []
    finally:
        signal.signal(signal.SIGTERM, before)
