"""In-memory store of live AIS vessels for the Sea domain.

Fed by :mod:`sentinel_sea.services.ais_stream` (Open Waters events, mapped onto the
AISStream-shaped envelope) and :mod:`sentinel_sea.services.ais_decode` (off grid), and read by the
Sea router's snapshot endpoints. Mirrors the model the Land map uses for APRS —
a backend-owned feed exposed as a REST snapshot the map polls — but the AIS
message rate (hundreds per second worldwide) rules out a SQLite write per
message, so the live picture lives in memory and is only *snapshotted* to the
``sea_vessel_cache`` table on a slow cadence for warm starts and stale serving.

Two maps are kept, both keyed by MMSI: the vessel's latest position record and
its static data (name, type, destination, IMO), which arrive in different
message types and are merged so a position report without static data still
gets a name once one has been heard. The static map is a durable directory: it
outlives the live picture's retention, restarts (``sea_vessel_static``) and
online/off-grid source switches, so a ship named once is named whenever it is
next heard — even off grid, where often only its position reports get through. A per-vessel track ring buffer holds the
recent path, thinned by time and distance so anchored ships collapse to a point.
"""

from __future__ import annotations

import asyncio
import json
import logging
import math
from collections import deque
from datetime import UTC, datetime
from typing import Any

from backend.cache import now_ms
from backend.config import settings
from backend.database import AsyncSessionLocal
from sqlalchemy import delete, or_, select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from sentinel_sea.models import SeaVesselCache, SeaVesselStatic

logger = logging.getLogger(__name__)

# Rows per snapshot transaction — small enough that each write lock is brief.
_PERSIST_CHUNK = 1_000

# The static fields kept in the durable directory. Destination is per voyage, so
# it is held for live merging only and never persisted.
_STATIC_FIELDS = ("name", "type", "destination", "imo", "callsign")

# ── AIS ship-type mapping ─────────────────────────────────────────────────────
# ITU-R M.1371 ship-and-cargo type codes. Tens digit = family; a handful of
# codes in the 3x/5x ranges are specific vessel roles rather than families.
_SPECIAL_TYPE_LABELS: dict[int, tuple[str, str]] = {
    30: ("FISHING", "fishing"),
    31: ("TOWING", "service"),
    32: ("TOWING", "service"),
    33: ("DREDGER", "service"),
    34: ("DIVE OPS", "service"),
    35: ("MILITARY", "military"),
    36: ("SAILING", "pleasure"),
    37: ("PLEASURE", "pleasure"),
    50: ("PILOT", "service"),
    51: ("SAR", "sar"),
    52: ("TUG", "service"),
    53: ("PORT TENDER", "service"),
    54: ("ANTI-POLLUTION", "service"),
    55: ("LAW ENFORCE", "military"),
    58: ("MEDICAL", "service"),
}
_FAMILY_TYPE_LABELS: dict[int, tuple[str, str]] = {
    2: ("WIG", "other"),
    4: ("HIGH-SPEED", "passenger"),
    6: ("PASSENGER", "passenger"),
    7: ("CARGO", "cargo"),
    8: ("TANKER", "tanker"),
    9: ("OTHER", "other"),
}

# Every family value a vessel record can carry — the Sea filter's categories.
VESSEL_FAMILIES: tuple[str, ...] = (
    "cargo",
    "tanker",
    "passenger",
    "fishing",
    "service",
    "military",
    "sar",
    "pleasure",
    "other",
)


def classify_ship_type(raw_type: object) -> tuple[str, str]:
    """Map an AIS ship-type code to ``(label, family)``.

    Numeric codes follow ITU-R M.1371 (``71`` → ``("CARGO", "cargo")``); an
    already-textual type passes through as its own label with a family guessed
    from the text. Unknown or missing types are ``("", "other")`` so the map
    can still draw the vessel with the default styling.
    """
    text = str(raw_type or "").strip()
    if not text:
        return "", "other"
    if text.isdigit() and len(text) <= 2:
        code = int(text)
        if code <= 0:
            return "", "other"
        if code in _SPECIAL_TYPE_LABELS:
            return _SPECIAL_TYPE_LABELS[code]
        return _FAMILY_TYPE_LABELS.get(code // 10, ("OTHER", "other"))
    lowered = text.lower()
    for needle, family in (
        ("tanker", "tanker"),
        ("cargo", "cargo"),
        ("container", "cargo"),
        ("bulk", "cargo"),
        ("passenger", "passenger"),
        ("ferry", "passenger"),
        ("cruise", "passenger"),
        ("fishing", "fishing"),
        ("tug", "service"),
        ("pilot", "service"),
        ("military", "military"),
        ("sar", "sar"),
    ):
        if needle in lowered:
            return text.upper(), family
    return text.upper(), "other"


# ── Envelope parsing helpers ──────────────────────────────────────────────────


def _string_value(value: object) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _number_value(value: object) -> float | None:
    if value is None or value == "":
        return None
    try:
        number = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _normalized_heading(value: object) -> float | None:
    """AIS uses 511 for "heading not available"; anything outside 0–360 is dropped."""
    heading = _number_value(value)
    if heading is None or heading < 0 or heading > 360:
        return None
    return heading


def _normalized_sog(value: object) -> float | None:
    """AIS uses 102.3 kn for "speed not available"."""
    speed = _number_value(value)
    if speed is None or speed < 0 or speed >= 102.3:
        return None
    return speed


def _normalized_cog(value: object) -> float | None:
    """AIS uses 360 for "course not available"."""
    course = _number_value(value)
    if course is None or course < 0 or course >= 360:
        return None
    return course


def parse_ais_timestamp_ms(value: object) -> int:
    """Parse a ``time_utc`` string into Unix ms, falling back to now for missing or malformed values.

    Accepts AISStream's "2024-01-02 03:04:05.678 +0000 UTC" and the RFC 3339
    ``time`` Open Waters sends ("2024-01-02T03:04:05.678901234Z").
    """
    text = _string_value(value)
    if not text:
        return now_ms()
    normalized = text.replace(" +0000 UTC", "+00:00").replace(" UTC", "+00:00").replace(" ", "T", 1)
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        return now_ms()
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return int(parsed.timestamp() * 1000)


def _iso_utc(unix_ms: int) -> str:
    return datetime.fromtimestamp(unix_ms / 1000, tz=UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _approx_meters_between(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Equirectangular distance — plenty for 25 m track thinning."""
    delta_lat = (lat2 - lat1) * 111_320
    delta_lon = (lon2 - lon1) * 111_320 * math.cos(math.radians((lat1 + lat2) / 2))
    return math.hypot(delta_lat, delta_lon)


# ── The store ─────────────────────────────────────────────────────────────────


class AisVesselStore:
    """Live vessel picture keyed by MMSI, with static-data merge and track buffers.

    The store is process-wide (one instance, ``store``) because it is the single
    place both the AISStream reader and the HTTP snapshot read from; tests build
    their own instances.
    """

    def __init__(self) -> None:
        self._vessels: dict[str, dict[str, Any]] = {}
        # MMSI → static data. Survives prune() and clear(); persisted to
        # sea_vessel_static with when it was last heard.
        self._static: dict[str, dict[str, str]] = {}
        self._static_heard_ms: dict[str, int] = {}
        self._dirty_static: set[str] = set()
        self._tracks: dict[str, deque[tuple[float, float, int]]] = {}
        # Newest position timestamp across the whole store — the "how fresh is
        # this picture" figure the snapshot endpoint reports.
        self.newest_position_ms: int | None = None
        # MMSIs changed since the last snapshot, so a persist only writes what
        # moved rather than rewriting the whole store.
        self._dirty_mmsis: set[str] = set()
        self._dirty = False
        # The Sea source ("online" / "offgrid") the held picture came from;
        # None until the first check after startup (see switch_source).
        self.source_mode: str | None = None
        # MMSI → the source that heard each vessel restored by load_snapshot
        # (None for snapshot rows older than the column), until the first
        # switch_source settles which of them may stay. A vessel heard live
        # again leaves this map: it is no longer a restored guess.
        self._restored_sources: dict[str, str | None] = {}

    def _mark_dirty(self, mmsi: str) -> None:
        self._dirty_mmsis.add(mmsi)
        self._dirty = True
        self._restored_sources.pop(mmsi, None)

    def _remember_static(self, mmsi: str, static_data: dict[str, str], heard_ms: int) -> None:
        """Record a vessel's static data in the durable directory."""
        self._static[mmsi] = static_data
        self._static_heard_ms[mmsi] = heard_ms
        self._dirty_static.add(mmsi)
        self._dirty = True
        overflow = len(self._static) - settings.sea_vessel_static_max
        if overflow > 0:
            # Rare (only past the cap), so a sort here is cheaper than keeping an ordered index.
            for oldest in sorted(self._static_heard_ms, key=self._static_heard_ms.__getitem__)[:overflow]:
                self._static.pop(oldest, None)
                self._static_heard_ms.pop(oldest, None)
                self._dirty_static.discard(oldest)

    # ── ingest ────────────────────────────────────────────────────────────────

    def ingest_envelope(self, envelope: dict[str, Any], received_ms: int | None = None) -> bool:
        """Store one AISStream-shaped envelope (``MessageType`` / ``Message`` / ``MetaData``).

        ``MetaData.source`` names who heard the vessel (an Open Waters source
        such as ``aishub``, or ``sdr`` off grid); it is kept on the record and
        in ``sea_vessel_cache`` because the upstream licences require each
        cached record to keep its source.

        Returns True only when the envelope carried a recognisable AIS record
        with an MMSI — that is the feed's liveness proof, so a well-formed JSON
        frame that says nothing about a vessel must not count.
        """
        if not isinstance(envelope, dict):
            return False
        message_type = _string_value(envelope.get("MessageType"))
        message_block = envelope.get("Message")
        message = message_block.get(message_type, {}) if isinstance(message_block, dict) else {}
        if not isinstance(message, dict):
            message = {}
        metadata = envelope.get("MetaData") or envelope.get("Metadata") or {}
        if not isinstance(metadata, dict):
            metadata = {}
        mmsi = _string_value(metadata.get("MMSI") or message.get("UserID") or message.get("UserId"))
        if not mmsi.isdigit() or not 5 <= len(mmsi) <= 10:
            return False
        received = received_ms if received_ms is not None else now_ms()

        if message_type in ("ShipStaticData", "StaticDataReport"):
            previous = self._static.get(mmsi, {})
            report_a = message.get("ReportA") if isinstance(message.get("ReportA"), dict) else {}
            report_b = message.get("ReportB") if isinstance(message.get("ReportB"), dict) else {}
            static_data = {
                "name": _string_value(metadata.get("ShipName") or message.get("Name") or report_a.get("Name"))
                or previous.get("name", ""),
                "type": _string_value(message.get("Type") or report_b.get("ShipType")) or previous.get("type", ""),
                "destination": _string_value(message.get("Destination")) or previous.get("destination", ""),
                "imo": _string_value(message.get("ImoNumber") or message.get("IMO")) or previous.get("imo", ""),
                "callsign": _string_value(message.get("CallSign") or report_b.get("CallSign"))
                or previous.get("callsign", ""),
            }
            self._remember_static(mmsi, static_data, received)
            self._merge_static_into_live(mmsi, static_data)

        latitude = _number_value(metadata.get("latitude", metadata.get("Latitude", message.get("Latitude"))))
        longitude = _number_value(metadata.get("longitude", metadata.get("Longitude", message.get("Longitude"))))
        # AIS uses 91/181 for "position not available". A positionless but
        # well-formed record (static data) is still the feed delivering AIS
        # traffic, so it counts as liveness.
        if latitude is None or longitude is None or abs(latitude) > 90 or abs(longitude) > 180:
            return True

        static_data = self._static.get(mmsi, {})
        position_ms = parse_ais_timestamp_ms(metadata.get("time_utc", metadata.get("TimeUtc")))
        type_label, family = classify_ship_type(message.get("Type") or static_data.get("type"))
        heard_name = _string_value(metadata.get("ShipName") or message.get("Name"))
        # A source may name a message in its metadata; keep the directory in
        # step so the name is there when the vessel is next heard off grid.
        if heard_name and heard_name != static_data.get("name"):
            static_data = {**dict.fromkeys(_STATIC_FIELDS, ""), **static_data, "name": heard_name}
            self._remember_static(mmsi, static_data, received)
        name = heard_name or static_data.get("name", "")
        nav_status = _number_value(message.get("NavigationalStatus"))
        record: dict[str, Any] = {
            "mmsi": mmsi,
            "name": name or f"MMSI {mmsi}",
            "imo": static_data.get("imo", ""),
            "callsign": static_data.get("callsign", ""),
            "type": _string_value(message.get("Type") or static_data.get("type")),
            "typeLabel": type_label,
            "family": family,
            "destination": _string_value(message.get("Destination")) or static_data.get("destination", ""),
            "lat": latitude,
            "lon": longitude,
            "sog": _normalized_sog(message.get("Sog", message.get("SOG"))),
            "cog": _normalized_cog(message.get("Cog", message.get("COG"))),
            "heading": _normalized_heading(message.get("TrueHeading", message.get("Heading"))),
            "navStatus": int(nav_status) if nav_status is not None else None,
            "source": _string_value(metadata.get("source")) or None,
            "lastPositionMs": position_ms,
            "lastPositionUtc": _iso_utc(position_ms),
            "_updatedAt": received,
        }
        self._vessels[mmsi] = record
        if self.newest_position_ms is None or position_ms > self.newest_position_ms:
            self.newest_position_ms = position_ms
        self._append_track_sample(mmsi, latitude, longitude, position_ms // 1000)
        self._mark_dirty(mmsi)
        # Expiry is swept by the reader's watchdog tick, not here: a full pass
        # over tens of thousands of vessels on every message (hundreds a second
        # worldwide) starved the event loop and dropped the WebSocket. Only the
        # hard cap is enforced inline, and only once it is actually exceeded.
        if len(self._vessels) > settings.sea_ais_cache_max:
            self.prune(received)
        return True

    def _merge_static_into_live(self, mmsi: str, static_data: dict[str, str]) -> None:
        existing = self._vessels.get(mmsi)
        if not existing:
            return
        if static_data["name"] and (not existing["name"] or existing["name"] == f"MMSI {mmsi}"):
            existing["name"] = static_data["name"]
        if static_data["type"] and not existing["type"]:
            existing["type"] = static_data["type"]
            existing["typeLabel"], existing["family"] = classify_ship_type(static_data["type"])
        for field in ("destination", "imo", "callsign"):
            if static_data[field] and not existing[field]:
                existing[field] = static_data[field]
        self._mark_dirty(mmsi)

    def _append_track_sample(self, mmsi: str, latitude: float, longitude: float, epoch_s: int) -> None:
        track = self._tracks.get(mmsi)
        if track is None:
            track = deque(maxlen=settings.sea_ais_track_samples)
            self._tracks[mmsi] = track
        if track:
            last_lat, last_lon, last_epoch = track[-1]
            if epoch_s - last_epoch < settings.sea_ais_track_min_gap_s:
                return
            if _approx_meters_between(last_lat, last_lon, latitude, longitude) < settings.sea_ais_track_min_move_m:
                return
        track.append((latitude, longitude, epoch_s))

    # ── eviction ──────────────────────────────────────────────────────────────

    def prune(self, current_ms: int | None = None) -> int:
        """Drop vessels outside the retention window, then enforce the size cap.

        Returns the number of vessels removed.
        """
        current = current_ms if current_ms is not None else now_ms()
        cutoff = current - settings.sea_ais_stale_ms
        expired = [mmsi for mmsi, row in self._vessels.items() if row["_updatedAt"] < cutoff]
        for mmsi in expired:
            self._forget(mmsi)
        overflow = len(self._vessels) - settings.sea_ais_cache_max
        if overflow > 0:
            oldest = sorted(self._vessels.items(), key=lambda item: item[1]["_updatedAt"])[:overflow]
            for mmsi, _row in oldest:
                self._forget(mmsi)
            expired.extend(mmsi for mmsi, _row in oldest)
        if expired:
            self._dirty = True
        return len(expired)

    def _forget(self, mmsi: str) -> None:
        # The vessel's static data stays in the directory: it names the ship
        # when it is next heard.
        self._vessels.pop(mmsi, None)
        self._tracks.pop(mmsi, None)
        self._dirty_mmsis.discard(mmsi)

    def clear(self) -> None:
        """Forget the live picture (tests, and a source switch).

        The static directory is kept: a ship's name is true whichever source
        heard it, so names learned online label the same ships off grid.
        """
        self._vessels.clear()
        self._tracks.clear()
        self._restored_sources.clear()
        self.newest_position_ms = None
        self._dirty_mmsis.clear()
        self._dirty = True

    async def switch_source(self, mode: str) -> bool:
        """Record the active Sea source, dropping everything when it changes.

        Online (AISStream) and off-grid (SDR decode) vessels share this one
        store, so without a reset the picture from the source just switched
        away from lingers for the whole 30-minute retention window and passes
        for live traffic from the new one. A change therefore empties the store
        AND the ``sea_vessel_cache`` snapshot, so a restart can't warm it back.
        The first call after startup keeps the warm start, but only the vessels
        the snapshot says this same source heard (see
        ``_drop_restored_from_other_sources``). Returns whether anything was
        dropped.
        """
        previous = self.source_mode
        self.source_mode = mode
        if previous is None:
            return await self._drop_restored_from_other_sources(mode)
        if previous == mode:
            return False
        self.clear()
        async with AsyncSessionLocal() as db:
            await db.execute(delete(SeaVesselCache))
            await db.commit()
        logger.info("Sea: source switched %s -> %s — vessel picture cleared", previous, mode)
        return True

    async def _drop_restored_from_other_sources(self, mode: str) -> bool:
        """Drop the warm-started vessels another source heard, here and on disk.

        The snapshot outlives the process, so Sea can start in a different mode
        from the one that wrote it (switched while the container was down, or a
        snapshot from before rows recorded their source). Without this, an
        off-grid Sea would serve the last AISStream picture for the whole
        retention window as if its radio had heard it. Rows with no recorded
        source are dropped too: costing one warm start beats showing a feed
        that isn't there.
        """
        foreign = [mmsi for mmsi, source in self._restored_sources.items() if source != mode]
        self._restored_sources.clear()
        if not foreign:
            return False
        for mmsi in foreign:
            self._vessels.pop(mmsi, None)
            self._tracks.pop(mmsi, None)
        self.newest_position_ms = max(
            (
                record["lastPositionMs"]
                for record in self._vessels.values()
                if isinstance(record.get("lastPositionMs"), int)
            ),
            default=None,
        )
        async with AsyncSessionLocal() as db:
            await db.execute(
                delete(SeaVesselCache).where(
                    or_(SeaVesselCache.source_mode.is_(None), SeaVesselCache.source_mode != mode)
                )
            )
            await db.commit()
        logger.info(
            "Sea: dropped %d restored vessels another source heard — showing %s vessels only", len(foreign), mode
        )
        return True

    # ── reads ─────────────────────────────────────────────────────────────────

    def __len__(self) -> int:
        return len(self._vessels)

    def vessels(
        self,
        max_rows: int,
        bbox: tuple[float, float, float, float] | None = None,
    ) -> list[dict[str, Any]]:
        """Return up to ``max_rows`` vessel records, newest position first.

        ``bbox`` is ``(south, west, north, east)`` in degrees; a box that crosses
        the antimeridian (west > east) is honoured.
        """
        rows: list[dict[str, Any]] = []
        for row in self._vessels.values():
            if bbox is not None and not _inside_bbox(row["lat"], row["lon"], bbox):
                continue
            rows.append(row)
        rows.sort(key=lambda row: row["_updatedAt"], reverse=True)
        return [_public_record(row) for row in rows[:max_rows]]

    def get(self, mmsi: str) -> dict[str, Any] | None:
        """One vessel's public record, or None when it is not in the store."""
        row = self._vessels.get(mmsi)
        return _public_record(row) if row else None

    def track(self, mmsi: str) -> list[dict[str, float | int]]:
        """A vessel's recent path, oldest first, as ``{lat, lon, t}`` (``t`` = epoch s)."""
        return [{"lat": lat, "lon": lon, "t": epoch} for lat, lon, epoch in self._tracks.get(mmsi, ())]

    # ── persistence ───────────────────────────────────────────────────────────

    async def persist_snapshot(self, force: bool = False) -> int:
        """Write the vessels changed since the last snapshot to ``sea_vessel_cache``.

        Incremental and chunked on purpose: a worldwide feed holds tens of
        thousands of vessels, and rewriting them all in one transaction locked
        SQLite for seconds and blocked every other writer. Only dirty MMSIs are
        upserted (``force`` writes everything), in chunks each committed on its
        own with the event loop yielded between them; rows outside the retention
        window are deleted afterwards. Static data heard since the last snapshot
        is upserted into ``sea_vessel_static`` the same way (``force`` doesn't
        rewrite the whole directory — it is kept current incrementally). Returns
        the number of vessel rows written.
        """
        if not self._dirty and not force:
            return 0
        mmsis = list(self._vessels) if force else [mmsi for mmsi in self._dirty_mmsis if mmsi in self._vessels]
        static_mmsis = [mmsi for mmsi in self._dirty_static if mmsi in self._static]
        self._dirty_mmsis.clear()
        self._dirty_static.clear()
        self._dirty = False
        written = 0
        current = now_ms()
        cutoff = current - settings.sea_ais_stale_ms
        async with AsyncSessionLocal() as db:
            for start in range(0, len(mmsis), _PERSIST_CHUNK):
                rows = []
                for mmsi in mmsis[start : start + _PERSIST_CHUNK]:
                    row = self._vessels.get(mmsi)
                    if row is None:
                        continue
                    rows.append(
                        {
                            "mmsi": mmsi,
                            "payload": json.dumps(_public_record(row)),
                            "track": json.dumps([list(sample) for sample in self._tracks.get(mmsi, ())]),
                            "updated_at": row["_updatedAt"],
                            "source_mode": self.source_mode,
                            "source": row.get("source"),
                        }
                    )
                if not rows:
                    continue
                statement = sqlite_insert(SeaVesselCache).values(rows)
                await db.execute(
                    statement.on_conflict_do_update(
                        index_elements=[SeaVesselCache.mmsi],
                        set_={
                            "payload": statement.excluded.payload,
                            "track": statement.excluded.track,
                            "updated_at": statement.excluded.updated_at,
                            "source_mode": statement.excluded.source_mode,
                            "source": statement.excluded.source,
                        },
                    )
                )
                await db.commit()
                written += len(rows)
                # Let the WebSocket reader run between chunks.
                await asyncio.sleep(0)
            await db.execute(delete(SeaVesselCache).where(SeaVesselCache.updated_at < cutoff))
            await db.commit()
            await self._persist_static(db, static_mmsis, current)
        return written

    async def _persist_static(self, db, mmsis: list[str], current_ms: int) -> None:
        """Upsert the given directory entries, then drop rows past their retention."""
        for start in range(0, len(mmsis), _PERSIST_CHUNK):
            rows = [
                {
                    "mmsi": mmsi,
                    "name": self._static[mmsi].get("name", ""),
                    "callsign": self._static[mmsi].get("callsign", ""),
                    "imo": self._static[mmsi].get("imo", ""),
                    "ship_type": self._static[mmsi].get("type", ""),
                    "updated_at": self._static_heard_ms[mmsi],
                }
                for mmsi in mmsis[start : start + _PERSIST_CHUNK]
            ]
            statement = sqlite_insert(SeaVesselStatic).values(rows)
            await db.execute(
                statement.on_conflict_do_update(
                    index_elements=[SeaVesselStatic.mmsi],
                    set_={
                        column: statement.excluded[column]
                        for column in ("name", "callsign", "imo", "ship_type", "updated_at")
                    },
                )
            )
            await db.commit()
            await asyncio.sleep(0)
        await db.execute(
            delete(SeaVesselStatic).where(
                SeaVesselStatic.updated_at < current_ms - settings.sea_vessel_static_retention_ms
            )
        )
        await db.commit()

    async def load_snapshot(self, current_ms: int | None = None) -> int:
        """Warm the empty store from ``sea_vessel_cache``; returns vessels loaded.

        Only rows still inside the retention window are restored, and the store
        is left dirty=False so a persist immediately afterwards is a no-op. Each
        row's source is remembered so the first ``switch_source`` can drop the
        ones another feed heard. The
        static directory is reloaded from ``sea_vessel_static`` first (newest
        ``sea_vessel_static_max`` rows inside its retention).
        """
        current = current_ms if current_ms is not None else now_ms()
        cutoff = current - settings.sea_ais_stale_ms
        loaded = 0
        async with AsyncSessionLocal() as db:
            static_rows = await db.execute(
                select(SeaVesselStatic)
                .where(SeaVesselStatic.updated_at >= current - settings.sea_vessel_static_retention_ms)
                .order_by(SeaVesselStatic.updated_at.desc())
                .limit(settings.sea_vessel_static_max)
            )
            for known in static_rows.scalars().all():
                self._static[known.mmsi] = {
                    "name": known.name,
                    "type": known.ship_type,
                    "destination": "",
                    "imo": known.imo,
                    "callsign": known.callsign,
                }
                self._static_heard_ms[known.mmsi] = known.updated_at
            result = await db.execute(select(SeaVesselCache).where(SeaVesselCache.updated_at >= cutoff))
            for cached in result.scalars().all():
                try:
                    record = json.loads(cached.payload)
                except (json.JSONDecodeError, TypeError):
                    continue
                if not isinstance(record, dict) or record.get("mmsi") != cached.mmsi:
                    continue
                # A corrupt track is not a reason to lose the vessel itself.
                try:
                    samples = json.loads(cached.track)
                except (json.JSONDecodeError, TypeError):
                    samples = []
                record["_updatedAt"] = cached.updated_at
                self._vessels[cached.mmsi] = record
                track: deque[tuple[float, float, int]] = deque(maxlen=settings.sea_ais_track_samples)
                for sample in samples if isinstance(samples, list) else []:
                    if isinstance(sample, list) and len(sample) == 3:
                        track.append((float(sample[0]), float(sample[1]), int(sample[2])))
                self._tracks[cached.mmsi] = track
                position_ms = record.get("lastPositionMs")
                if isinstance(position_ms, int) and (
                    self.newest_position_ms is None or position_ms > self.newest_position_ms
                ):
                    self.newest_position_ms = position_ms
                loaded += 1
                # A vessel snapshotted before its name was heard is named from the directory.
                if cached.mmsi in self._static:
                    self._merge_static_into_live(cached.mmsi, self._static[cached.mmsi])
                # After the merge, which marks the vessel dirty (and so live).
                self._restored_sources[cached.mmsi] = cached.source_mode
        self._dirty = False
        return loaded


def _inside_bbox(lat: float, lon: float, bbox: tuple[float, float, float, float]) -> bool:
    south, west, north, east = bbox
    if lat < south or lat > north:
        return False
    if west <= east:
        return west <= lon <= east
    # Antimeridian-crossing box: inside if east of `west` OR west of `east`.
    return lon >= west or lon <= east


def _public_record(row: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in row.items() if not key.startswith("_")}


# Process-wide store shared by the online reader, the off-grid decoder and the Sea router.
store = AisVesselStore()
