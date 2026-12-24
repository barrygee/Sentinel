"""APRS packet parsing shared by the APRS decoder sidecar and Comms's KISS TNC feed.

Turns one TNC2-format packet (``SRC>DEST,PATH:information``) into the structured
event dict Comms stores (``sentinel_comms.services.aprs_store.store_event``). The
same text arrives from two places: Direwolf decoding the SDR off air (the
``aprs-decoder`` image, which copies this folder in as ``aprs_packet``), and a
KISS TNC on the network (``sentinel_comms.services.aprs_kiss``). Sharing one parser
means a packet looks the same on the map whichever way it was heard.

Depends only on the standard library and aprslib, and imports nothing from
Sentinel, because the decoder image has neither the backend nor its packages.
"""

from __future__ import annotations

import re
import time

import aprslib


def _clean(value: object) -> object | None:
    """Drop empty/blank values so the POSTed event stays small and tidy."""
    if value is None:
        return None
    if isinstance(value, str) and not value.strip():
        return None
    return value


# An APRS item report: ")" + a 3-9 character name ended by "!" (live) or "_"
# (killed), then a position exactly as a "!" position report carries it.
# aprslib 0.7.2 rejects items as an unsupported format, so they are rewritten
# into a position report for aprslib and the name put back afterwards.
_ITEM_REPORT = re.compile(r"^\)([^!_]{3,9})([!_])(.+)$")

# A telemetry data report: "T#" + sequence, five analogue values, then eight
# digital bits. aprslib 0.7.2 rejects these too ("T" is unsupported), so they
# are parsed here. The sequence is a number or "MIC"; analogue values may be
# decimals (APRS 1.2 allows them); missing trailing fields are allowed.
_TELEMETRY_REPORT = re.compile(r"^T#(\d{1,3}|MIC),?(.*)$")
_TELEMETRY_BITS = re.compile(r"^([01]{8})")

# Telemetry definitions (PARM/UNIT/EQNS/BITS) arrive as messages addressed to
# the telemetry station; aprslib names each list "t" + the definition's name.
_TELEMETRY_DEFINITIONS = {
    "tPARM": "telemetry_names",
    "tUNIT": "telemetry_units",
    "tEQNS": "telemetry_equations",
    "tBITS": "telemetry_bits",
}


def _split_header(packet: str) -> tuple[str, str] | None:
    """Split a TNC2 packet into ``(header, information field)`` at the first colon."""
    header, separator, body = packet.partition(":")
    if not separator or not header or not body:
        return None
    return header, body


def _parse_item_report(packet: str) -> dict | None:
    """Parse an APRS item report (``)NAME!position``), or None if it isn't one."""
    split = _split_header(packet)
    if split is None:
        return None
    header, body = split
    match = _ITEM_REPORT.match(body)
    if not match:
        return None
    name, state, position = match.groups()
    try:
        parsed = aprslib.parse(f"{header}:!{position}")
    except Exception:  # noqa: BLE001 - aprslib raises varied types on bad input
        return None
    parsed.update({"raw": packet, "format": "item", "object_name": name, "alive": state == "!"})
    return parsed


def _parse_telemetry_report(packet: str) -> dict | None:
    """Parse a ``T#`` telemetry data report, or None if it isn't a well-formed one.

    Returns aprslib's packet shape with a ``telemetry`` dict matching the one
    aprslib builds for comment telemetry: ``seq``, ``vals`` (five analogue
    values, None where one wasn't sent) and ``bits`` (eight "0"/"1" characters)
    when the digital byte is present. A report with no readable analogue value
    and no bits carries nothing worth showing, so it is rejected.
    """
    split = _split_header(packet)
    if split is None:
        return None
    header, body = split
    match = _TELEMETRY_REPORT.match(body)
    if not match:
        return None
    sequence, rest = match.groups()
    fields = rest.split(",")
    values: list[float | None] = []
    for field in fields[:5]:
        try:
            values.append(float(field))
        except ValueError:
            values.append(None)
    values.extend([None] * (5 - len(values)))
    bits_match = _TELEMETRY_BITS.match(fields[5]) if len(fields) > 5 else None
    if all(value is None for value in values) and bits_match is None:
        return None
    telemetry: dict = {"seq": sequence, "vals": values}
    if bits_match:
        telemetry["bits"] = bits_match.group(1)
    source, _, _path = header.partition(">")
    return {
        "raw": packet,
        "from": source,
        "format": "telemetry",
        "telemetry": telemetry,
    }


def _parse(packet: str) -> dict | None:
    """aprslib's parse, falling back to the two formats it doesn't support."""
    try:
        return aprslib.parse(packet)
    except Exception:  # noqa: BLE001 - aprslib raises varied types (ParseError/UnknownFormat/…) on bad input
        return _parse_item_report(packet) or _parse_telemetry_report(packet)


def _weather_fields(source: dict) -> dict:
    """The packet's weather report, with the wind moved out of course/speed.

    A weather station's position report carries its wind as the course/speed
    extension ("090/005"), which aprslib reads as course and speed (km/h). A
    weather station isn't moving, so the pair is returned as the wind instead —
    ``wind_direction`` in degrees and ``wind_speed`` in m/s, the units aprslib
    uses for the rest of the report — and the caller drops course and speed.
    Empty when the packet has no weather.
    """
    weather = source.get("weather")
    if not isinstance(weather, dict) or not weather:
        return {}
    weather = dict(weather)
    course = source.get("course")
    speed = source.get("speed")
    if "wind_direction" not in weather and isinstance(course, int | float):
        weather["wind_direction"] = course
    if "wind_speed" not in weather and isinstance(speed, int | float):
        weather["wind_speed"] = round(speed / 3.6, 3)
    return {"weather": weather}


def _object_fields(source: dict) -> dict:
    """Name and live/killed state of an object or item report; empty otherwise."""
    name = source.get("object_name")
    if not isinstance(name, str) or not name.strip():
        return {}
    return {"object_name": name.strip(), "alive": bool(source.get("alive", True))}


def _message_fields(source: dict) -> dict:
    """Addressee, text and ids of a message, bulletin or announcement; empty otherwise.

    aprslib spells the addressee ``addresse``. Telemetry definitions are
    messages too, so their addressee (the station the definitions describe) is
    kept for them as well.
    """
    fields = {
        "addressee": _clean(source.get("addresse")),
        "message_text": _clean(source.get("message_text")),
        "message_id": _clean(source.get("msgNo")),
        "response": _clean(source.get("response")),
        "bulletin_id": _clean(source.get("bid") or source.get("aid")),
        "bulletin_group": _clean(source.get("identifier")),
    }
    return {key: value for key, value in fields.items() if value is not None}


def _telemetry_fields(source: dict) -> dict:
    """Telemetry values and/or definitions the packet carries; empty otherwise."""
    fields: dict = {}
    telemetry = source.get("telemetry")
    if isinstance(telemetry, dict):
        fields["telemetry"] = telemetry
    for aprslib_key, event_key in _TELEMETRY_DEFINITIONS.items():
        if aprslib_key in source:
            fields[event_key] = source[aprslib_key]
    if "tBITS" in source and _clean(source.get("title")) is not None:
        fields["telemetry_title"] = source["title"]
    return fields


def parse_aprs_packet(packet: str) -> dict | None:
    """Parse one TNC2 packet into a structured APRS event dict, or None.

    Returns None when the packet cannot be parsed (malformed, or a frame type
    neither aprslib nor the item/telemetry fallbacks understand) — the raw line
    is still surfaced in the log view, but no structured row is produced.

    Besides a station's position, the event carries whichever of these the
    packet holds, for Comms to store: a weather report, an object or item's
    name and state, a message or bulletin, and telemetry values or
    definitions. ``format`` names the packet type. Blank fields are omitted.
    """
    parsed = _parse(packet)
    if parsed is None:
        return None

    # Third-party packets (a digipeater/IGate relaying another station, e.g. MMDVM
    # DMR gateways) carry no top-level position — the real station + fix are nested
    # in `subpacket`. Plot the reported station, not the relay, by reading fields
    # from the subpacket when present.
    subpacket = parsed.get("subpacket")
    source = subpacket if isinstance(subpacket, dict) else parsed

    symbol_table = source.get("symbol_table") or ""
    symbol = source.get("symbol") or ""
    path = source.get("path")
    weather = _weather_fields(source)
    event = {
        "type": "aprs",
        "format": _clean(source.get("format")),
        "from": _clean(source.get("from")),
        "latitude": _clean(source.get("latitude")),
        "longitude": _clean(source.get("longitude")),
        "symbol": _clean(f"{symbol_table}{symbol}"),
        "comment": _clean(source.get("comment")),
        # A weather station's course/speed is its wind (see _weather_fields).
        "course": None if weather else _clean(source.get("course")),
        "speed": None if weather else _clean(source.get("speed")),
        "altitude": _clean(source.get("altitude")),
        "path": _clean(",".join(path) if isinstance(path, list) else path),
        "raw": packet,
        "ts": int(time.time() * 1000),
        **weather,
        **_object_fields(source),
        **_message_fields(source),
        **_telemetry_fields(source),
    }
    return {key: value for key, value in event.items() if value is not None}
