"""The numbered kinds in a MeshCore packet: how it is routed, what it carries, what sent it."""

from __future__ import annotations

from enum import IntEnum


class RouteType(IntEnum):
    """How a packet travels (header bits 0-1)."""

    TRANSPORT_FLOOD = 0
    FLOOD = 1
    DIRECT = 2
    TRANSPORT_DIRECT = 3

    @property
    def has_transport_codes(self) -> bool:
        """True when two 16-bit transport codes follow the header."""
        return self in (RouteType.TRANSPORT_FLOOD, RouteType.TRANSPORT_DIRECT)

    @property
    def is_flood(self) -> bool:
        """True when repeaters append themselves to the path, so the path is the way travelled.

        On a direct route the path is the hops still to come: each repeater
        removes itself before passing the packet on.
        """
        return self in (RouteType.TRANSPORT_FLOOD, RouteType.FLOOD)


class PayloadType(IntEnum):
    """What a packet carries (header bits 2-5). 12-14 are reserved."""

    REQ = 0
    RESPONSE = 1
    TXT_MSG = 2
    ACK = 3
    ADVERT = 4
    GRP_TXT = 5
    GRP_DATA = 6
    ANON_REQ = 7
    PATH = 8
    TRACE = 9
    MULTIPART = 10
    CONTROL = 11
    RESERVED_12 = 12
    RESERVED_13 = 13
    RESERVED_14 = 14
    RAW_CUSTOM = 15


class NodeRole(IntEnum):
    """What a node says it is in its advert. Values above 4 are not assigned yet."""

    NONE = 0
    COMPANION = 1
    REPEATER = 2
    ROOM = 3
    SENSOR = 4
