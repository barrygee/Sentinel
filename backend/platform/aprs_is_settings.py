"""The contract for Land's APRS-IS settings: their defaults, and what a valid value is.

``land.aprsIsServer``, ``land.aprsIsCallsign`` and ``land.aprsIsRangeKm`` say
where Land's online APRS feed connects, who it logs in as and how far around
this machine (or the SDR host ``land.aprsIsCentre`` names) it asks for;
``land.onlineRefreshIntervalSec`` how often the Land
map fetches what it has heard. Shared by two parties that must not import Land:
core's settings router and config upload, which refuse a bad value, and Land's
APRS-IS client, which checks again before using one (a hand-edited config file
reaches the database too). The same arrangement as
:mod:`backend.platform.aprs_channel`.

The server and callsign end up in the plain-text login line sent to the APRS-IS
server, so both are held to strict allow-lists: anything with a space, a control
character or a line break could add a second command to that line.
"""

from __future__ import annotations

import re

# The APRS-IS core rotation, on the port that honours a user filter. Any APRS-IS
# server works; a filter port is what lets Sentinel ask for its own area only.
DEFAULT_APRS_IS_SERVER = "rotate.aprs2.net:14580"

# How far around this machine the feed reaches when nothing is set, and the
# bounds a set value must keep to. The upper bound keeps a typo from asking the
# network for a continent's worth of traffic.
DEFAULT_APRS_IS_RANGE_KM = 100
APRS_IS_RANGE_MIN_KM = 1
APRS_IS_RANGE_MAX_KM = 500

# How often the Land map fetches APRS traffic while online (seconds). The feed
# itself is a stream that never waits on this; it only paces the map's updates.
DEFAULT_ONLINE_REFRESH_INTERVAL_S = 5
ONLINE_REFRESH_INTERVAL_MIN_S = 5
ONLINE_REFRESH_INTERVAL_MAX_S = 60

# What the APRS-IS range filter is centred on, the same choice the range-ring
# origin offers (`app.rangeRingOrigin`): this machine's location as set in
# Settings (`app.location`), or one SDR host's position, pinned by id so the
# filter follows the host if it moves.
APRS_IS_CENTRE_KINDS = frozenset({"user", "sdr-manager"})
DEFAULT_APRS_IS_CENTRE: dict[str, object] = {"kind": "user", "sdrManagerHostId": None}

# host:port, where host is a DNS name or an IPv4 address. No scheme, no path,
# no user info, no whitespace.
_SERVER = re.compile(r"^(?P<host>[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?):(?P<port>\d{1,5})$")

# An amateur callsign with an optional SSID (M0ABC, M0ABC-9, 2E0XYZ-15). APRS-IS
# logins are at most 9 characters, SSID included.
_CALLSIGN = re.compile(r"^[A-Z0-9]{3,6}(?:-(?:[0-9]|1[0-5]|[A-Z0-9]{1,2}))?$")
_MAX_LOGIN_LENGTH = 9


class InvalidAprsIsSetting(ValueError):
    """An APRS-IS setting value that must not be stored or used."""


def validated_aprs_is_server(value: object) -> str:
    """Return a valid ``host:port`` APRS-IS server, or raise.

    Blank means the default rotation and is stored as "", so the default can
    move in a later release without rewriting anyone's settings.
    """
    if value is None:
        return ""
    if not isinstance(value, str):
        raise InvalidAprsIsSetting("aprsIsServer must be text in the form host:port")
    text = value.strip()
    if not text:
        return ""
    match = _SERVER.match(text)
    if match is None or not 1 <= int(match.group("port")) <= 65535:
        raise InvalidAprsIsSetting("aprsIsServer must be host:port, e.g. rotate.aprs2.net:14580")
    return text


def validated_aprs_is_callsign(value: object) -> str:
    """Return a valid upper-cased callsign (optional SSID), "" for none, or raise."""
    if value is None:
        return ""
    if not isinstance(value, str):
        raise InvalidAprsIsSetting("aprsIsCallsign must be text")
    text = value.strip().upper()
    if not text:
        return ""
    if len(text) > _MAX_LOGIN_LENGTH or _CALLSIGN.match(text) is None:
        raise InvalidAprsIsSetting("aprsIsCallsign must be a callsign with an optional SSID, e.g. M0ABC or M0ABC-10")
    return text


def validated_aprs_is_range_km(value: object) -> int:
    """Return the range as whole kilometres within the allowed bounds, or raise."""
    if value is None or isinstance(value, bool):
        raise InvalidAprsIsSetting("aprsIsRangeKm must be a number of kilometres")
    try:
        number = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError) as exc:
        raise InvalidAprsIsSetting("aprsIsRangeKm must be a number of kilometres") from exc
    if not APRS_IS_RANGE_MIN_KM <= number <= APRS_IS_RANGE_MAX_KM:
        raise InvalidAprsIsSetting(
            f"aprsIsRangeKm must be between {APRS_IS_RANGE_MIN_KM} and {APRS_IS_RANGE_MAX_KM} km"
        )
    return int(round(number))


def validated_online_refresh_interval(value: object) -> int:
    """Return the map's online refresh interval as whole seconds within the bounds, or raise."""
    if value is None or isinstance(value, bool):
        raise InvalidAprsIsSetting("onlineRefreshIntervalSec must be a number of seconds")
    try:
        number = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError) as exc:
        raise InvalidAprsIsSetting("onlineRefreshIntervalSec must be a number of seconds") from exc
    if not ONLINE_REFRESH_INTERVAL_MIN_S <= number <= ONLINE_REFRESH_INTERVAL_MAX_S:
        raise InvalidAprsIsSetting(
            f"onlineRefreshIntervalSec must be between {ONLINE_REFRESH_INTERVAL_MIN_S}"
            f" and {ONLINE_REFRESH_INTERVAL_MAX_S} seconds"
        )
    return int(round(number))


def validated_aprs_is_centre(value: object) -> dict[str, object]:
    """Return a valid ``{kind, sdrManagerHostId}`` centre, or raise.

    ``kind`` is "user" (this machine's location) or "sdr-manager" (an SDR host,
    which then needs a positive integer ``sdrManagerHostId``). Unset means the
    default, this machine.
    """
    if value is None:
        return dict(DEFAULT_APRS_IS_CENTRE)
    if not isinstance(value, dict):
        raise InvalidAprsIsSetting("aprsIsCentre must be an object with a kind")
    kind = value.get("kind")
    if kind not in APRS_IS_CENTRE_KINDS:
        raise InvalidAprsIsSetting("aprsIsCentre.kind must be 'user' or 'sdr-manager'")
    if kind == "user":
        return {"kind": "user", "sdrManagerHostId": None}
    host_id = value.get("sdrManagerHostId")
    if not isinstance(host_id, int) or isinstance(host_id, bool) or host_id <= 0:
        raise InvalidAprsIsSetting("aprsIsCentre.sdrManagerHostId must name an SDR host")
    return {"kind": "sdr-manager", "sdrManagerHostId": host_id}


# Each validated key, by name, for the settings router and config upload.
APRS_IS_VALIDATORS = {
    "aprsIsServer": validated_aprs_is_server,
    "aprsIsCallsign": validated_aprs_is_callsign,
    "aprsIsRangeKm": validated_aprs_is_range_km,
    "onlineRefreshIntervalSec": validated_online_refresh_interval,
    "aprsIsCentre": validated_aprs_is_centre,
}
