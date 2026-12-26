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
# A Bluetooth radio: its address on Linux, or the identifier macOS gives it in place of one.
_BLUETOOTH_ADDRESS_PATTERN = re.compile(
    r"^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$|^[0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12}$"
)
_SERIAL_DEVICE_PATTERN = re.compile(r"^/dev/[A-Za-z0-9._\-]+(?:/[A-Za-z0-9._:\-]+)*$")
# What MeshCore's firmware accepts as its Bluetooth PIN.
_PIN_PATTERN = re.compile(r"^[0-9]{6}$")
# The companion's source id. Saved broker passwords are kept by the bare broker id, which has no colon.
COMPANION_SOURCE_ID = "companion"
_COMPANION_PASSWORD_ID = "companion:pin"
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
    """Refuses unknown fields, so a typo in a config is an error rather than silently ignored.

    Errors leave out the value refused, which may be a password, PIN or key.
    """

    model_config = ConfigDict(extra="forbid", populate_by_name=True, hide_input_in_errors=True)


def is_bluetooth_pin(value: str) -> bool:
    """Whether ``value`` can be a companion radio's Bluetooth PIN: six digits."""
    return _PIN_PATTERN.fullmatch(value) is not None


class CompanionConfig(_StrictModel):
    """The operator's own MeshCore companion radio, over Bluetooth, on USB serial or on the network.

    The companion is also the only way this package ever transmits, so there is at
    most one.
    """

    transport: Literal["ble", "serial", "tcp"]
    ble_address: str | None = Field(default=None, alias="bleAddress")
    # What the radio called itself when it was chosen, for showing.
    ble_name: str = Field(default="", alias="bleName", max_length=64)
    pin: SecretStr = Field(default=SecretStr(""))
    serial_device: str | None = Field(default=None, alias="serialDevice", max_length=255)
    tcp_host: str | None = Field(default=None, alias="tcpHost")
    tcp_port: int = Field(default=5000, alias="tcpPort", ge=1, le=65535)
    # Reading the messages waiting on the radio takes them off it, so a phone won't get them as well.
    read_messages: bool = Field(default=True, alias="readMessages")
    # Off frees the radio, which talks to one app at a time.
    enabled: bool = True

    @field_validator("ble_address")
    @classmethod
    def _check_bluetooth_address(cls, value: str | None) -> str | None:
        if value is None:
            return None
        address = value.strip().upper()
        if not _BLUETOOTH_ADDRESS_PATTERN.fullmatch(address):
            raise ValueError("must be a Bluetooth address")
        return address

    @field_validator("pin")
    @classmethod
    def _check_pin(cls, value: SecretStr) -> SecretStr:
        if value.get_secret_value() and not is_bluetooth_pin(value.get_secret_value()):
            raise ValueError("a Bluetooth PIN is six digits")
        return value

    @field_validator("serial_device")
    @classmethod
    def _check_serial_device(cls, value: str | None) -> str | None:
        device = (value or "").strip()
        if not device:
            return None
        if not _SERIAL_DEVICE_PATTERN.fullmatch(device) or ".." in device:
            raise ValueError("must be a device under /dev, e.g. /dev/ttyUSB0")
        return device

    @field_validator("tcp_host")
    @classmethod
    def _check_host(cls, value: str | None) -> str | None:
        return None if value is None else _validated_host(value)

    @model_validator(mode="after")
    def _check_transport_fields(self) -> CompanionConfig:
        if self.transport == "ble" and not self.ble_address:
            raise ValueError("a Bluetooth companion needs the radio's address")
        if self.transport == "serial" and not self.serial_device:
            raise ValueError("a serial companion needs a serial device, e.g. /dev/ttyUSB0")
        if self.transport == "tcp" and not self.tcp_host:
            raise ValueError("a network companion needs a host")
        return self

    @property
    def source_id(self) -> str:
        """The id its packets and status carry."""
        return COMPANION_SOURCE_ID

    @property
    def password_id(self) -> str:
        """What its saved PIN is kept under."""
        return _COMPANION_PASSWORD_ID

    @property
    def configured_password(self) -> str:
        """The PIN in the configuration itself, or ""."""
        return self.pin.get_secret_value()

    @property
    def address(self) -> str:
        """Where the radio is and how it is reached: what a saved PIN belongs to."""
        match self.transport:
            case "ble":
                return f"ble://{self.ble_address}"
            case "serial":
                return f"serial://{self.serial_device}"
            case _:
                return f"tcp://{(self.tcp_host or '').lower()}:{self.tcp_port}"

    @property
    def display_name(self) -> str:
        """What to call it on screen."""
        where = {
            "ble": self.ble_name or f"Bluetooth {self.ble_address}",
            "serial": self.serial_device,
            "tcp": self.tcp_host,
        }
        return f"Companion ({where[self.transport]})"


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
    def source_id(self) -> str:
        """The id a broker's packets and status carry."""
        return f"mqtt:{self.id}"

    @property
    def password_id(self) -> str:
        """What its saved password is kept under."""
        return self.id

    @property
    def configured_password(self) -> str:
        """The password in the configuration itself, or ""."""
        return self.password.get_secret_value()

    @property
    def display_name(self) -> str:
        """What to call it on screen."""
        return self.label or self.host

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


# Any source the operator can set.
SourceConfig = BrokerConfig | CompanionConfig


class MeshcoreConfig(_StrictModel):
    """Everything the MeshCore live map needs from its host."""

    companion: CompanionConfig | None = None
    brokers: list[BrokerConfig] = Field(default_factory=list, max_length=MAX_BROKERS)
    channel_keys: list[ChannelKeyConfig] = Field(default_factory=list, alias="channelKeys", max_length=MAX_CHANNEL_KEYS)
    # From a minute to a week.
    retention_minutes: int = Field(default=24 * 60, alias="retentionMinutes", ge=1, le=7 * 24 * 60)

    @model_validator(mode="after")
    def _check_unique_broker_ids(self) -> MeshcoreConfig:
        broker_ids = [broker.id for broker in self.brokers]
        if len(broker_ids) != len(set(broker_ids)):
            raise ValueError("each broker needs its own id")
        return self

    @property
    def sources(self) -> list[SourceConfig]:
        """Every source, enabled or not, the companion first."""
        return [*([self.companion] if self.companion is not None else []), *self.brokers]

    @property
    def has_source(self) -> bool:
        """True when at least one source is set and enabled."""
        return any(source.enabled for source in self.sources)
