"""The Comms section's tables: APRS traffic heard on air, and the operator's UK repeater directory.

APRS traffic is six tables: stations (one row per callsign, its latest
position), objects and items (one row per name), the weather and telemetry
stations report (one row per callsign, kept apart from the position because
either can arrive before the station's first position does), messages and
bulletins (one row per distinct message), the routes each station was heard over,
and the last known position of the digipeaters on them.

They live in the Comms service's own database (`comms.db`). They share core's
declarative `Base`, so the test suite's in-process app creates them with
the rest of the schema once this module is imported.
"""

from backend.database import Base
from sqlalchemy import Column, Float, Integer, Text, UniqueConstraint


class AprsStation(Base):
    """Latest known position/status of an APRS station heard via the Comms decoder.

    One row per station callsign (upserted on each received position packet), so
    the Comms map plots the most recent fix for each station. Rows older than
    ``aprs_station_ttl_ms`` are removed by the periodic cleanup sweep.
    """

    __tablename__ = "aprs_stations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    callsign = Column(Text, nullable=False, unique=True)  # e.g. "M0ABC-9" — station identity
    latitude = Column(Float, nullable=False)  # decimal degrees N
    longitude = Column(Float, nullable=False)  # decimal degrees E
    symbol = Column(Text)  # APRS symbol code (table + code, e.g. "/>") if present
    comment = Column(Text)  # free-text status/comment field
    course = Column(Float)  # course over ground in degrees, if present
    speed = Column(Float)  # speed in knots, if present
    altitude = Column(Float)  # altitude in feet, if present
    path = Column(Text)  # digipeater path, e.g. "WIDE1-1,WIDE2-1"
    raw = Column(Text)  # the raw TNC2 packet the fix was parsed from
    last_heard_ms = Column(Integer, nullable=False)  # Unix ms this station was last heard


class AprsObject(Base):
    """An APRS object or item heard via the Comms decoder — an event, net or
    landmark a station places on the map, named rather than identified by a
    callsign.

    One row per name (upserted on each report; a report that kills it deletes
    the row), so the Comms map plots where each currently stands. Rows older than
    the station retention window are removed with the stations.
    """

    __tablename__ = "aprs_objects"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(Text, nullable=False, unique=True)  # e.g. "NET-2000" — 3-9 characters on air
    kind = Column(Text, nullable=False)  # "object" (";" report) or "item" (")" report)
    owner = Column(Text, nullable=False)  # callsign of the station that sent it
    latitude = Column(Float, nullable=False)  # decimal degrees N
    longitude = Column(Float, nullable=False)  # decimal degrees E
    symbol = Column(Text)  # APRS symbol code (table + code), if present
    comment = Column(Text)  # free text sent with it
    course = Column(Float)  # degrees, if it moves
    speed = Column(Float)  # km/h, if it moves
    altitude = Column(Float)  # metres, if present
    path = Column(Text)  # digipeater path of the last report
    raw = Column(Text)  # the raw TNC2 packet of the last report
    last_heard_ms = Column(Integer, nullable=False)  # Unix ms it was last reported


class AprsStationReport(Base):
    """The weather and telemetry an APRS station last reported, by callsign.

    Kept apart from ``aprs_stations`` because a weather or telemetry packet can
    arrive without a position (and before the station's first position), which
    that table cannot hold. Each column is JSON; the Comms API joins them onto
    the station they belong to. Swept with the stations by ``last_heard_ms``.
    """

    __tablename__ = "aprs_station_reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    callsign = Column(Text, nullable=False, unique=True)  # the reporting station
    weather = Column(Text)  # JSON: metric readings (°C, %, hPa, m/s, mm, W/m²)
    weather_ms = Column(Integer)  # Unix ms of the last weather report
    telemetry = Column(Text)  # JSON: {seq, vals[5], bits} of the last telemetry report
    telemetry_ms = Column(Integer)  # Unix ms of the last telemetry report
    telemetry_definitions = Column(Text)  # JSON: {names, units, equations, bits, title}
    last_heard_ms = Column(Integer, nullable=False)  # Unix ms of the newest of the above


class AprsMessage(Base):
    """An APRS message, bulletin or announcement heard via the Comms decoder.

    Read-only — Sentinel never transmits. One row per distinct message: senders
    repeat a message until it is acknowledged, and bulletins every few minutes,
    so a repeat only refreshes ``last_heard_ms``. Swept with the stations, and
    capped at the newest few hundred.
    """

    __tablename__ = "aprs_messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    kind = Column(Text, nullable=False)  # "message", "bulletin", "group-bulletin" or "announcement"
    sender = Column(Text, nullable=False)  # callsign it came from
    addressee = Column(Text)  # callsign it is for (messages only)
    message_id = Column(Text)  # the sender's message number, if any
    bulletin_id = Column(Text)  # bulletin/announcement line id, e.g. "1" of BLN1
    bulletin_group = Column(Text)  # group name of a group bulletin, e.g. "WX"
    text = Column(Text, nullable=False)  # the message text
    acknowledged = Column(Integer, nullable=False, default=0)  # 1 once its ack was heard
    path = Column(Text)  # digipeater path it was last heard over
    raw = Column(Text)  # the raw TNC2 packet
    first_heard_ms = Column(Integer, nullable=False)  # Unix ms it was first heard
    last_heard_ms = Column(Integer, nullable=False)  # Unix ms it was last heard


class AprsStationRoute(Base):
    """One route an APRS station's packets were heard over: direct, or by which digipeaters.

    One row per distinct route per station, so a station heard both direct and
    through a digipeater shows both. Swept with the stations by ``last_heard_ms``.
    """

    __tablename__ = "aprs_station_routes"
    __table_args__ = (UniqueConstraint("callsign", "path", "hops"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    callsign = Column(Text, nullable=False)  # the station heard
    path = Column(Text, nullable=False)  # header path as received, e.g. "MB7UXX*,WIDE2-1"; "" when it had none
    hops = Column(Text, nullable=False)  # JSON: [{callsign, gateway}] in relay order; [] when heard direct
    last_heard_ms = Column(Integer, nullable=False)  # Unix ms this route was last used


class AprsDigipeater(Base):
    """Last known position of a station that has relayed an APRS packet.

    Kept for a day rather than the stations' retention window, because
    digipeaters beacon rarely and a route can't be drawn without knowing where they
    are. One position each, replaced by the next: not a history.
    """

    __tablename__ = "aprs_digipeaters"

    id = Column(Integer, primary_key=True, autoincrement=True)
    callsign = Column(Text, nullable=False, unique=True)  # e.g. "MB7UXX"
    latitude = Column(Float)  # decimal degrees N; empty until it beacons a position
    longitude = Column(Float)  # decimal degrees E
    position_ms = Column(Integer)  # Unix ms the position was last heard
    last_relayed_ms = Column(Integer, nullable=False)  # Unix ms it last relayed a packet


class RepeaterCache(Base):
    """The UK amateur-radio repeater list the operator stored in place of the bundled one.

    One row per list (``cache_key``, currently just ``"uk"``); ``payload`` is the
    normalised station list as JSON. No row means the bundled list is served. A
    stored list never expires (see ``sentinel_comms.services.repeaters``).
    """

    __tablename__ = "repeater_cache"

    id = Column(Integer, primary_key=True, autoincrement=True)
    cache_key = Column(Text, nullable=False, unique=True)  # list identity, e.g. "uk"
    payload = Column(Text, nullable=False)  # JSON list of normalised repeater stations
    fetched_at = Column(Integer, nullable=False)  # Unix ms when the list was stored
