"""The contract for Comms's MeshCore brokers (``comms.meshBrokers``): what a valid list is.

Shared by core's settings router and config upload, which refuse a bad list, so
Comms never dials an address that didn't pass. The MeshCore package, which core
must not import, checks again before it connects (``sentinel_meshcore.config``);
keep the two in step. The same arrangement as :mod:`backend.platform.aprs_kiss_server`.

A broker's password is deliberately not part of the setting: settings can be read
by any page on the network, and are exported and mirrored to the config file. It is
saved through ``PUT /api/comms/mesh/brokers/{id}/password`` instead.
"""

from __future__ import annotations

import re
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    TypeAdapter,
    ValidationError,
)

MAX_BROKERS = 8
_HOST_PATTERN = re.compile(r"[A-Za-z0-9.\-]{1,253}|\[?[0-9A-Fa-f:.]{2,45}\]?")


class InvalidMeshBrokers(ValueError):
    """A MeshCore broker list that must not be stored or used."""


def _checked_topic(topic: str) -> str:
    """Return ``topic`` when it is a topic filter MQTT allows, or raise ValueError."""
    levels = topic.split("/")
    for index, level in enumerate(levels):
        if "#" in level and (level != "#" or index != len(levels) - 1):
            raise ValueError("# may only be the whole last level of a topic")
        if "+" in level and level != "+":
            raise ValueError("+ must be a whole level of a topic")
    if any(character.isspace() or not character.isprintable() for character in topic):
        raise ValueError("a topic can't contain spaces or control characters")
    return topic


def _checked_host(host: str) -> str:
    """Return ``host`` when it is a bare host name or IP address, or raise ValueError."""
    if not _HOST_PATTERN.fullmatch(host):
        raise ValueError("must be a host name or IP address, without a scheme, port or path")
    return host


class _MeshBroker(BaseModel):
    """One broker as the setting stores it. Unknown fields are refused, a password among them."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_\-]{1,64}$")]
    label: Annotated[str, StringConstraints(max_length=64)] = ""
    # A host name or an IP address: no scheme, user info, port or path.
    host: Annotated[str, AfterValidator(_checked_host)]
    port: Annotated[int, Field(ge=1, le=65535, strict=True)] = 1883
    transport: Literal["tcp", "tls", "wss"] = "tcp"
    websocketPath: Annotated[str, StringConstraints(max_length=255, pattern=r"^/[!-~]*$")] = "/mqtt"  # noqa: N815
    username: Annotated[str, StringConstraints(max_length=255)] = ""
    topic: Annotated[str, StringConstraints(min_length=1, max_length=255), AfterValidator(_checked_topic)] = (
        "meshcore/+/+/packets"
    )
    enabled: Annotated[bool, Field(strict=True)] = True


_BROKER_LIST: TypeAdapter[list[_MeshBroker]] = TypeAdapter(Annotated[list[_MeshBroker], Field(max_length=MAX_BROKERS)])


def _describe(error: ValidationError) -> str:
    """The first problem, naming the broker and field. Never repeats the value, which may be a password."""
    issue = error.errors(include_input=False, include_url=False)[0]
    location = ".".join(str(part) for part in issue["loc"])
    if location.endswith(".password"):
        return f"meshBrokers {location}: a password is not kept in the settings; enter it in Settings › COMMS › MESH"
    message = issue["msg"].removeprefix("Value error, ")
    return f"meshBrokers {location}: {message}" if location else f"meshBrokers: {message}"


def validated_mesh_brokers(value: object) -> list[dict[str, Any]]:
    """Return a valid broker list with every field filled in, or raise :class:`InvalidMeshBrokers`."""
    if value is None:
        return []
    try:
        brokers = _BROKER_LIST.validate_python(value)
    except ValidationError as exc:
        raise InvalidMeshBrokers(_describe(exc)) from None
    broker_ids = [broker.id for broker in brokers]
    if len(broker_ids) != len(set(broker_ids)):
        raise InvalidMeshBrokers("meshBrokers: each broker needs its own id")
    return [broker.model_dump() for broker in brokers]
