"""What the MeshCore live map listens to, and for how long it keeps what it hears.

Every host builds one :class:`MeshcoreConfig`: Sentinel from its ``comms.mesh*``
settings, the standalone app from a JSON file. Validation lives here, so a bad
value is refused the same way whichever host supplied it. Nothing has a
built-in host or broker (ADR 0011): every source is one the operator typed in.
"""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator, model_validator

# A broker or radio address: a hostname or an IPv4/IPv6 literal, no scheme or path.
_HOST_PATTERN = re.compile(r"^[A-Za-z0-9.\-:\[\]]{1,253}$")
# A MeshCore channel secret is 16 bytes, written as 32 hex digits.
_CHANNEL_KEY_PATTERN = re.compile(r"^[0-9a-fA-F]{32}$")
# Enough brokers and channels for any real setup; caps bound the work a config can ask for.
MAX_BROKERS = 8
MAX_CHANNEL_KEYS = 32


DEFAULT_PACKET_TOPIC = "meshcore/+/+/packets"
DEFAULT_WEBSOCKET_PATH = "/mqtt"


def _validated_host(value: str) -> str:
    """Return ``value`` stripped, or raise ValueError when it isn't a bare host name or address."""
    host = value.strip()
    if not _HOST_PATTERN.fullmatch(host):
        raise ValueError("must be a host name or IP address, without a scheme, port or path")
    return host


def _validated_topic(value: str) -> str:
    """Return ``value`` when it is a topic filter MQTT allows, or raise ValueError."""
    levels = value.split("/")
    for index, level in enumerate(levels):
        if "#" in level and (level != "#" or index != len(levels) - 1):
            raise ValueError("# may only be the whole last level of a topic")
        if "+" in level and level != "+":
            raise ValueError("+ must be a whole level of a topic")
    if any(character.isspace() or not character.isprintable() for character in value):
        raise ValueError("a topic can't contain spaces or control characters")
    return value


class _StrictModel(BaseModel):
    """Refuses unknown fields, so a typo in a config is an error rather than silently ignored."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class CompanionConfig(_StrictModel):
    """The operator's own MeshCore companion radio, on USB serial or on the network.

    The companion is also the only way this package will ever transmit (send and
    reply come later), so there is at most one.
    """

    transport: Literal["serial", "tcp"]
    serial_device: str | None = Field(default=None, alias="serialDevice", max_length=255)
    tcp_host: str | None = Field(default=None, alias="tcpHost")
    tcp_port: int = Field(default=5000, alias="tcpPort", ge=1, le=65535)

    @field_validator("tcp_host")
    @classmethod
    def _check_host(cls, value: str | None) -> str | None:
        return None if value is None else _validated_host(value)

    @model_validator(mode="after")
    def _check_transport_fields(self) -> CompanionConfig:
        if self.transport == "serial" and not (self.serial_device or "").strip():
            raise ValueError("a serial companion needs a serial device, e.g. /dev/ttyUSB0")
        if self.transport == "tcp" and not self.tcp_host:
            raise ValueError("a network companion needs a host")
        return self


class BrokerConfig(_StrictModel):
    """An MQTT broker carrying MeshCore observers' packet logs (meshcoretomqtt and the like)."""

    id: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_\-]+$")
    label: str = Field(default="", max_length=64)
    host: str
    port: int = Field(default=1883, ge=1, le=65535)
    transport: Literal["tcp", "tls", "wss"] = "tcp"
    username: str = Field(default="", max_length=255)
    password: SecretStr = Field(default=SecretStr(""))
    # The observers' packet topics: meshcore/<region>/<observer public key>/packets.
    topic: str = Field(default=DEFAULT_PACKET_TOPIC, min_length=1, max_length=255)
    # Where a wss broker listens; unused by the other transports.
    websocket_path: str = Field(
        default=DEFAULT_WEBSOCKET_PATH, alias="websocketPath", max_length=255, pattern=r"^/[!-~]*$"
    )
    enabled: bool = True

    @field_validator("host")
    @classmethod
    def _check_host(cls, value: str) -> str:
        return _validated_host(value)

    @field_validator("topic")
    @classmethod
    def _check_topic(cls, value: str) -> str:
        return _validated_topic(value)

    @property
    def address(self) -> str:
        """Where this broker is and how it is reached: what a saved password belongs to."""
        path = self.websocket_path if self.transport == "wss" else ""
        return f"{self.transport}://{self.host.lower()}:{self.port}{path}"


class ChannelKeyConfig(_StrictModel):
    """A group channel the operator can read: its name and 16-byte secret (hex)."""

    name: str = Field(min_length=1, max_length=64)
    key_hex: str = Field(alias="keyHex")

    @field_validator("key_hex")
    @classmethod
    def _check_key(cls, value: str) -> str:
        if not _CHANNEL_KEY_PATTERN.fullmatch(value):
            raise ValueError("a channel key is 32 hexadecimal digits")
        return value.lower()


class MeshcoreConfig(_StrictModel):
    """Everything the MeshCore live map needs from its host."""

    companion: CompanionConfig | None = None
    brokers: list[BrokerConfig] = Field(default_factory=list, max_length=MAX_BROKERS)
    channel_keys: list[ChannelKeyConfig] = Field(default_factory=list, alias="channelKeys", max_length=MAX_CHANNEL_KEYS)
    retention_hours: int = Field(default=24, alias="retentionHours", ge=1, le=168)

    @model_validator(mode="after")
    def _check_unique_broker_ids(self) -> MeshcoreConfig:
        broker_ids = [broker.id for broker in self.brokers]
        if len(broker_ids) != len(set(broker_ids)):
            raise ValueError("each broker needs its own id")
        return self

    @property
    def has_source(self) -> bool:
        """True when at least one source is set: a companion, or an enabled broker."""
        return self.companion is not None or any(broker.enabled for broker in self.brokers)
