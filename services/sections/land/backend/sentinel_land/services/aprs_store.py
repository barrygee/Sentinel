"""APRS store — persistence for the traffic heard by the Land APRS decoder.

The ``aprs-decoder`` sidecar (Direwolf) parses received packets and POSTs them to
the backend, which stores each here by what it carries:

* a station's position — one row per callsign, newest fix wins, so the Land map
  plots the most recent position of every station;
* an object or item (an event, net or landmark a station places) — one row per
  name, deleted when its owner kills it;
* a weather or telemetry report — one row per callsign, joined onto the
  station when the map asks (either can arrive without a position);
* a message, bulletin or announcement — one row per distinct message (read-only:
  Sentinel never transmits), marked acknowledged when its ack is heard.

Everything not heard within the configured retention window
(``land``/``aprsRetentionMinutes``, default 5 min) is dropped by
:func:`cleanup_expired`, run from the periodic cleanup loop; messages are also
capped at :data:`MAX_MESSAGES`.

Kept deliberately small and self-contained (its own ``AsyncSessionLocal``
sessions) so it can be called from the ingest endpoint and the background sweep
alike.
"""

from __future__ import annotations

import json
import math

from backend.cache import now_ms
from backend.config import settings
from backend.database import AsyncSessionLocal
from backend.platform.bus import bus
from backend.platform.settings_client import read_setting
from backend.utils import resolve_effective_mode
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_land.models import AprsMessage, AprsObject, AprsStation, AprsStationReport

# The most messages and bulletins kept: a busy channel repeats far fewer
# distinct ones than this within the retention window, so the cap only guards
# the table against a flood of junk.
MAX_MESSAGES = 200

# Longest free text kept from a packet. An APRS message is at most 67
# characters and a comment 43, so anything longer is malformed; the cap keeps a
# bad frame from bloating the table and the API response.
MAX_TEXT_LENGTH = 200

# Object/item formats as the decoder names them, and the message formats kept
# as messages (telemetry definitions travel as messages too, but are stored as
# the station's telemetry instead).
OBJECT_FORMATS = frozenset({"object", "item"})
MESSAGE_FORMATS = frozenset({"message", "bulletin", "group-bulletin", "announcement"})

# The weather readings kept, by the name aprslib gives them (all metric: °C, %,
# hPa, m/s, mm, W/m²). An allow-list rather than whatever arrives, so a parser
# change can't leak unknown keys into the API.
WEATHER_FIELDS = (
    "temperature",
    "humidity",
    "pressure",
    "wind_direction",
    "wind_speed",
    "wind_gust",
    "rain_1h",
    "rain_24h",
    "rain_since_midnight",
    "snow",
    "luminosity",
)

# A telemetry report has five analogue channels and eight digital bits; the
# definitions name all thirteen (analogue first) in PARM and UNIT.
TELEMETRY_ANALOG_CHANNELS = 5
TELEMETRY_DIGITAL_BITS = 8


async def _retention_ms(db: AsyncSession) -> int:
    """Resolve the APRS station retention window (ms) from the user setting.

    Reads ``land``/``aprsRetentionMinutes`` (minutes) and converts to ms; falls
    back to ``settings.aprs_station_ttl_ms`` (default 5 min) when unset, blank, or
    non-positive. This is read per query/sweep so a Settings change takes effect
    immediately without a restart. Through the settings client: the setting
    is core's, reached over HTTP when Land runs in its own container.
    """
    raw = await read_setting(db, "land", "aprsRetentionMinutes", default=None)
    if raw is None:
        return settings.aprs_station_ttl_ms
    try:
        minutes = float(raw)
    except (TypeError, ValueError):
        return settings.aprs_station_ttl_ms
    if minutes <= 0:
        return settings.aprs_station_ttl_ms
    return int(minutes * 60_000)


def _coerce_float(value: object) -> float | None:
    """Return ``value`` as a float, or None if it is missing/non-numeric.

    APRS fields are optional and arrive from an external parser, so a bad or
    absent value must never raise — it simply means "not reported".
    """
    if value is None:
        return None
    try:
        return float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None


def _coerce_finite(value: object) -> float | None:
    """Like :func:`_coerce_float`, but NaN and infinity count as "not reported"
    too — they can't be serialised as JSON, and no reading is either."""
    number = _coerce_float(value)
    return number if number is not None and math.isfinite(number) else None


def _coerce_text(value: object, limit: int = MAX_TEXT_LENGTH) -> str | None:
    """Return ``value`` as stripped text no longer than ``limit``, or None if blank."""
    if value is None:
        return None
    text = str(value).strip()
    return text[:limit] if text else None


def _sender(event: dict) -> str | None:
    """The callsign a decoded event came from (``from`` in aprslib's payload)."""
    return _coerce_text(event.get("from") or event.get("callsign"), limit=16)


def station_from_event(event: dict) -> dict | None:
    """Extract the persistable station fields from a decoded APRS event.

    Returns None when the event lacks the callsign or a valid lat/lon (a status,
    message, or telemetry packet with no position is not plottable), so the
    caller can skip the upsert. ``from`` carries the source callsign in the
    aprslib-parsed payload. An object or item's position is where the object
    is, not where its sender is, so those return None too (see
    :func:`object_from_event`).
    """
    if event.get("format") in OBJECT_FORMATS or event.get("object_name"):
        return None
    callsign = event.get("from") or event.get("callsign")
    latitude = _coerce_float(event.get("latitude"))
    longitude = _coerce_float(event.get("longitude"))
    if not callsign or latitude is None or longitude is None:
        return None
    return {
        "callsign": str(callsign),
        "latitude": latitude,
        "longitude": longitude,
        "symbol": event.get("symbol"),
        "comment": event.get("comment"),
        "course": _coerce_float(event.get("course")),
        "speed": _coerce_float(event.get("speed")),
        "altitude": _coerce_float(event.get("altitude")),
        "path": event.get("path"),
        "raw": event.get("raw"),
    }


def object_from_event(event: dict) -> dict | None:
    """Extract an object or item report from a decoded APRS event.

    Returns ``{"name", "alive", ...}`` — with ``alive`` False when the report
    kills the object, which needs only its name — or None when the event isn't
    an object/item report, or is a live one without a usable position.
    """
    name = _coerce_text(event.get("object_name"), limit=9)
    owner = _sender(event)
    if name is None or owner is None:
        return None
    alive = event.get("alive") is not False
    if not alive:
        return {"name": name, "alive": False}
    latitude = _coerce_finite(event.get("latitude"))
    longitude = _coerce_finite(event.get("longitude"))
    if latitude is None or longitude is None:
        return None
    return {
        "name": name,
        "alive": True,
        "kind": "item" if event.get("format") == "item" else "object",
        "owner": owner,
        "latitude": latitude,
        "longitude": longitude,
        "symbol": _coerce_text(event.get("symbol"), limit=2),
        "comment": _coerce_text(event.get("comment")),
        "course": _coerce_finite(event.get("course")),
        "speed": _coerce_finite(event.get("speed")),
        "altitude": _coerce_finite(event.get("altitude")),
        "path": _coerce_text(event.get("path")),
        "raw": _coerce_text(event.get("raw"), limit=512),
    }


def weather_from_event(event: dict) -> dict | None:
    """The allow-listed, numeric weather readings an event carries, or None.

    Objects can carry weather too, but it describes the object rather than its
    sender, so only a station's own reports count.
    """
    weather = event.get("weather")
    if not isinstance(weather, dict) or event.get("object_name"):
        return None
    readings = {field: _coerce_finite(weather.get(field)) for field in WEATHER_FIELDS}
    kept = {field: value for field, value in readings.items() if value is not None}
    return kept or None


def telemetry_from_event(event: dict) -> dict | None:
    """The telemetry values an event carries (``seq``, five ``vals``, ``bits``), or None."""
    telemetry = event.get("telemetry")
    if not isinstance(telemetry, dict):
        return None
    raw_values = telemetry.get("vals")
    if not isinstance(raw_values, list):
        return None
    values = [_coerce_finite(value) for value in raw_values[:TELEMETRY_ANALOG_CHANNELS]]
    values.extend([None] * (TELEMETRY_ANALOG_CHANNELS - len(values)))
    bits = telemetry.get("bits")
    valid_bits = (
        bits if isinstance(bits, str) and len(bits) == TELEMETRY_DIGITAL_BITS and set(bits) <= {"0", "1"} else None
    )
    if all(value is None for value in values) and valid_bits is None:
        return None
    return {"seq": _coerce_text(telemetry.get("seq"), limit=8), "vals": values, "bits": valid_bits}


def _text_list(value: object, length: int) -> list[str] | None:
    """A PARM/UNIT list as exactly ``length`` short strings, or None if not a list."""
    if not isinstance(value, list):
        return None
    items = [_coerce_text(item, limit=20) or "" for item in value[:length]]
    return items + [""] * (length - len(items))


def _equations(value: object) -> list[list[float]] | None:
    """An EQNS list as five ``[a, b, c]`` triples, or None if it isn't one.

    A triple that isn't three numbers falls back to ``[0, 1, 0]`` (the raw value
    unchanged), the spec's default.
    """
    if not isinstance(value, list):
        return None
    equations: list[list[float]] = []
    for triple in value[:TELEMETRY_ANALOG_CHANNELS]:
        numbers = [_coerce_finite(item) for item in triple] if isinstance(triple, list) else []
        if len(numbers) == 3 and all(number is not None for number in numbers):
            equations.append([number for number in numbers if number is not None])
        else:
            equations.append([0.0, 1.0, 0.0])
    equations.extend([[0.0, 1.0, 0.0]] * (TELEMETRY_ANALOG_CHANNELS - len(equations)))
    return equations


def telemetry_definitions_from_event(event: dict) -> tuple[str, dict] | None:
    """The telemetry definitions (PARM/UNIT/EQNS/BITS) an event carries, or None.

    Returns ``(callsign, definitions)``: definitions travel as a message
    addressed to the station they describe, which isn't always the sender (one
    station may publish them for another). ``definitions`` holds only the kinds
    this packet carried, to merge over what is already stored.
    """
    if event.get("format") != "telemetry-message":
        return None
    callsign = _coerce_text(event.get("addressee"), limit=16) or _sender(event)
    if callsign is None:
        return None
    definitions: dict = {}
    names = _text_list(event.get("telemetry_names"), TELEMETRY_ANALOG_CHANNELS + TELEMETRY_DIGITAL_BITS)
    units = _text_list(event.get("telemetry_units"), TELEMETRY_ANALOG_CHANNELS + TELEMETRY_DIGITAL_BITS)
    equations = _equations(event.get("telemetry_equations"))
    bits = event.get("telemetry_bits")
    if names is not None:
        definitions["names"] = names
    if units is not None:
        definitions["units"] = units
    if equations is not None:
        definitions["equations"] = equations
    if isinstance(bits, str) and len(bits) == TELEMETRY_DIGITAL_BITS and set(bits) <= {"0", "1"}:
        definitions["bits"] = bits
        definitions["title"] = _coerce_text(event.get("telemetry_title"), limit=23)
    return (callsign, definitions) if definitions else None


def message_from_event(event: dict) -> dict | None:
    """Extract a message, bulletin or announcement from a decoded APRS event.

    Returns the row fields, or None when the event isn't one, or has no text.
    An acknowledgement or rejection has no text of its own: it comes back as
    ``{"response": "ack"|"rej", "sender", "addressee", "message_id"}`` so the
    caller can mark the message it answers.
    """
    kind = event.get("format")
    sender = _sender(event)
    if kind not in MESSAGE_FORMATS or sender is None:
        return None
    addressee = _coerce_text(event.get("addressee"), limit=16) if kind == "message" else None
    message_id = _coerce_text(event.get("message_id"), limit=8)
    response = event.get("response")
    if kind == "message" and response in ("ack", "rej"):
        if addressee is None or message_id is None:
            return None
        return {"response": response, "sender": sender, "addressee": addressee, "message_id": message_id}
    text = _coerce_text(event.get("message_text"))
    if text is None:
        return None
    return {
        "kind": kind,
        "sender": sender,
        "addressee": addressee,
        "message_id": message_id,
        "bulletin_id": _coerce_text(event.get("bulletin_id"), limit=4),
        "bulletin_group": _coerce_text(event.get("bulletin_group"), limit=8),
        "text": text,
        "path": _coerce_text(event.get("path")),
        "raw": _coerce_text(event.get("raw"), limit=512),
    }


async def upsert_station(station: dict, now_ms: int, db: AsyncSession | None = None) -> None:
    """Insert or update one station's latest fix, keyed by callsign.

    ``station`` is a dict as returned by :func:`station_from_event`. An existing
    row for the callsign is overwritten with the new fix; otherwise a new row is
    created. A session may be injected (tests); otherwise one is opened here.
    """
    if db is not None:
        await _upsert_station(db, station, now_ms)
        return
    async with AsyncSessionLocal() as session:
        await _upsert_station(session, station, now_ms)
        await session.commit()


async def _upsert_station(db: AsyncSession, station: dict, now_ms: int) -> None:
    existing = (
        await db.execute(select(AprsStation).where(AprsStation.callsign == station["callsign"]))
    ).scalar_one_or_none()
    if existing is None:
        db.add(AprsStation(last_heard_ms=now_ms, **station))
        return
    for field_name, value in station.items():
        setattr(existing, field_name, value)
    existing.last_heard_ms = now_ms


async def _session_write(writer, *args) -> None:
    """Run one write in its own session and commit it (the bus subscriber's path)."""
    async with AsyncSessionLocal() as session:
        await writer(session, *args)
        await session.commit()


async def apply_object(report: dict, now_ms: int, db: AsyncSession | None = None) -> None:
    """Store an object/item report from :func:`object_from_event`, keyed by name.

    A live report inserts or moves the object; a kill deletes it straight away,
    so the map drops it now rather than when it would have aged out.
    """
    if db is not None:
        await _apply_object(db, report, now_ms)
        return
    await _session_write(_apply_object, report, now_ms)


async def _apply_object(db: AsyncSession, report: dict, now_ms: int) -> None:
    if not report["alive"]:
        await db.execute(delete(AprsObject).where(AprsObject.name == report["name"]))
        return
    fields = {key: value for key, value in report.items() if key != "alive"}
    existing = (await db.execute(select(AprsObject).where(AprsObject.name == report["name"]))).scalar_one_or_none()
    if existing is None:
        db.add(AprsObject(last_heard_ms=now_ms, **fields))
        return
    for field_name, value in fields.items():
        setattr(existing, field_name, value)
    existing.last_heard_ms = now_ms


async def apply_report(
    callsign: str,
    now_ms: int,
    *,
    weather: dict | None = None,
    telemetry: dict | None = None,
    definitions: dict | None = None,
    db: AsyncSession | None = None,
) -> None:
    """Store a station's weather, telemetry values and/or telemetry definitions.

    Each replaces the last of its kind for the callsign, except definitions,
    which merge: PARM, UNIT, EQNS and BITS arrive as four separate messages.
    """
    if db is not None:
        await _apply_report(db, callsign, now_ms, weather, telemetry, definitions)
        return
    await _session_write(_apply_report, callsign, now_ms, weather, telemetry, definitions)


async def _apply_report(
    db: AsyncSession,
    callsign: str,
    now_ms: int,
    weather: dict | None,
    telemetry: dict | None,
    definitions: dict | None,
) -> None:
    row = (
        await db.execute(select(AprsStationReport).where(AprsStationReport.callsign == callsign))
    ).scalar_one_or_none()
    if row is None:
        row = AprsStationReport(callsign=callsign, last_heard_ms=now_ms)
        db.add(row)
    if weather is not None:
        row.weather = json.dumps(weather)
        row.weather_ms = now_ms
    if telemetry is not None:
        row.telemetry = json.dumps(telemetry)
        row.telemetry_ms = now_ms
    if definitions is not None:
        merged = {**_load_json(row.telemetry_definitions), **definitions}
        row.telemetry_definitions = json.dumps(merged)
    row.last_heard_ms = now_ms


async def apply_message(message: dict, now_ms: int, db: AsyncSession | None = None) -> None:
    """Store a message/bulletin from :func:`message_from_event`, or apply an ack.

    A repeat of a message already held (same kind, sender, addressee, ids and
    text) only refreshes when it was last heard. An ack or rejection marks the
    message it answers — the one its sender (the addressee of the ack) sent the
    acker with that number; a rejection only stops it reading as delivered.
    Past :data:`MAX_MESSAGES` the oldest heard are dropped.
    """
    if db is not None:
        await _apply_message(db, message, now_ms)
        return
    await _session_write(_apply_message, message, now_ms)


async def _apply_message(db: AsyncSession, message: dict, now_ms: int) -> None:
    if "response" in message:
        answered = (
            (
                await db.execute(
                    select(AprsMessage).where(
                        AprsMessage.kind == "message",
                        AprsMessage.sender == message["addressee"],
                        AprsMessage.addressee == message["sender"],
                        AprsMessage.message_id == message["message_id"],
                    )
                )
            )
            .scalars()
            .all()
        )
        for row in answered:
            row.acknowledged = 1 if message["response"] == "ack" else 0
        return
    same = select(AprsMessage).where(
        *(
            getattr(AprsMessage, field_name) == message[field_name]
            if message[field_name] is not None
            else getattr(AprsMessage, field_name).is_(None)
            for field_name in ("kind", "sender", "addressee", "message_id", "bulletin_id", "bulletin_group", "text")
        )
    )
    existing = (await db.execute(same)).scalars().first()
    if existing is not None:
        existing.last_heard_ms = now_ms
        existing.path = message["path"]
        existing.raw = message["raw"]
        return
    db.add(AprsMessage(first_heard_ms=now_ms, last_heard_ms=now_ms, acknowledged=0, **message))
    await db.flush()
    overflow = (
        (
            await db.execute(
                select(AprsMessage.id)
                .order_by(AprsMessage.last_heard_ms.desc(), AprsMessage.id.desc())
                .offset(MAX_MESSAGES)
            )
        )
        .scalars()
        .all()
    )
    if overflow:
        await db.execute(delete(AprsMessage).where(AprsMessage.id.in_(overflow)))


def _load_json(text: str | None) -> dict:
    """Parse a stored JSON column into a dict; {} when empty or unreadable."""
    if not text:
        return {}
    try:
        loaded = json.loads(text)
    except ValueError:
        return {}
    return loaded if isinstance(loaded, dict) else {}


def describe_telemetry(telemetry: dict, definitions: dict) -> dict:
    """A station's last telemetry, labelled and scaled by its definitions.

    Each analogue value is scaled by its EQNS triple (``a·x² + b·x + c``) and
    named and unitted by PARM/UNIT; a channel with no definition is named A1…A5
    and shown as received. Each digital bit is named B1…B8 unless PARM names it;
    it is ``active`` when it matches the BITS sense (1 unless BITS says
    otherwise), and ``label`` is UNIT's word for the active state. Channels the
    report left out are skipped.
    """
    names = definitions.get("names") or []
    units = definitions.get("units") or []
    equations = definitions.get("equations") or []
    sense = definitions.get("bits") or "1" * TELEMETRY_DIGITAL_BITS

    def _at(items: list, index: int) -> str:
        return items[index] if index < len(items) and items[index] else ""

    analog = []
    for index, raw_value in enumerate(telemetry.get("vals") or []):
        if raw_value is None:
            continue
        squared, linear, offset = equations[index] if index < len(equations) else (0.0, 1.0, 0.0)
        analog.append(
            {
                "name": _at(names, index) or f"A{index + 1}",
                "value": round(squared * raw_value * raw_value + linear * raw_value + offset, 4),
                "unit": _at(units, index) or None,
            }
        )
    digital = []
    bits = telemetry.get("bits")
    if bits:
        for index, bit in enumerate(bits):
            channel = TELEMETRY_ANALOG_CHANNELS + index
            digital.append(
                {
                    "name": _at(names, channel) or f"B{index + 1}",
                    "active": bit == sense[index],
                    "label": _at(units, channel) or None,
                }
            )
    return {
        "sequence": telemetry.get("seq"),
        "title": definitions.get("title") or None,
        "analog": analog,
        "digital": digital,
    }


def _station_to_dict(row: AprsStation, report: AprsStationReport | None = None) -> dict:
    """Serialise a station row for the Land map API (JSON-friendly keys).

    ``weather`` and ``telemetry`` come from the station's report row, when it
    has one: the readings (``weather_ms`` says when), and the labelled
    telemetry from :func:`describe_telemetry` (``telemetry_ms``). None when the
    station hasn't sent that kind of report.
    """
    weather = _load_json(report.weather) if report else {}
    telemetry = _load_json(report.telemetry) if report else {}
    definitions = _load_json(report.telemetry_definitions) if report else {}
    return {
        "callsign": row.callsign,
        "latitude": row.latitude,
        "longitude": row.longitude,
        "symbol": row.symbol,
        "comment": row.comment,
        "course": row.course,
        "speed": row.speed,
        "altitude": row.altitude,
        "path": row.path,
        "raw": row.raw,
        "last_heard_ms": row.last_heard_ms,
        "weather": weather or None,
        "weather_ms": report.weather_ms if weather and report else None,
        "telemetry": describe_telemetry(telemetry, definitions) if telemetry else None,
        "telemetry_ms": report.telemetry_ms if telemetry and report else None,
    }


def _object_to_dict(row: AprsObject) -> dict:
    """Serialise an object/item row for the Land map API."""
    return {
        "name": row.name,
        "kind": row.kind,
        "owner": row.owner,
        "latitude": row.latitude,
        "longitude": row.longitude,
        "symbol": row.symbol,
        "comment": row.comment,
        "course": row.course,
        "speed": row.speed,
        "altitude": row.altitude,
        "path": row.path,
        "raw": row.raw,
        "last_heard_ms": row.last_heard_ms,
    }


def _message_to_dict(row: AprsMessage) -> dict:
    """Serialise a message/bulletin row for the Land API."""
    return {
        "id": row.id,
        "kind": row.kind,
        "sender": row.sender,
        "addressee": row.addressee,
        "message_id": row.message_id,
        "bulletin_id": row.bulletin_id,
        "bulletin_group": row.bulletin_group,
        "text": row.text,
        "acknowledged": bool(row.acknowledged),
        "path": row.path,
        "raw": row.raw,
        "first_heard_ms": row.first_heard_ms,
        "last_heard_ms": row.last_heard_ms,
    }


async def get_snapshot(now_ms: int, db: AsyncSession | None = None) -> dict:
    """Everything heard within the retention window, for the Land map to poll.

    ``{"stations", "objects", "messages"}``, each most-recently-heard first;
    stations carry their weather and telemetry. One query set, so the map, the
    FILTER pane and the station panels all read the same moment.
    """
    if db is not None:
        return await _get_snapshot(db, now_ms)
    async with AsyncSessionLocal() as session:
        return await _get_snapshot(session, now_ms)


async def _get_snapshot(db: AsyncSession, now_ms: int) -> dict:
    cutoff = now_ms - await _retention_ms(db)
    return {
        "stations": await _stations_since(db, cutoff),
        "objects": [
            _object_to_dict(row) for row in await _rows_since(db, AprsObject, cutoff, AprsObject.last_heard_ms.desc())
        ],
        "messages": [
            _message_to_dict(row)
            for row in await _rows_since(
                db, AprsMessage, cutoff, AprsMessage.last_heard_ms.desc(), AprsMessage.id.desc()
            )
        ],
    }


async def _rows_since(db: AsyncSession, model, cutoff: int, *order_by) -> list:
    """Every row of ``model`` heard at or after ``cutoff``, in ``order_by`` order."""
    return list(
        (await db.execute(select(model).where(model.last_heard_ms >= cutoff).order_by(*order_by))).scalars().all()
    )


async def _stations_since(db: AsyncSession, cutoff: int) -> list[dict]:
    """The stations heard at or after ``cutoff``, newest first, with their reports."""
    rows = await _rows_since(db, AprsStation, cutoff, AprsStation.last_heard_ms.desc())
    if not rows:
        return []
    reports = {
        report.callsign: report
        for report in (
            await db.execute(
                select(AprsStationReport).where(AprsStationReport.callsign.in_([row.callsign for row in rows]))
            )
        )
        .scalars()
        .all()
    }
    return [_station_to_dict(row, reports.get(row.callsign)) for row in rows]


async def get_stations(now_ms: int, db: AsyncSession | None = None) -> list[dict]:
    """Return every non-expired station, most-recently-heard first.

    Stations older than ``aprs_station_ttl_ms`` are excluded (and swept
    separately), so a caller polling this always sees the current picture.
    """
    if db is not None:
        return await _get_stations(db, now_ms)
    async with AsyncSessionLocal() as session:
        return await _get_stations(session, now_ms)


async def _get_stations(db: AsyncSession, now_ms: int) -> list[dict]:
    return await _stations_since(db, now_ms - await _retention_ms(db))


async def cleanup_expired(now_ms: int, db: AsyncSession | None = None) -> int:
    """Delete everything not heard within the TTL — stations, objects, weather/
    telemetry reports and messages. Returns the number of rows removed."""
    if db is not None:
        return await _cleanup_expired(db, now_ms)
    async with AsyncSessionLocal() as session:
        removed = await _cleanup_expired(session, now_ms)
        await session.commit()
        return removed


async def _cleanup_expired(db: AsyncSession, now_ms: int) -> int:
    cutoff = now_ms - await _retention_ms(db)
    removed = 0
    for model in (AprsStation, AprsObject, AprsStationReport, AprsMessage):
        result = await db.execute(delete(model).where(model.last_heard_ms < cutoff))
        removed += result.rowcount or 0
    return removed


async def clear_all() -> int:
    """Delete every stored station, object, report and message. Returns the rows removed.

    Run when Land's source changes (APRS-IS online, the SDR off grid), so the
    map never mixes the two: what is shown is only ever what the source now in
    use has heard.
    """
    async with AsyncSessionLocal() as session:
        removed = 0
        for model in (AprsStation, AprsObject, AprsStationReport, AprsMessage):
            result = await session.execute(delete(model))
            removed += result.rowcount or 0
        await session.commit()
        return removed


async def store_event(event: dict, now_ms: int) -> None:
    """Store whatever a decoded APRS event carries, each part in its own table.

    One packet can carry several: a weather station's position report is both
    a position and a weather report. Parts the event doesn't carry are skipped,
    and an event carrying none (a raw ``log`` line, a status) stores nothing.
    """
    station = station_from_event(event)
    if station is not None:
        await upsert_station(station, now_ms)
    report = object_from_event(event)
    if report is not None:
        await apply_object(report, now_ms)
    message = message_from_event(event)
    if message is not None:
        await apply_message(message, now_ms)
    weather = weather_from_event(event)
    telemetry = telemetry_from_event(event)
    sender = _sender(event)
    if sender is not None and (weather is not None or telemetry is not None):
        await apply_report(sender, now_ms, weather=weather, telemetry=telemetry)
    definitions = telemetry_definitions_from_event(event)
    if definitions is not None:
        await apply_report(definitions[0], now_ms, definitions=definitions[1])


async def _on_decode_event(payload: dict) -> None:
    """Bus subscriber: store a decoded APRS event (B2).

    Subscribed to ``decode.aprs.*`` — the SDR hub's ingest endpoint keeps its
    409 gate and secret check, but publishes the decoded event here instead of
    calling straight into this module, so Land (not the SDR router) owns the
    write. Each write opens its own session, exactly as the direct call from
    ``routers/sdr.py`` did.
    """
    # Online, Land's picture comes from APRS-IS; a radio still decoding (the
    # SDR panel's APRS button) must not mix its packets into it.
    async with AsyncSessionLocal() as session:
        if await resolve_effective_mode("land", session) != "offgrid":
            return
    await store_event(payload["event"], now_ms())


# Registered at import time (not in the app lifespan) so tests — which skip
# lifespan — still get this subscriber; see backend/platform/bus.py's docstring.
bus.subscribe("decode.aprs.*", _on_decode_event)
