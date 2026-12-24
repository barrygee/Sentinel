"""The contract for Comms's KISS TNC address (``comms.aprsKissServer``): what a valid value is.

Shared by two parties that must not import Comms: core's settings router and
config upload, which refuse a bad value, and Comms's KISS feed, which checks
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
    """Return a valid ``host:port`` for Comms's KISS TNC, "" for none, or raise.

    Held to a strict allow-list because the Comms service dials the address.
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
