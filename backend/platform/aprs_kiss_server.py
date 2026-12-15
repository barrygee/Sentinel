"""The contract for Land's KISS TNC address (``land.aprsKissServer``): what a valid value is.

Shared by two parties that must not import Land: core's settings router and
config upload, which refuse a bad value, and Land's KISS feed, which checks
again before dialling it (a hand-edited config file reaches the database too).
The same arrangement as :mod:`backend.platform.aprs_channel`.
"""

from __future__ import annotations

import re

# host:port, where host is a DNS name or an IPv4 address. No scheme, no path,
# no user info, no whitespace.
_SERVER = re.compile(r"^(?P<host>[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?):(?P<port>\d{1,5})$")


class InvalidAprsKissServer(ValueError):
    """A KISS TNC address that must not be stored or used."""


def validated_aprs_kiss_server(value: object) -> str:
    """Return a valid ``host:port`` for Land's KISS TNC, "" for none, or raise.

    Held to a strict allow-list because the Land service dials the address.
    """
    if value is None:
        return ""
    if not isinstance(value, str):
        raise InvalidAprsKissServer("aprsKissServer must be text in the form host:port")
    text = value.strip()
    if not text:
        return ""
    match = _SERVER.match(text)
    if match is None or not 1 <= int(match.group("port")) <= 65535:
        raise InvalidAprsKissServer("aprsKissServer must be host:port, e.g. 192.168.1.20:8001")
    return text
