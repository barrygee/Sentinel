"""
services/sections/sea/backend/tests/test_ais_stream.py

The Open Waters /v1 reader and its watchdog, driven with an injected clock and
a fake socket so every state — disabled, no source, unsupported source, no
coverage area, live, over-limit, auth-failed, the transport back-off ladder,
DOWN, silence → stale → recycle, subscription change — is exercised without
touching the network.
"""

import asyncio
import json
from types import SimpleNamespace

import pytest
from backend.config import settings
from backend.db_helpers import upsert_setting
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker
from websockets.exceptions import ConnectionClosedError, InvalidStatus
from websockets.frames import Close

from sentinel_sea.services import ais_stream
from sentinel_sea.services.ais_store import AisVesselStore
from sentinel_sea.services.ais_stream import (
    AisStreamReader,
    box_round,
    classify_error_text,
    default_box_side_deg,
    key_fingerprint,
    location_of,
    openwaters_bboxes,
    openwaters_event_to_envelope,
    sanitise_upstream_text,
    validate_bounding_boxes,
)

KEY = "ak1.eyJraWQiOiJrMSJ9.X2lnbmF0dXJl"
T0 = 1_000_000_000_000
LONDON = [51.5, -0.1]


def welcome(role="anonymous", **limits):
    """A welcome frame; the anonymous tier's limits unless overridden."""
    return json.dumps(
        {"type": "welcome", "role": role, "sub": "anon", "limits": limits or {"conns": 2, "area": 100, "mmsis": 10}}
    )


def event(mmsi=232012345, msg_type="PositionReport", source="aishub"):
    return json.dumps(
        {
            "type": "event",
            "id": "1",
            "time": "2026-12-14T08:00:00.123456789Z",
            "source": source,
            "msg_type": msg_type,
            "mmsi": mmsi,
            "lat": 51.0,
            "lon": 1.0,
            "message": {"UserID": mmsi, "Sog": 1, "Cog": 2},
            "synthesized": False,
        }
    )


def error_frame(text):
    return json.dumps({"type": "error", "error": text})


def closed(code, reason=""):
    return ConnectionClosedError(Close(code, reason), None)


class FakeSocket:
    """A socket that replays frames (the first one through ``recv``, the rest by
    iteration), then hangs open like a quiet feed until released — or closes /
    raises when told to."""

    def __init__(self, frames, *, fail_after=None, close_after=False, recv_error=None, on_recv=None):
        self.frames = list(frames)
        self.sent = []
        self.closed = False
        self.fail_after = fail_after
        self.close_after = close_after
        self.recv_error = recv_error
        self.on_recv = on_recv
        self.released = asyncio.Event()

    async def send(self, message):
        self.sent.append(json.loads(message))

    async def recv(self):
        if self.on_recv is not None:
            self.on_recv()
        if self.recv_error is not None:
            raise self.recv_error
        if self.frames:
            return self.frames.pop(0)
        await self.released.wait()
        raise closed(1000)

    def __aiter__(self):
        return self

    async def __anext__(self):
        if self.frames:
            await asyncio.sleep(0)
            return self.frames.pop(0)
        if self.fail_after is not None:
            raise self.fail_after
        if not self.close_after:
            await self.released.wait()
            if self.frames:  # frames queued just before the release still arrive
                return self.frames.pop(0)
        raise StopAsyncIteration

    async def close(self):
        self.closed = True
        self.released.set()


class Clock:
    def __init__(self, start=T0):
        self.now = start

    def __call__(self):
        return self.now

    def advance(self, milliseconds):
        self.now += milliseconds


def make_reader(config, connect):
    clock = Clock()
    reader = AisStreamReader(AisVesselStore(), connect=connect, clock=clock)
    reader._read_config = _config_returning(config)
    return reader, clock


def live_config(**overrides):
    config = {
        "enabled": True,
        "url": "wss://x",
        "mode": "openwaters",
        "api_key": KEY,
        "bounding_boxes": None,
        "location": LONDON,
        "source_mode": "online",
    }
    config.update(overrides)
    return config


def _config_returning(config):
    async def read_config():
        return config

    return read_config


def _serving(*sockets):
    """A connect that hands out the given sockets in turn, recording its calls."""
    queue = list(sockets)

    async def connect(url, api_key):
        connect.calls.append((url, api_key))
        return queue.pop(0) if len(queue) > 1 else queue[0]

    connect.calls = []
    return connect


def _raising(error):
    async def connect(url, api_key):
        raise error

    return connect


def _never_connect():
    async def connect(url, api_key):
        connect.calls += 1
        raise AssertionError("should not connect")

    connect.calls = 0
    return connect


async def settle():
    for _round in range(8):
        await asyncio.sleep(0)


# ── pure helpers ──────────────────────────────────────────────────────────────


def test_validate_bounding_boxes():
    assert validate_bounding_boxes([[[-90, -180], [90, 180]]]) == [[[-90.0, -180.0], [90.0, 180.0]]]
    assert validate_bounding_boxes([[["1", "2"], ["3", "4"]]]) == [[[1.0, 2.0], [3.0, 4.0]]]
    # West past east is a box across the antimeridian, not an error.
    assert validate_bounding_boxes([[[50, 170], [60, -170]]]) == [[[50.0, 170.0], [60.0, -170.0]]]
    for bad in (
        None,
        "x",
        [],
        [[[0, 0]]],  # one corner
        [[[0, 0], [1, 1, 1]]],
        [[["a", 0], [1, 1]]],
        [[[float("nan"), 0], [1, 1]]],
        [[[0, float("inf")], [1, 1]]],
        [[[91, 0], [92, 1]]],
        [[[0, 181], [1, 182]]],
        [[[5, 0], [1, 1]]],  # south > north
        [[[0, 0], [1, 1]]] * (settings.sea_ais_max_bounding_boxes + 1),
        [["corner", "corner"]],
    ):
        assert validate_bounding_boxes(bad) is None, bad


def test_openwaters_bboxes_reorders_corners_and_splits_the_antimeridian():
    assert openwaters_bboxes([[[50.0, -2.0], [52.0, 2.0]]]) == [[50.0, -2.0, 52.0, 2.0]]
    assert openwaters_bboxes([[[50.0, 170.0], [60.0, -170.0]]]) == [
        [50.0, 170.0, 60.0, 180.0],
        [50.0, -180.0, 60.0, -170.0],
    ]


@pytest.mark.parametrize(
    "raw, expected",
    [
        ({"latitude": 51.5, "longitude": -0.1}, (51.5, -0.1)),
        ({"latitude": "51.5", "longitude": "-0.1"}, (51.5, -0.1)),
        ({"latitude": "", "longitude": ""}, None),  # the seeded default
        ({"latitude": None, "longitude": 1}, None),
        ({"latitude": "nan", "longitude": 1}, None),
        ({"latitude": 91, "longitude": 0}, None),
        ({"latitude": 0, "longitude": 181}, None),
        (None, None),
        ("51.5,-0.1", None),
    ],
)
def test_location_of(raw, expected):
    assert location_of(raw) == expected


@pytest.mark.parametrize(
    "area, side",
    [(100, 10.0), (400, 20.0), (2_500, 20.0), (None, 20.0), (0, 20.0), (-5, 20.0)],
)
def test_default_box_side_follows_the_area_cap(area, side):
    assert default_box_side_deg(area) == pytest.approx(side)


def test_box_round_is_centred_and_its_side_long():
    assert box_round(51.5, -0.1, 10) == [[46.5, -5.1, 56.5, 4.9]]


def test_box_round_clips_latitude_at_the_poles():
    assert box_round(88.0, 0.0, 10) == [[83.0, -5.0, 90.0, 5.0]]
    assert box_round(-88.0, 0.0, 10) == [[-90.0, -5.0, -83.0, 5.0]]


def test_box_round_splits_across_the_antimeridian_keeping_the_full_width():
    west_side = box_round(0.0, -178.0, 10)
    assert west_side == [[-5.0, 177.0, 5.0, 180.0], [-5.0, -180.0, 5.0, -173.0]]
    east_side = box_round(0.0, 178.0, 10)
    assert east_side == [[-5.0, 173.0, 5.0, 180.0], [-5.0, -180.0, 5.0, -177.0]]
    for boxes in (west_side, east_side):
        assert sum(east - west for _south, west, _north, east in boxes) == pytest.approx(10.0)


class TestEventToEnvelope:
    def test_maps_an_event_onto_the_aisstream_shaped_envelope(self):
        envelope = openwaters_event_to_envelope(json.loads(event()))
        assert envelope == {
            "MessageType": "PositionReport",
            "Message": {"PositionReport": {"UserID": 232012345, "Sog": 1, "Cog": 2}},
            "MetaData": {
                "MMSI": 232012345,
                "latitude": 51.0,
                "longitude": 1.0,
                "time_utc": "2026-12-14T08:00:00.123456789Z",
                "source": "aishub",
            },
        }

    def test_positionless_untimed_unsourced_event_keeps_only_the_mmsi(self):
        envelope = openwaters_event_to_envelope(
            {"msg_type": "ShipStaticData", "mmsi": "232012345", "lat": None, "lon": 1.0, "time": 5, "source": ""}
            | {"message": {"Name": "X"}}
        )
        assert envelope["MetaData"] == {"MMSI": 232012345}

    def test_mmsi_falls_back_to_the_message_user_id(self):
        envelope = openwaters_event_to_envelope({"msg_type": "PositionReport", "message": {"UserID": 232000001}})
        assert envelope["MetaData"]["MMSI"] == 232000001

    @pytest.mark.parametrize(
        "broken",
        [
            {"msg_type": "", "mmsi": 1, "message": {}},
            {"msg_type": 5, "mmsi": 1, "message": {}},
            {"msg_type": "PositionReport", "mmsi": 1, "message": "nope"},
            {"msg_type": "PositionReport", "mmsi": True, "message": {}},
            {"msg_type": "PositionReport", "mmsi": "abc", "message": {}},
            {"msg_type": "PositionReport", "mmsi": 1.5, "message": {}},
            {"msg_type": "PositionReport", "message": {}},
        ],
    )
    def test_unusable_events_are_dropped(self, broken):
        assert openwaters_event_to_envelope(broken) is None


def test_sanitise_upstream_text_strips_control_characters_and_truncates():
    assert sanitise_upstream_text("bad\x00 token\r\n\x1b[31mred") == "bad token [31mred"
    assert sanitise_upstream_text(1008) == "1008"
    long_text = sanitise_upstream_text("x" * 500)
    assert len(long_text) == ais_stream.MAX_UPSTREAM_ERROR_LENGTH and long_text.endswith("…")
    assert sanitise_upstream_text("y" * 200) == "y" * 200


@pytest.mark.parametrize(
    "text, kind",
    [
        ("client too slow", "slow"),
        ("too many concurrent connections", "rate"),
        ("rate limit exceeded", "rate"),
        ("bbox not allowed for this key", "over-limit"),
        ("area exceeds the cap for this token", "over-limit"),
        ("Too Many MMSI Filters", "rate"),
        ("mmsi list too long", "over-limit"),
        ("invalid token", "auth"),
        ("token revoked", "auth"),
        ("kaboom", "unknown"),
    ],
)
def test_classify_error_text(text, kind):
    assert classify_error_text(text) == kind


def test_key_fingerprint():
    assert key_fingerprint("") is None
    assert key_fingerprint(KEY) == key_fingerprint(KEY) and len(key_fingerprint(KEY)) == 12
    assert key_fingerprint(KEY) != key_fingerprint("other-key-000000")


def test_user_agent_names_the_app_version_and_project(monkeypatch):
    monkeypatch.setattr(ais_stream.package_metadata, "version", lambda name: "9.8.7")
    assert ais_stream.user_agent() == "Sentinel/9.8.7 (+https://github.com/barrygee/Sentinel)"

    def missing(name):
        raise ais_stream.package_metadata.PackageNotFoundError(name)

    monkeypatch.setattr(ais_stream.package_metadata, "version", missing)
    assert ais_stream.user_agent() == "Sentinel/0.0.0 (+https://github.com/barrygee/Sentinel)"


def test_is_key_destination_trusts_only_the_open_waters_host():
    assert ais_stream.is_key_destination("wss://ais.openwaters.io/v1/stream") is True
    assert ais_stream.is_key_destination("wss://ais.openwaters.io:443/v0/stream") is True
    assert ais_stream.is_key_destination("wss://stream.aisstream.io/v0/stream") is False
    assert ais_stream.is_key_destination("wss://ais.openwaters.io:99999/") is False


# ── ensure(): gate states ─────────────────────────────────────────────────────


class TestGateStates:
    async def test_disabled_domain_never_connects(self):
        connect = _never_connect()
        reader, _clock = make_reader(live_config(enabled=False), connect)
        assert await reader.ensure() == "disabled"
        assert reader.error is None and connect.calls == 0

    async def test_no_source_and_unsupported_source(self):
        connect = _never_connect()
        reader, _clock = make_reader(live_config(mode="no-source", url=None), connect)
        assert await reader.ensure() == "no-source"
        reader, _clock = make_reader(live_config(mode="unsupported-source", url="tcp://x:1"), connect)
        assert await reader.ensure() == "unsupported-source"
        assert "tcp://x:1" in reader.error
        assert connect.calls == 0

    async def test_untrusted_destination_never_connects(self):
        connect = _never_connect()
        reader, _clock = make_reader(live_config(mode="untrusted-destination", url="ws://attacker:9000/"), connect)
        assert await reader.ensure() == "unsupported-source"
        assert "ws://attacker:9000/" in reader.error and "AIS_WS_URL" in reader.error
        assert connect.calls == 0

    async def test_no_location_and_no_box_is_no_coverage_area(self):
        connect = _never_connect()
        reader, _clock = make_reader(live_config(location=None, bounding_boxes=None), connect)
        assert await reader.ensure() == "no-coverage-area"
        assert "location" in reader.error and connect.calls == 0

    async def test_a_box_without_a_location_still_connects(self):
        socket = FakeSocket([welcome()])
        reader, _clock = make_reader(
            live_config(location=None, bounding_boxes=[[[50.0, 0.0], [52.0, 2.0]]]), _serving(socket)
        )
        assert await reader.ensure() == "connecting"
        await settle()
        assert socket.sent == [{"type": "subscribe", "bbox": [[50.0, 0.0, 52.0, 2.0]], "snapshot": True}]
        await reader.stop()

    async def test_every_tick_reports_the_source_mode_to_the_store(self):
        reader, _clock = make_reader(live_config(enabled=False), _never_connect())
        seen = []

        async def record(mode):
            seen.append(mode)
            return False

        reader.store.switch_source = record
        await reader.ensure()
        reader._read_config = _config_returning(live_config(enabled=False, source_mode="offgrid"))
        await reader.ensure()
        assert seen == ["online", "offgrid"]

    async def test_snapshot_before_anything_is_known(self):
        reader, _clock = make_reader(live_config(api_key=""), _never_connect())
        snapshot = reader.snapshot()
        assert snapshot["source"] == "Open Waters" and snapshot["status"] == "disabled"
        assert snapshot["anonymous"] is True and snapshot["role"] is None and snapshot["limits"] is None
        assert snapshot["vesselCount"] == 0 and snapshot["silentForMs"] is None
        assert KEY not in json.dumps(snapshot)


# ── connecting and live ───────────────────────────────────────────────────────


class TestLive:
    async def test_connects_subscribes_round_the_location_and_goes_live(self):
        socket = FakeSocket(
            [
                welcome("personal", area=400, mmsis=50),
                event(),
                event(mmsi=232000002, msg_type="BaseStationReport"),  # not wanted
                json.dumps({"type": "event", "msg_type": "PositionReport", "mmsi": "x", "message": {}}),
                json.dumps({"type": "pong"}),
                "not json",
                "[]",
            ]
        )
        connect = _serving(socket)
        reader, clock = make_reader(live_config(), connect)
        assert await reader.ensure() == "connecting"
        await settle()
        assert connect.calls == [("wss://x", KEY)]
        # A personal token's 400 sq° cap gives a 20° square round London.
        assert socket.sent == [{"type": "subscribe", "bbox": box_round(51.5, -0.1, 20), "snapshot": True}]
        assert reader.status == "live" and len(reader.store) == 1
        assert reader.store.get("232012345")["source"] == "aishub"
        assert reader.last_message_at == clock.now
        snapshot = reader.snapshot()
        assert snapshot["status"] == "live" and snapshot["anonymous"] is False
        assert snapshot["role"] == "personal" and snapshot["limits"] == {"area": 400.0, "mmsis": 50.0}
        # The upstream then closes cleanly — that is still a transport failure.
        socket.released.set()
        await settle()
        assert reader.error == "Open Waters closed the connection"
        assert reader.reconnect_attempt == 1
        assert reader.next_attempt_at == clock.now + settings.sea_ais_backoff_ms[0]

    async def test_anonymous_connects_without_a_token(self):
        socket = FakeSocket([welcome(), event()])
        connect = _serving(socket)
        reader, _clock = make_reader(live_config(api_key=""), connect)
        await reader.ensure()
        await settle()
        assert connect.calls == [("wss://x", "")]
        assert socket.sent[0]["bbox"] == box_round(51.5, -0.1, 10)
        assert reader.status == "live" and reader.snapshot()["anonymous"] is True
        await reader.stop()

    async def test_without_a_welcome_it_subscribes_with_the_anonymous_box(self, monkeypatch):
        monkeypatch.setattr(settings, "sea_ais_welcome_timeout_ms", 1)
        socket = FakeSocket([])
        reader, _clock = make_reader(live_config(), _serving(socket))
        await reader.ensure()
        for _round in range(5):
            await asyncio.sleep(0.01)
        assert socket.sent == [{"type": "subscribe", "bbox": box_round(51.5, -0.1, 10), "snapshot": True}]
        assert reader.snapshot()["limits"] is None
        await reader.stop()

    async def test_a_welcome_without_an_area_cap_gets_the_widest_local_box(self):
        socket = FakeSocket([json.dumps({"type": "welcome", "role": 7, "limits": "none"})])
        reader, _clock = make_reader(live_config(), _serving(socket))
        await reader.ensure()
        await settle()
        side = settings.sea_ais_default_box_max_deg
        assert socket.sent[0]["bbox"] == box_round(51.5, -0.1, side)
        assert reader.role is None and reader.snapshot()["limits"] == {"area": None, "mmsis": None}
        await reader.stop()

    async def test_unusable_limit_values_read_as_no_cap(self):
        reader, _clock = make_reader(live_config(), _never_connect())
        reader.welcomed = True
        reader.limits = {"area": True, "mmsis": float("inf")}
        assert reader.snapshot()["limits"] == {"area": None, "mmsis": None}

    async def test_a_set_box_is_sent_as_is_and_split_at_the_antimeridian(self):
        socket = FakeSocket([welcome()])
        boxes = [[[50.0, 170.0], [60.0, -170.0]]]
        reader, _clock = make_reader(live_config(bounding_boxes=boxes), _serving(socket))
        await reader.ensure()
        await settle()
        assert socket.sent[0]["bbox"] == [[50.0, 170.0, 60.0, 180.0], [50.0, -180.0, 60.0, -170.0]]
        await reader.stop()

    async def test_a_known_tier_sizes_the_next_box_and_a_new_token_forgets_it(self):
        first = FakeSocket([welcome("personal", area=400)], close_after=True)
        second = FakeSocket([welcome()])
        config = live_config()
        reader, clock = make_reader(config, _serving(first, second))
        await reader.ensure()
        await settle()
        assert reader.role == "personal" and reader.welcomed
        config["api_key"] = ""  # the token is removed: another tier
        clock.advance(settings.sea_ais_backoff_ms[0])
        await reader.ensure()
        assert reader.role is None and reader.limits == {} and not reader.welcomed
        await settle()
        assert second.sent[0]["bbox"] == box_round(51.5, -0.1, 10)
        await reader.stop()

    async def test_a_plain_error_frame_is_recorded_not_fatal(self):
        socket = FakeSocket([welcome(), error_frame("something odd\x07"), json.dumps({"type": "error"})])
        reader, _clock = make_reader(live_config(), _serving(socket))
        await reader.ensure()
        await settle()
        assert reader.status == "connecting" and reader.error == "Open Waters reported an error"
        socket.frames.append(event())
        socket.released.set()
        await settle()
        await reader.stop()

    async def test_an_error_frame_then_data_goes_live(self):
        socket = FakeSocket([welcome(), error_frame("something odd"), event()])
        reader, _clock = make_reader(live_config(), _serving(socket))
        await reader.ensure()
        await settle()
        assert reader.status == "live" and reader.error is None
        await reader.stop()

    async def test_stop_persists_and_wake_cancels(self, test_engine, db_setup, monkeypatch):
        from sentinel_sea.services import ais_store as store_module

        factory = sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)
        monkeypatch.setattr(store_module, "AsyncSessionLocal", factory)
        socket = FakeSocket([welcome()])
        reader, _clock = make_reader(live_config(), _serving(socket))
        await reader.start()
        assert reader._tick_task is not None
        await reader.ensure()
        await settle()
        reader.wake()
        await settle()
        await reader.stop()
        assert reader._tick_task is None and reader._socket_task is None
        assert socket.closed
        await reader.stop()  # idempotent

    async def test_start_survives_a_failing_snapshot_load(self, monkeypatch):
        reader, _clock = make_reader(live_config(), _serving(FakeSocket([])))

        async def boom(_now):
            raise RuntimeError("db gone")

        monkeypatch.setattr(reader.store, "load_snapshot", boom)
        await reader.start()
        assert reader._tick_task is not None
        await reader.stop()

    async def test_stop_survives_a_failing_persist(self, monkeypatch):
        reader, _clock = make_reader(live_config(), _serving(FakeSocket([])))

        async def boom(force=False):
            raise RuntimeError("db gone")

        monkeypatch.setattr(reader.store, "persist_snapshot", boom)
        await reader.stop()


# ── over the tier's caps ──────────────────────────────────────────────────────


class TestOverLimit:
    async def _refused_reader(self, config=None):
        socket = FakeSocket([welcome(), error_frame("bbox not allowed for this key")])
        connect = _serving(socket)
        reader, clock = make_reader(config or live_config(bounding_boxes=[[[-90, -180], [90, 180]]]), connect)
        await reader.ensure()
        await settle()
        return reader, clock, socket, connect

    async def test_a_refused_area_holds_the_socket_without_reconnecting(self):
        reader, clock, socket, connect = await self._refused_reader()
        assert reader.status == "over-limit" and reader.error == "bbox not allowed for this key"
        # Long past the recycle threshold, the silent socket is still held.
        clock.advance(int(settings.sea_ais_silence_report_ms * settings.sea_ais_recycle_ratio) * 4)
        assert await reader.ensure() == "over-limit"
        assert not socket.closed and len(connect.calls) == 1 and reader.reconnect_attempt == 0
        await reader.stop()

    async def test_changing_the_subscription_clears_it(self):
        config = live_config(bounding_boxes=[[[-90, -180], [90, 180]]])
        reader, _clock, socket, connect = await self._refused_reader(config)
        config["bounding_boxes"] = [[[50.0, 0.0], [52.0, 2.0]]]
        assert await reader.ensure() == "connecting"
        assert socket.closed and reader.over_limit_fingerprint is None
        await reader.stop()

    async def test_if_the_server_drops_it_the_reader_waits_for_the_slow_probe(self):
        config = live_config(bounding_boxes=[[[-90, -180], [90, 180]]])
        reader, clock, socket, connect = await self._refused_reader(config)
        socket.released.set()  # the server closes the held socket
        await settle()
        assert reader.status == "over-limit"
        assert reader.next_attempt_at == clock.now + settings.sea_ais_auth_probe_ms
        clock.advance(1_000)
        assert await reader.ensure() == "over-limit" and len(connect.calls) == 1
        clock.advance(settings.sea_ais_auth_probe_ms)
        assert await reader.ensure() == "connecting"
        await settle()
        assert len(connect.calls) == 2
        await reader.stop()

    async def test_data_arriving_clears_the_refusal(self):
        reader, _clock, socket, _connect = await self._refused_reader()
        socket.frames.append(event())
        socket.released.set()
        await settle()
        assert reader.over_limit_fingerprint is None
        await reader.stop()


# ── failures ──────────────────────────────────────────────────────────────────


class TestFailures:
    async def test_a_rejected_token_is_terminal_until_the_token_changes(self):
        def rejecting():
            return FakeSocket(
                [error_frame("invalid token")], fail_after=closed(1008, "invalid token"), close_after=True
            )

        sockets = [rejecting()]

        async def connect(url, api_key):
            return sockets[-1]

        config = live_config()
        reader, clock = make_reader(config, connect)
        await reader.ensure()
        await settle()
        assert reader.status == "auth-failed" and reader.auth_failed_fingerprint == key_fingerprint(KEY)
        assert reader.error == "Open Waters rejected the token: invalid token"
        assert reader.next_attempt_at == clock.now + settings.sea_ais_auth_probe_ms
        clock.advance(1_000)
        assert await reader.ensure() == "auth-failed"
        sockets.append(rejecting())
        clock.advance(settings.sea_ais_auth_probe_ms)
        assert await reader.ensure() == "connecting"
        await settle()
        assert reader.status == "auth-failed"
        config["api_key"] = "ak1.brand.new"
        sockets.append(FakeSocket([welcome(), event()]))
        clock.advance(1)
        assert await reader.ensure() == "connecting"
        await settle()
        assert reader.status == "live" and reader.auth_failed_fingerprint is None
        await reader.stop()

    async def test_a_policy_close_with_no_reason_rejects_a_token(self):
        reader, _clock = make_reader(live_config(), _raising(closed(1008)))
        await reader.ensure()
        await settle()
        assert reader.status == "auth-failed" and reader.error == "Open Waters rejected the token"

    @pytest.mark.parametrize("reason", ["client too slow", "too many concurrent connections", "bbox not allowed"])
    async def test_other_policy_closes_walk_the_ladder(self, reason):
        socket = FakeSocket([welcome()], fail_after=closed(1008, reason))
        reader, clock = make_reader(live_config(), _serving(socket))
        await reader.ensure()
        await settle()
        assert reader.status == "reconnecting" and reader.auth_failed_fingerprint is None
        assert reader.error == f"Open Waters closed the connection (1008: {reason})"
        assert reader.next_attempt_at == clock.now + settings.sea_ais_backoff_ms[0]

    async def test_an_anonymous_stream_is_never_auth_failed(self):
        socket = FakeSocket([], recv_error=closed(1008, "invalid token"))
        reader, clock = make_reader(live_config(api_key=""), _serving(socket))
        await reader.ensure()
        await settle()
        assert reader.status == "reconnecting" and reader.auth_failed_fingerprint is None
        clock.advance(settings.sea_ais_backoff_ms[0])
        assert await reader.ensure() == "connecting"

    async def test_a_close_without_a_frame_is_a_transport_failure(self):
        reader, _clock = make_reader(live_config(), _raising(ConnectionClosedError(None, None)))
        await reader.ensure()
        await settle()
        assert reader.status == "reconnecting" and reader.error == "Open Waters closed the connection (None)"

    async def test_a_refused_handshake_with_a_token_is_auth_failed(self):
        reader, _clock = make_reader(live_config(), _raising(InvalidStatus(SimpleNamespace(status_code=401))))
        await reader.ensure()
        await settle()
        assert reader.status == "auth-failed" and reader.error == "Open Waters rejected the token (HTTP 401)"

    @pytest.mark.parametrize("api_key, status_code", [("", 401), (KEY, 429), (KEY, 503)])
    async def test_other_refused_handshakes_are_transport_failures(self, api_key, status_code):
        refusal = InvalidStatus(SimpleNamespace(status_code=status_code))
        reader, _clock = make_reader(live_config(api_key=api_key), _raising(refusal))
        await reader.ensure()
        await settle()
        assert reader.status == "reconnecting"
        assert reader.error == f"Open Waters refused the connection (HTTP {status_code})"

    async def test_transport_failures_walk_the_ladder_then_go_down(self):
        reader, clock = make_reader(live_config(), _raising(ConnectionError("boom")))
        expected = list(settings.sea_ais_backoff_ms)
        for attempt, delay in enumerate(expected, start=1):
            assert await reader.ensure() == "connecting"
            await settle()
            assert reader.error == "boom" and reader.reconnect_attempt == attempt
            assert reader.next_attempt_at == clock.now + delay
            assert reader.status == "reconnecting"
            clock.advance(delay - 1)
            assert await reader.ensure() == "reconnecting"
            clock.advance(1)
        assert await reader.ensure() == "connecting"
        await settle()
        assert reader.status == "down"
        assert reader.next_attempt_at == clock.now + settings.sea_ais_down_retry_ms
        assert await reader.ensure() == "down"
        assert reader.snapshot()["reconnectAttempt"] == len(expected) + 1

    async def test_exception_without_message_uses_class_name(self):
        reader, _clock = make_reader(live_config(), _raising(RuntimeError()))
        await reader.ensure()
        await settle()
        assert reader.error == "RuntimeError"

    async def test_error_while_reading_is_a_transport_failure(self):
        socket = FakeSocket([welcome(), event()], fail_after=OSError("reset"))
        reader, _clock = make_reader(live_config(), _serving(socket))
        await reader.ensure()
        await settle()
        assert reader.status == "reconnecting" and reader.error == "reset"

    @pytest.mark.parametrize(
        "failure",
        [closed(1008, "invalid token"), InvalidStatus(SimpleNamespace(status_code=401)), OSError("reset")],
    )
    async def test_failures_of_an_abandoned_socket_change_nothing(self, failure):
        """A socket the reader already moved on from must not touch its state."""
        reader, _clock = make_reader(live_config(), _never_connect())

        def abandon():
            reader._generation += 1

        socket = FakeSocket([], recv_error=failure, on_recv=abandon)
        reader._connect = _serving(socket)
        await reader.ensure()
        await settle()
        assert reader.status == "connecting" and reader.error is None and reader.auth_failed_fingerprint is None


# ── silence watchdog ──────────────────────────────────────────────────────────


class TestSilence:
    async def _live_reader(self, config=None):
        socket = FakeSocket([welcome(), event()])
        reader, clock = make_reader(config or live_config(), _serving(socket))
        await reader.ensure()
        await settle()
        assert reader.status == "live"
        return reader, clock, socket

    async def test_silence_reports_stale_then_recycles(self):
        reader, clock, socket = await self._live_reader()
        clock.advance(settings.sea_ais_silence_report_ms)
        assert await reader.ensure() == "stale"
        assert "no AIS traffic" in reader.error
        recycle_after = int(settings.sea_ais_silence_report_ms * settings.sea_ais_recycle_ratio)
        clock.advance(recycle_after - settings.sea_ais_silence_report_ms)
        assert await reader.ensure() == "reconnecting"
        socket.released.set()
        await settle()
        assert reader.reconnect_attempt == 1
        assert reader.snapshot()["silentForMs"] is not None
        await reader.stop()

    async def test_traffic_resumes_from_stale_back_to_live(self):
        reader, clock, _socket = await self._live_reader()
        clock.advance(settings.sea_ais_silence_report_ms)
        assert await reader.ensure() == "stale"
        reader.last_message_at = clock.now
        assert await reader.ensure() == "live"
        await reader.stop()

    async def test_subscription_change_recycles_the_socket(self):
        config = live_config()
        reader, _clock, socket = await self._live_reader(config)
        config["location"] = [55.0, -3.0]  # moving the machine moves the default box
        assert await reader.ensure() == "connecting"
        assert socket.closed
        await reader.stop()

    async def test_silence_without_any_reference_time_is_ignored(self):
        reader, _clock = make_reader(live_config(), _never_connect())
        reader._evaluate_silence(T0)
        assert reader.status == "disabled"

    async def test_a_quiet_tick_persists_on_its_cadence(self, monkeypatch):
        reader, clock, _socket = await self._live_reader()
        persisted = []

        async def persist(force=False):
            persisted.append(force)
            raise RuntimeError("disk full")  # logged, never fatal

        monkeypatch.setattr(reader.store, "persist_snapshot", persist)
        clock.advance(settings.sea_ais_snapshot_persist_ms)
        await reader.ensure()
        await reader.ensure()  # within the cadence: no second write
        assert persisted == [False]
        await reader.stop()


# ── _read_config against the database ────────────────────────────────────────


class TestReadConfig:
    @pytest.fixture(autouse=True)
    def _db(self, test_engine, db_setup, monkeypatch):
        factory = sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)
        monkeypatch.setattr(ais_stream, "AsyncSessionLocal", factory)
        self.factory = factory

    async def test_defaults_without_rows(self, monkeypatch):
        monkeypatch.setattr(settings, "ais_api_key", " env-key-0000000 ")
        config = await AisStreamReader(AisVesselStore())._read_config()
        assert config["enabled"] is False
        assert config["mode"] == "no-source" and config["url"] is None
        assert config["api_key"] == "env-key-0000000"
        assert config["bounding_boxes"] is None and config["location"] is None
        assert config["source_mode"] == "offgrid"

    async def test_online_without_a_url_dials_open_waters(self):
        async with self.factory() as db:
            await upsert_setting(db, "sea", "sourceOverride", "online")
        config = await AisStreamReader(AisVesselStore())._read_config()
        assert config["mode"] == "openwaters" and config["url"] == "wss://ais.openwaters.io/v1/stream"
        assert config["source_mode"] == "online"

    async def test_settings_rows_win(self, monkeypatch):
        monkeypatch.setattr(settings, "ais_api_key", "env-key-0000000")
        async with self.factory() as db:
            await upsert_setting(db, "sea", "enabled", True)
            await upsert_setting(db, "sea", "aisApiKey", "  saved-key-000000 ")
            await upsert_setting(db, "sea", "aisBoundingBoxes", [[[50, 0], [52, 2]]])
            await upsert_setting(db, "sea", "sourceOverride", "offgrid")
            await upsert_setting(db, "sea", "offgridSource", {"url": "tcp://sentry:10110"})
            await upsert_setting(db, "app", "location", {"latitude": "51.5", "longitude": "-0.1"})
        config = await AisStreamReader(AisVesselStore())._read_config()
        assert config["enabled"] is True
        assert config["api_key"] == "saved-key-000000"
        assert config["bounding_boxes"] == [[[50.0, 0.0], [52.0, 2.0]]]
        assert config["location"] == [51.5, -0.1]
        assert config["source_mode"] == "offgrid"
        assert config["mode"] == "unsupported-source" and config["url"] == "tcp://sentry:10110"

    async def test_an_unusable_stored_box_means_round_my_location(self):
        async with self.factory() as db:
            await upsert_setting(db, "sea", "aisBoundingBoxes", [[[95, 0], [96, 1]]])
        assert (await AisStreamReader(AisVesselStore())._read_config())["bounding_boxes"] is None

    @pytest.mark.parametrize(
        "url",
        [
            "ws://attacker:9000/",
            "wss://attacker.example/v1/stream",
            "wss://stream.aisstream.io/v0/stream",
            "ws://ais.openwaters.io/v1/stream",
            "wss://ais.openwaters.io:9000/v1/stream",
            "wss://user:pw@ais.openwaters.io/v1/stream",
            "wss://ais.openwaters.io.attacker.example/v1/stream",
        ],
    )
    async def test_online_url_off_the_open_waters_host_is_untrusted(self, url):
        async with self.factory() as db:
            await upsert_setting(db, "sea", "sourceOverride", "online")
            await upsert_setting(db, "sea", "onlineUrl", url)
        config = await AisStreamReader(AisVesselStore())._read_config()
        assert config["mode"] == "untrusted-destination" and config["url"].rstrip("/") == url.rstrip("/")

    async def test_online_url_on_the_open_waters_host_is_trusted(self):
        async with self.factory() as db:
            await upsert_setting(db, "sea", "sourceOverride", "online")
            await upsert_setting(db, "sea", "onlineUrl", "wss://ais.openwaters.io:443/v1/stream")
        assert (await AisStreamReader(AisVesselStore())._read_config())["mode"] == "openwaters"


# ── plumbing ──────────────────────────────────────────────────────────────────


class TestDefaultConnect:
    @pytest.fixture()
    def captured(self, monkeypatch):
        calls = {}

        async def fake_connect(url, **keyword_arguments):
            calls["url"] = url
            calls["kwargs"] = keyword_arguments
            return "socket"

        monkeypatch.setattr(ais_stream.websockets, "connect", fake_connect)
        return calls

    async def test_a_token_goes_in_the_authorization_header_never_the_url(self, captured):
        assert await AisStreamReader._default_connect("wss://x", KEY) == "socket"
        assert captured["url"] == "wss://x"
        assert captured["kwargs"]["additional_headers"] == {"Authorization": f"Bearer {KEY}"}
        assert captured["kwargs"]["user_agent_header"] == ais_stream.user_agent()
        assert captured["kwargs"]["ping_interval"] == 20

    async def test_anonymous_sends_no_authorization_header(self, captured):
        await AisStreamReader._default_connect("wss://x", "")
        assert captured["kwargs"]["additional_headers"] is None
        assert captured["kwargs"]["user_agent_header"].startswith("Sentinel/")


async def test_close_quietly_swallows_errors():
    class Bad:
        async def close(self):
            raise RuntimeError("gone")

    await ais_stream._close_quietly(None)
    await ais_stream._close_quietly(Bad())


async def test_stale_generation_socket_is_closed_and_ignored():
    """A socket that connects after the reader moved on is closed unused."""
    socket = FakeSocket([welcome(), event()])
    reader, _clock = make_reader(live_config(), _serving(socket))
    await reader.ensure()
    reader._generation += 1  # the reader moved on while connect was pending
    await settle()
    assert socket.closed and socket.sent == [] and len(reader.store) == 0
    await reader.stop()


async def test_a_reader_that_moves_on_during_the_welcome_never_subscribes():
    reader, _clock = make_reader(live_config(), _never_connect())

    def abandon():
        reader._generation += 1

    socket = FakeSocket([welcome()], on_recv=abandon)
    reader._connect = _serving(socket)
    await reader.ensure()
    await settle()
    assert socket.sent == []
    await reader.stop()


async def test_frames_after_the_reader_moves_on_are_ignored():
    socket = FakeSocket([welcome(), event(), event(mmsi=232000003)])
    reader, _clock = make_reader(live_config(), _serving(socket))
    await reader.ensure()
    original_handle = reader._handle_frame

    def handle_then_abandon(frame, fingerprint):
        original_handle(frame, fingerprint)
        if json.loads(frame).get("type") == "event":
            reader._generation += 1

    reader._handle_frame = handle_then_abandon
    await settle()
    assert len(reader.store) == 1
    await reader.stop()


async def test_tick_loop_logs_and_keeps_going(monkeypatch):
    reader, _clock = make_reader(live_config(), _never_connect())
    calls = {"count": 0}

    async def ensure():
        calls["count"] += 1
        if calls["count"] == 1:
            raise RuntimeError("once")
        raise asyncio.CancelledError

    reader.ensure = ensure
    monkeypatch.setattr(settings, "sea_ais_tick_ms", 0)
    with pytest.raises(asyncio.CancelledError):
        await reader._tick_loop()
    assert calls["count"] == 2


async def test_events_the_store_rejects_do_not_count_as_liveness():
    """An event the store can't file (a 3-digit MMSI) is no proof the feed works."""
    socket = FakeSocket([welcome(), event(mmsi=123)])
    reader, _clock = make_reader(live_config(), _serving(socket))
    await reader.ensure()
    await settle()
    assert reader.status == "connecting" and reader.last_message_at is None
    await reader.stop()


async def test_events_arriving_after_a_switch_to_off_grid_are_dropped():
    """The socket closes on the next tick, not at the switch: whatever arrives in
    between must not be stored, or off-grid Sea shows Open Waters ships."""
    reader, _clock = make_reader(live_config(), _never_connect())
    reader.store.source_mode = "offgrid"
    reader._handle_event(json.loads(event()))
    assert len(reader.store) == 0 and reader.last_message_at is None
    assert reader.status != "live"

    reader.store.source_mode = "online"
    reader._handle_event(json.loads(event()))
    assert len(reader.store) == 1 and reader.status == "live"


async def test_a_second_event_while_live_keeps_it_live():
    socket = FakeSocket([welcome(), event(), event(mmsi=232000002)])
    reader, clock = make_reader(live_config(), _serving(socket))
    await reader.ensure()
    await settle()
    assert reader.status == "live" and len(reader.store) == 2 and reader.last_message_at == clock.now
    await reader.stop()


async def test_start_logs_a_restored_snapshot_and_wake_without_a_socket_is_harmless(monkeypatch):
    reader, _clock = make_reader(live_config(enabled=False), _never_connect())

    async def restored(_now):
        return 3

    monkeypatch.setattr(reader.store, "load_snapshot", restored)
    reader.wake()  # nothing to cancel yet
    await reader.start()
    await reader.start()  # a second start keeps the one tick
    assert reader._tick_task is not None
    await reader.stop()


def test_retry_in_is_zero_with_nothing_scheduled():
    reader, clock = make_reader(live_config(), _never_connect())
    assert reader._retry_in_s() == 0
    reader.next_attempt_at = clock.now + 5_500
    assert reader._retry_in_s() == 5
