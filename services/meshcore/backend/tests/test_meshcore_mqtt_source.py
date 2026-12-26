"""One broker's connection (``sentinel_meshcore.sources.mqtt``).

What matters: it only ever subscribes; packets are counted when they are stored
and one that can't be stored doesn't end the connection; a dropped or refused
connection is tried again, less and less often, with a reason the operator can
act on; and stopping is prompt, whatever it was doing.
"""

from __future__ import annotations

import asyncio
import json
import logging
import socket
import ssl
from types import SimpleNamespace

import aiomqtt
import pytest

from sentinel_meshcore.config import BrokerConfig
from sentinel_meshcore.sources import mqtt, reconnecting
from sentinel_meshcore.sources.mqtt import BrokerRefusedError, MqttBrokerSource, describe_failure, open_client

TOPIC = f"meshcore/EU/{'ab' * 32}/packets"
PACKET = json.dumps({"raw": "20bf12"}).encode()
NOW_MS = 1_800_000_000_000


def broker(**fields) -> BrokerConfig:
    return BrokerConfig.model_validate({"id": "lan", "host": "10.0.0.5", **fields})


def message(payload: object = PACKET, *, retain: bool = False) -> SimpleNamespace:
    return SimpleNamespace(topic=TOPIC, payload=payload, retain=retain)


class FakeClient:
    """A broker connection that delivers ``messages`` and then ends, fails, or stays open."""

    def __init__(self, messages=(), *, connect_error=None, granted=(0,), then=None, stay_open=False) -> None:
        self._messages = messages
        self._connect_error = connect_error
        self._granted = granted
        self._then = then
        self._stay_open = stay_open
        self.subscribed: list[str] = []
        self.closed = False

    async def __aenter__(self):
        if self._connect_error is not None:
            raise self._connect_error
        return self

    async def __aexit__(self, *exc_info):
        self.closed = True
        return False

    async def subscribe(self, topic: str):
        self.subscribed.append(topic)
        return self._granted

    @property
    async def messages(self):
        for item in self._messages:
            yield item
        if self._then is not None:
            raise self._then
        if self._stay_open:
            await asyncio.Event().wait()


class Harness:
    """A source fed by fake connections, whose waits between attempts are recorded, not slept."""

    def __init__(self, monkeypatch, clients: list[FakeClient], ingest=None, **broker_fields) -> None:
        self.clients = clients
        self.opened: list[tuple[BrokerConfig, str]] = []
        self.delays: list[float] = []
        self.statuses_while_waiting = []
        self.ingested = []
        self.idle = asyncio.Event()
        self.clock = 0.0
        self.source = MqttBrokerSource(
            broker(**broker_fields), "secret", ingest or self._ingest, make_client=self._make_client
        )

        async def fake_sleep(delay: float) -> None:
            self.delays.append(delay)
            self.statuses_while_waiting.append(self.source.status())
            if len(self.opened) == len(self.clients):
                self.idle.set()
                await asyncio.Event().wait()

        monkeypatch.setattr(reconnecting, "asyncio", SimpleNamespace(**{**vars(asyncio), "sleep": fake_sleep}))
        monkeypatch.setattr(
            reconnecting, "time", SimpleNamespace(time=lambda: NOW_MS / 1000, monotonic=lambda: self.clock)
        )

    async def _ingest(self, observation):
        self.ingested.append(observation)
        return "recorded"

    def _make_client(self, wanted: BrokerConfig, password: str) -> FakeClient:
        self.opened.append((wanted, password))
        return self.clients[len(self.opened) - 1]

    async def run_until_idle(self) -> None:
        """Run every connection given, then leave the source waiting to retry."""
        self.source.start()
        await asyncio.wait_for(self.idle.wait(), timeout=2)


class TestListening:
    async def test_subscribes_to_the_topic_and_hands_on_each_packet(self, monkeypatch):
        client = FakeClient([message(), message(bytearray(PACKET))], stay_open=True)
        harness = Harness(monkeypatch, [client], label="Shed", topic="meshcore/EU/+/packets")
        assert harness.source.status().state == "connecting"
        harness.source.start()
        async with asyncio.timeout(2):
            while len(harness.ingested) < 2:
                await asyncio.sleep(0)
        status = harness.source.status()
        await harness.source.stop()

        assert client.subscribed == ["meshcore/EU/+/packets"]
        assert harness.opened == [(harness.source._broker, "secret")]
        assert [observation.source_id for observation in harness.ingested] == ["mqtt:lan", "mqtt:lan"]
        assert harness.ingested[0].received_at_ms == NOW_MS
        assert (status.state, status.label, status.packets, status.last_packet_at_ms) == ("live", "Shed", 2, NOW_MS)
        assert (status.error, status.next_attempt_at_ms) == (None, None)
        assert client.closed

    async def test_ignores_retained_messages_and_ones_that_are_not_packets(self, monkeypatch):
        messages = [message(retain=True), message("text"), message(None), message(b"junk")]
        harness = Harness(monkeypatch, [FakeClient(messages)])
        await harness.run_until_idle()
        assert harness.ingested == []
        assert harness.source.status().packets == 0
        await harness.source.stop()

    async def test_a_packet_the_store_did_not_take_is_not_counted(self, monkeypatch):
        async def refuse(observation):
            return None

        harness = Harness(monkeypatch, [FakeClient([message()])], refuse)
        await harness.run_until_idle()
        status = harness.source.status()
        assert (status.packets, status.last_packet_at_ms) == (0, None)
        await harness.source.stop()

    async def test_a_store_failure_loses_one_packet_and_not_the_connection(self, monkeypatch, caplog):
        attempts: list[int] = []

        async def fail_once(observation):
            attempts.append(1)
            if len(attempts) == 1:
                raise RuntimeError("database is locked")
            return "recorded"

        harness = Harness(monkeypatch, [FakeClient([message(), message()])], fail_once)
        with caplog.at_level(logging.ERROR):
            await harness.run_until_idle()
        assert harness.source.status().packets == 1
        assert len(harness.opened) == 1
        assert "could not store a packet from mqtt:lan" in caplog.text
        await harness.source.stop()


class TestReconnecting:
    async def test_waits_longer_after_each_failure_up_to_a_minute(self, monkeypatch):
        clients = [FakeClient(connect_error=OSError(61, "Connection refused")) for _ in range(5)]
        harness = Harness(monkeypatch, clients)
        await harness.run_until_idle()
        assert harness.delays == [5.0, 15.0, 30.0, 60.0, 60.0]
        waiting = harness.statuses_while_waiting[0]
        assert (waiting.state, waiting.error) == ("reconnecting", "Connection refused")
        assert waiting.next_attempt_at_ms == NOW_MS + 5_000
        await harness.source.stop()

    @pytest.mark.parametrize(("lasted_s", "next_delay"), [(59.9, 15.0), (60.0, 5.0)])
    async def test_only_a_connection_that_lasted_starts_the_waits_again(self, monkeypatch, lasted_s, next_delay):
        async def ingest(observation):
            harness.clock += lasted_s
            return "recorded"

        clients = [FakeClient(connect_error=OSError(61, "Connection refused")), FakeClient([message()])]
        harness = Harness(monkeypatch, clients, ingest)
        await harness.run_until_idle()
        assert harness.delays == [5.0, next_delay]
        await harness.source.stop()

    async def test_a_connection_the_broker_ends_is_tried_again(self, monkeypatch):
        harness = Harness(monkeypatch, [FakeClient(), FakeClient([message()])])
        await harness.run_until_idle()
        assert harness.statuses_while_waiting[0].error == "connection closed"
        assert len(harness.ingested) == 1
        await harness.source.stop()

    async def test_a_refused_topic_is_never_reported_as_live(self, monkeypatch):
        refused = FakeClient([message()], granted=(SimpleNamespace(value=135),))
        harness = Harness(monkeypatch, [refused])
        await harness.run_until_idle()
        status = harness.source.status()
        assert (status.state, status.error) == ("reconnecting", "the broker refused the topic")
        assert harness.ingested == []
        await harness.source.stop()

    async def test_connecting_again_clears_the_last_error(self, monkeypatch):
        clients = [FakeClient(connect_error=OSError(61, "Connection refused")), FakeClient([message()], stay_open=True)]
        harness = Harness(monkeypatch, clients)
        harness.source.start()
        async with asyncio.timeout(2):
            while not harness.ingested:
                await asyncio.sleep(0)
        status = harness.source.status()
        assert (status.state, status.error, status.next_attempt_at_ms) == ("live", None, None)
        await harness.source.stop()


class TestStopping:
    async def test_stop_and_cancel_before_start_do_nothing(self, monkeypatch):
        source = Harness(monkeypatch, []).source
        source.cancel()
        await source.stop()
        assert source._task is None

    async def test_cancel_ends_it_without_waiting(self, monkeypatch):
        client = FakeClient(stay_open=True)
        harness = Harness(monkeypatch, [client])
        harness.source.start()
        async with asyncio.timeout(2):
            while harness.source.status().state != "live":
                await asyncio.sleep(0)
        harness.source.cancel()
        assert not client.closed
        await harness.source.stop()
        assert client.closed


class TestOpenClient:
    @pytest.fixture()
    def options(self, monkeypatch) -> dict:
        captured: dict = {}
        monkeypatch.setattr(mqtt.aiomqtt, "Client", lambda **options: captured.update(options))
        return captured

    def test_plain_tcp_without_a_sign_in(self, options):
        open_client(broker(host="[fd00::1]", port=1884), "")
        assert (options["hostname"], options["port"], options["transport"]) == ("fd00::1", 1884, "tcp")
        assert (options["username"], options["password"]) == (None, None)
        assert (options["tls_context"], options["websocket_path"]) == (None, None)
        assert options["max_queued_incoming_messages"] == mqtt.MAX_WAITING_MESSAGES

    @pytest.mark.parametrize(("transport", "wire", "path"), [("tls", "tcp", None), ("wss", "websockets", "/feed")])
    def test_encrypted_transports_verify_the_broker(self, options, transport, wire, path):
        open_client(broker(transport=transport, websocketPath="/feed", username="me"), "secret")
        assert (options["transport"], options["websocket_path"]) == (wire, path)
        assert (options["username"], options["password"]) == ("me", "secret")
        assert options["tls_context"].verify_mode is ssl.CERT_REQUIRED
        assert options["tls_context"].check_hostname is True


def caused_by(cause: BaseException) -> aiomqtt.MqttError:
    """The client library's error, wrapping what really went wrong."""
    failure = aiomqtt.MqttError("wrapped")
    failure.__cause__ = cause
    return failure


def certificate_error() -> ssl.SSLCertVerificationError:
    error = ssl.SSLCertVerificationError(1, "certificate verify failed")
    error.verify_message = "self-signed certificate"
    return error


class TestDescribeFailure:
    @pytest.mark.parametrize(
        ("failure", "reason"),
        [
            (None, "connection closed"),
            (BrokerRefusedError("the broker refused the topic"), "the broker refused the topic"),
            (aiomqtt.MqttCodeError(4), "wrong username or password"),
            (aiomqtt.MqttCodeError(SimpleNamespace(value=135)), "the broker did not accept the sign-in"),
            (caused_by(certificate_error()), "the broker's certificate is not trusted (self-signed certificate)"),
            (caused_by(socket.gaierror(8, "nodename nor servname")), "the host name was not found"),
            (caused_by(TimeoutError()), "the broker did not answer"),
            (caused_by(ConnectionRefusedError(61, "Connection refused")), "Connection refused"),
            (aiomqtt.MqttError("Operation timed out"), "Operation timed out"),
            (ValueError(), "ValueError"),
        ],
    )
    def test_gives_a_reason_the_operator_can_act_on(self, failure, reason):
        assert describe_failure(failure) == reason

    def test_a_code_with_no_wording_of_its_own_keeps_the_librarys(self):
        failure = aiomqtt.MqttCodeError(7)
        assert describe_failure(failure) == str(failure)
