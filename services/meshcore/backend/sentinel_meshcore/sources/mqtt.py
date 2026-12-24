"""One MQTT broker the operator entered, read for as long as it is wanted.

Receive-only: the client subscribes to the broker's packet topic and never publishes.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import socket
import ssl
import time
from collections.abc import Awaitable, Callable
from typing import Any

import aiomqtt
import certifi

from sentinel_meshcore.config import BrokerConfig
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.sources.mqtt_message import read_packet_message
from sentinel_meshcore.status import SourceState, SourceStatus
from sentinel_meshcore.store.mesh_store import RecordedPacket

logger = logging.getLogger(__name__)
# aiomqtt warns once for every message it drops when the queue is full: a flood in itself.
_client_logger = logging.getLogger(f"{__name__}.client")
_client_logger.setLevel(logging.ERROR)

Ingest = Callable[[PacketObservation], Awaitable[RecordedPacket | None]]

# Longest wait for the broker to answer a connect or subscribe.
ANSWER_TIMEOUT_S = 10.0
# Waits between failed attempts, then the last one repeated.
BACKOFF_S = (5.0, 15.0, 30.0, 60.0)
# A connection that lasted this long was a good one, so the next drop starts the waits again.
STABLE_CONNECTION_S = 60.0
# Messages held while the store catches up; more are dropped rather than filling memory.
MAX_WAITING_MESSAGES = 1000
# A subscription answer at or above this is a refusal.
SUBSCRIPTION_REFUSED = 128


class BrokerRefusedError(Exception):
    """The broker let us in but not to the topic."""


def mqtt_source_id(broker_id: str) -> str:
    """The id a broker's packets and status carry."""
    return f"mqtt:{broker_id}"


def _tls_context() -> ssl.SSLContext:
    """Verify brokers against this machine's trusted authorities, and certifi's where Python finds none."""
    context = ssl.create_default_context()
    context.load_verify_locations(certifi.where())
    return context


def open_client(broker: BrokerConfig, password: str) -> aiomqtt.Client:
    """An MQTT client for ``broker``, not yet connected."""
    return aiomqtt.Client(
        hostname=broker.host.strip("[]"),
        port=broker.port,
        username=broker.username or None,
        password=password or None,
        transport="websockets" if broker.transport == "wss" else "tcp",
        websocket_path=broker.websocket_path if broker.transport == "wss" else None,
        tls_context=None if broker.transport == "tcp" else _tls_context(),
        timeout=ANSWER_TIMEOUT_S,
        max_queued_incoming_messages=MAX_WAITING_MESSAGES,
        logger=_client_logger,
    )


def _now_ms() -> int:
    return int(time.time() * 1000)


class MqttBrokerSource:
    """Keeps one broker connected and hands on every packet it reports."""

    def __init__(
        self,
        broker: BrokerConfig,
        password: str,
        ingest: Ingest,
        *,
        make_client: Callable[[BrokerConfig, str], Any] = open_client,
    ) -> None:
        self.broker = broker
        self.password = password
        self.source_id = mqtt_source_id(broker.id)
        self._ingest = ingest
        self._make_client = make_client
        self._task: asyncio.Task[None] | None = None
        self._state: SourceState = "connecting"
        self._error: str | None = None
        self._packets = 0
        self._last_packet_at_ms: int | None = None
        self._next_attempt_at_ms: int | None = None
        self._failed_attempts = 0
        self._connected_at: float | None = None  # time.monotonic()

    def start(self) -> None:
        """Start connecting, in the background."""
        self._task = asyncio.create_task(self._run(), name=f"meshcore-{self.source_id}")

    async def stop(self) -> None:
        """Disconnect."""
        task, self._task = self._task, None
        if task is None:
            return
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task

    def cancel(self) -> None:
        """Ask it to stop without waiting, for a shutdown already under way."""
        if self._task is not None:
            self._task.cancel()

    def status(self) -> SourceStatus:
        """How the connection is doing."""
        return SourceStatus(
            source_id=self.source_id,
            kind="mqtt",
            label=self.broker.label or self.broker.host,
            state=self._state,
            error=self._error,
            packets=self._packets,
            last_packet_at_ms=self._last_packet_at_ms,
            next_attempt_at_ms=self._next_attempt_at_ms,
        )

    async def _run(self) -> None:
        while True:
            self._state = "connecting"
            self._next_attempt_at_ms = None
            self._connected_at = None
            try:
                await self._listen()
                failure: Exception | None = None
            except Exception as exc:
                failure = exc
            await self._back_off(failure)

    async def _listen(self) -> None:
        """Connect, subscribe and hand on packets until the connection ends (raises why)."""
        async with self._make_client(self.broker, self.password) as client:
            granted = await client.subscribe(self.broker.topic)
            if any(int(getattr(code, "value", code)) >= SUBSCRIPTION_REFUSED for code in granted):
                raise BrokerRefusedError("the broker refused the topic")
            self._state = "live"
            self._error = None
            self._connected_at = time.monotonic()
            logger.info("MeshCore: listening to MQTT broker %s", self.broker.id)
            async for message in client.messages:
                # A retained message is one from before we connected, of unknown age.
                if not message.retain:
                    await self._hand_on(str(message.topic), message.payload)

    async def _hand_on(self, topic: str, payload: object) -> None:
        if not isinstance(payload, bytes | bytearray):
            return
        now_ms = _now_ms()
        observation = read_packet_message(self.source_id, topic, bytes(payload), now_ms)
        if observation is None:
            return
        try:
            recorded = await self._ingest(observation)
        except Exception:
            logger.exception("MeshCore: could not store a packet from %s", self.source_id)
            return
        if recorded is not None:
            self._packets += 1
            self._last_packet_at_ms = now_ms

    async def _back_off(self, failure: Exception | None) -> None:
        """Wait before the next attempt, longer each time it fails in a row."""
        if self._connected_at is not None and time.monotonic() - self._connected_at >= STABLE_CONNECTION_S:
            self._failed_attempts = 0
        delay = BACKOFF_S[min(self._failed_attempts, len(BACKOFF_S) - 1)]
        self._failed_attempts += 1
        self._state = "reconnecting"
        self._error = describe_failure(failure)
        self._next_attempt_at_ms = _now_ms() + int(delay * 1000)
        logger.info("MeshCore: MQTT broker %s: %s; retrying in %.0f s", self.broker.id, self._error, delay)
        await asyncio.sleep(delay)


# CONNACK refusals by code: MQTT 3.1.1's, and the MQTT 5 codes paho reports in their place.
_REFUSALS = {
    3: "the broker is unavailable",
    4: "wrong username or password",
    5: "the broker did not accept the sign-in",
    134: "wrong username or password",
    135: "the broker did not accept the sign-in",
    136: "the broker is unavailable",
}


def describe_failure(failure: BaseException | None) -> str:
    """A short reason the operator can act on. Never includes the password."""
    if failure is None:
        return "connection closed"
    if isinstance(failure, BrokerRefusedError):
        return str(failure)
    if isinstance(failure, aiomqtt.MqttCodeError):
        code = getattr(failure.rc, "value", failure.rc)
        if code in _REFUSALS:
            return _REFUSALS[code]
    # aiomqtt wraps what went wrong underneath (a DNS failure, a bad certificate).
    cause: BaseException | None = failure
    while cause is not None:
        if isinstance(cause, ssl.SSLCertVerificationError):
            return f"the broker's certificate is not trusted ({cause.verify_message})"
        if isinstance(cause, socket.gaierror):
            return "the host name was not found"
        if isinstance(cause, TimeoutError):
            return "the broker did not answer"
        if isinstance(cause, OSError) and cause.strerror:
            return cause.strerror
        cause = cause.__cause__ or cause.__context__
    return str(failure) or type(failure).__name__
