"""Finds which links a hearing adds, counting each packet once per link."""

from __future__ import annotations

from collections import OrderedDict
from collections.abc import Iterable

Link = tuple[str, str]

# Packets whose links are remembered. Observers report one packet within seconds of each
# other, and even a busy regional mesh carries a few packets a second.
REMEMBERED_PACKETS = 2_000


class LinkCounter:
    """Remembers the links each recent packet was already counted on.

    Several observers hear one packet, and their paths share the first hops:
    without this, a link would count once per observer rather than once per packet.
    """

    def __init__(self) -> None:
        self._links_by_packet: OrderedDict[str, set[Link]] = OrderedDict()

    def take_new(self, packet_hash: str, links: Iterable[Link]) -> list[Link]:
        """The links this packet hasn't been counted on yet, which now count as counted."""
        counted = self._links_by_packet.setdefault(packet_hash, set())
        self._links_by_packet.move_to_end(packet_hash)
        if len(self._links_by_packet) > REMEMBERED_PACKETS:
            self._links_by_packet.popitem(last=False)
        new_links = [link for link in dict.fromkeys(links) if link not in counted]
        counted.update(new_links)
        return new_links
