"""One MQTT broker the operator entered, read for as long as it is wanted.

Receive-only: the client subscribes to the broker's packet topic and never publishes.
"""

from __future__ import annotations

import logging
import ssl
from collections.abc import Callable
from typing import Any

import aiomqtt
import certifi

from sentinel_meshcore.config import BrokerConfig
from sentinel_meshcore.sources.mqtt_message import read_packet_message
from sentinel_meshcore.sources.reconnecting import (
    Ingest,
    ReconnectingSource,
    describe_connection_failure,
    now_ms,
)

# aiomqtt warns once for every message it drops when the queue is full: a flood in itself.
_client_logger = logging.getLogger(f"{__name__}.client")
_client_logger.setLevel(logging.ERROR)

# Longest wait for the broker to answer a connect or subscribe.
ANSWER_TIMEOUT_S = 10.0
# Messages held while the store catches up; more are dropped rather than filling memory.
MAX_WAITING_MESSAGES = 1000
# A subscription answer at or above this is a refusal.
SUBSCRIPTION_REFUSED = 128


class BrokerRefusedError(Exception):
    """The broker let us in but not to the topic."""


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


class MqttBrokerSource(ReconnectingSource):
    """Keeps one broker connected and hands on every packet it reports."""

    kind = "mqtt"

    def __init__(
        self,
        broker: BrokerConfig,
        password: str,
        ingest: Ingest,
        *,
        make_client: Callable[[BrokerConfig, str], Any] = open_client,
    ) -> None:
        super().__init__(broker.source_id, broker.display_name, ingest)
        self._broker = broker
        self._password = password
        self._make_client = make_client

    async def _listen(self) -> None:
        """Connect, subscribe and hand on packets until the connection ends (raises why)."""
        async with self._make_client(self._broker, self._password) as client:
            granted = await client.subscribe(self._broker.topic)
            if any(int(getattr(code, "value", code)) >= SUBSCRIPTION_REFUSED for code in granted):
                raise BrokerRefusedError("the broker refused the topic")
            self._note_live()
            async for message in client.messages:
                # A retained message is one from before we connected, of unknown age.
                if not message.retain:
                    await self._read_message(str(message.topic), message.payload)

    async def _read_message(self, topic: str, payload: object) -> None:
        if not isinstance(payload, bytes | bytearray):
            return
        observation = read_packet_message(self.source_id, topic, bytes(payload), now_ms())
        if observation is not None:
            await self._hand_on(observation)

    def _describe_failure(self, failure: Exception | None) -> str:
        return describe_failure(failure)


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
    return describe_connection_failure(failure, "the broker")
