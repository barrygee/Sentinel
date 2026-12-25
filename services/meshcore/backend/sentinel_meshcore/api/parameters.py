"""Query and path parameters shared by the routes, with their limits."""

from __future__ import annotations

from enum import StrEnum
from typing import Annotated

from fastapi import Path, Query
from pydantic import AfterValidator

from sentinel_meshcore.packet.kinds import PayloadType

_PUBLIC_KEY_PATTERN = r"^[0-9a-fA-F]{64}$"
# Far past any real time, and small enough for the database's integers.
_MAX_TIME_MS = 2**53

PublicKeyFilter = Annotated[
    str | None, AfterValidator(lambda key: key and key.lower()), Query(pattern=_PUBLIC_KEY_PATTERN)
]
SinceMs = Annotated[int | None, Query(ge=0, le=_MAX_TIME_MS, description="Unix milliseconds")]
Limit = Annotated[int, Query(ge=1, le=500)]
NameFilter = Annotated[str | None, Query(min_length=1, max_length=64)]
PacketHash = Annotated[str, Path(pattern=r"^[0-9a-f]{16}$")]

PacketTypeName = StrEnum("PacketTypeName", {kind.name: kind.name.lower() for kind in PayloadType})
