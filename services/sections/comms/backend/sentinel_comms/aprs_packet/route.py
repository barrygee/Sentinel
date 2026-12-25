"""How a packet travelled: the stations that relayed it, read from its header.

A TNC2 header is ``SOURCE>DESTINATION,PATH``. Each digipeater marks its entry in
the path as used, and TNCs print a ``*`` after the *last* used one, so every
entry up to the star was relayed and any after it are hops still allowed but
never taken. No star means the packet was heard straight from its sender.

Used entries are a mix of callsigns and generic aliases (``WIDE2``). A modern
digipeater writes its callsign in front of the alias it used up, so an alias
after a callsign is that same hop; an alias with no callsign before it was
relayed by a digipeater that didn't say who it was.

Standard library only, like the rest of this package (see ``parser``).
"""

from __future__ import annotations

import re
from typing import TypedDict

# An amateur callsign with an optional SSID: a digit followed by one to four
# letters at the end. Aliases (WIDE2-1, RELAY, TRACE7-7, GBR3-3) never end that way.
_CALLSIGN = re.compile(r"^[A-Z0-9]{1,3}[0-9][A-Z]{1,4}(-[A-Z0-9]{1,2})?$")

# Requests to internet gateways that ride in the path without being a hop.
_NOT_HOPS = frozenset({"NOGATE", "RFONLY"})

# AX.25 allows eight digipeaters; anything longer is malformed.
MAX_HOPS = 8


class RouteHop(TypedDict):
    """One relay: who it was (None when it didn't say), and whether it is a
    gateway that put another network's packet on air rather than a digipeater."""

    callsign: str | None
    gateway: bool


class PacketRoute(TypedDict):
    """A packet's route: its relays in order, and the header path it came from."""

    path: str
    hops: list[RouteHop]


def _hop(callsign: str | None, *, gateway: bool = False) -> RouteHop:
    return {"callsign": callsign, "gateway": gateway}


def _used_hops(path: list[str]) -> list[RouteHop]:
    """The digipeaters that relayed a packet, from its path entries."""
    last_used = max((index for index, entry in enumerate(path) if entry.endswith("*")), default=-1)
    hops: list[RouteHop] = []
    alias_belongs_to_previous = False
    for entry in path[: last_used + 1]:
        name = entry.rstrip("*").upper()
        if name in _NOT_HOPS:
            continue
        if _CALLSIGN.match(name):
            hops.append(_hop(name))
            alias_belongs_to_previous = True
        elif alias_belongs_to_previous:
            alias_belongs_to_previous = False
        else:
            hops.append(_hop(None))
    return hops[:MAX_HOPS]


def parse_packet_route(packet: str) -> PacketRoute | None:
    """The route of one TNC2 packet, or None when it has no readable header.

    An empty ``hops`` means the packet was heard direct. A third-party packet
    (information field starting ``}``) was put on air by the station in the outer
    header on behalf of the one inside it, so that station leads the hops as a
    gateway: whoever the packet is about was not itself heard on the radio.
    """
    header, separator, information = packet.partition(":")
    source, arrow, addresses = header.partition(">")
    source = source.strip().upper()
    if not separator or not arrow or not source:
        return None
    _destination, *path = [entry.strip() for entry in addresses.split(",")]
    path = [entry for entry in path if entry]
    hops = _used_hops(path)
    if information.startswith("}"):
        hops = [_hop(source, gateway=True), *hops]
    return {"path": ",".join(path), "hops": hops}
