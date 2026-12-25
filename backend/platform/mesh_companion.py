"""The contract for Comms's MeshCore companion radio (``comms.meshCompanion``): what a valid one is.

Shared by core's settings router and config upload, like
:mod:`backend.platform.mesh_brokers`. The MeshCore package, which core must not
import, checks again before it connects (``sentinel_meshcore.config``); keep the
two in step.

The radio's Bluetooth PIN is deliberately not part of the setting, for the reason
a broker's password isn't. It is saved through ``PUT /api/comms/mesh/companion/pin``.
"""

from __future__ import annotations

import re
from typing import Annotated, Any, Literal

from backend.platform.mesh_brokers import checked_host
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, ValidationError, model_validator

# A Bluetooth address, or the identifier macOS gives a radio in place of one.
_BLUETOOTH_ADDRESS = re.compile(r"(?:[0-9A-F]{2}:){5}[0-9A-F]{2}|[0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12}")
_SERIAL_DEVICE = re.compile(r"/dev/[A-Za-z0-9._\-]+(?:/[A-Za-z0-9._:\-]+)*")


class InvalidMeshCompanion(ValueError):
    """A companion radio setting that must not be stored or used."""


def _checked_bluetooth_address(address: str) -> str:
    """Return ``address`` in capitals when it is a Bluetooth address, or raise ValueError."""
    if not _BLUETOOTH_ADDRESS.fullmatch(address.upper()):
        raise ValueError("must be a Bluetooth address")
    return address.upper()


def _checked_serial_device(device: str) -> str:
    """Return ``device`` when it is a device under /dev, or raise ValueError."""
    if not _SERIAL_DEVICE.fullmatch(device) or ".." in device:
        raise ValueError("must be a device under /dev, e.g. /dev/ttyUSB0")
    return device


class _MeshCompanion(BaseModel):
    """The radio as the setting stores it. Unknown fields are refused, a PIN among them."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    transport: Literal["ble", "serial", "tcp"]
    bleAddress: Annotated[str, AfterValidator(_checked_bluetooth_address)] | None = None  # noqa: N815
    bleName: Annotated[str, StringConstraints(max_length=64)] = ""  # noqa: N815
    serialDevice: (  # noqa: N815
        Annotated[str, StringConstraints(max_length=255), AfterValidator(_checked_serial_device)] | None
    ) = None
    tcpHost: Annotated[str, AfterValidator(checked_host)] | None = None  # noqa: N815
    tcpPort: Annotated[int, Field(ge=1, le=65535, strict=True)] = 5000  # noqa: N815
    readMessages: Annotated[bool, Field(strict=True)] = True  # noqa: N815
    enabled: Annotated[bool, Field(strict=True)] = True

    @model_validator(mode="after")
    def _check_transport_fields(self) -> _MeshCompanion:
        if self.transport == "ble" and not self.bleAddress:
            raise ValueError("a Bluetooth radio needs its address")
        if self.transport == "serial" and not self.serialDevice:
            raise ValueError("a USB radio needs its serial device")
        if self.transport == "tcp" and not self.tcpHost:
            raise ValueError("a network radio needs its host")
        return self


def _describe(error: ValidationError) -> str:
    """The first problem, naming the field. Never repeats the value, which may be a PIN."""
    issue = error.errors(include_input=False, include_url=False)[0]
    field = ".".join(str(part) for part in issue["loc"])
    if field == "pin":
        return "meshCompanion pin: a PIN is not kept in the settings; enter it in Settings › COMMS › MESH"
    message = issue["msg"].removeprefix("Value error, ")
    return f"meshCompanion {field}: {message}" if field else f"meshCompanion: {message}"


def validated_mesh_companion(value: object) -> dict[str, Any] | None:
    """Return a valid companion radio with every field filled in, None for none, or raise :class:`InvalidMeshCompanion`."""
    if value is None:
        return None
    try:
        return _MeshCompanion.model_validate(value).model_dump()
    except ValidationError as exc:
        raise InvalidMeshCompanion(_describe(exc)) from None
