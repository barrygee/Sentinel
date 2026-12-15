"""
Sea domain router — live AIS vessel tracking.

Endpoints:
  GET    /api/sea/vessels                 — Vessel snapshot the Sea map polls (optional bbox / max_rows)
  GET    /api/sea/vessels/{mmsi}/track    — One vessel's recent path (accumulated since it was first heard)
  GET    /api/sea/status                  — The AIS decoder's status

The vessel picture is owned by :mod:`sentinel_sea.services.ais_store` and fed by
the operator's own radio: the SDR AIS decode bridge, via
:mod:`sentinel_sea.services.ais_decode`. There is no other source (ADR 0011).
This router only reads the store.
"""

from __future__ import annotations

import re

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse

# ais_decode is imported for its side effect (B2): it registers the
# decode.ais.* bus subscriber that upserts AIS events into ais_store, at
# module-import time so it is in place even in tests, which skip the app
# lifespan. This router never calls ais_decode directly — it only reads ais_store.
from sentinel_sea.services import (
    ais_decode,  # noqa: F401
    ais_store,
    vessel_snapshot,
)

router = APIRouter(prefix="/api/sea", tags=["sea"])

_MMSI_PATTERN = re.compile(r"^\d{5,10}$")
_DEFAULT_MAX_ROWS = 12_000


def _parse_bbox(raw: str | None) -> vessel_snapshot.Bbox | None:
    """Parse ``south,west,north,east`` degrees; 400 on anything malformed."""
    try:
        return vessel_snapshot.parse_bbox(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def _status_headers(feed: dict[str, object]) -> dict[str, str]:
    """Cache headers labelling the picture LIVE or STALE for the feed's status."""
    cache_state = "LIVE" if feed["status"] == "live" else "STALE"
    return {"X-Cache": cache_state, "Cache-Control": "no-store"}


@router.get("/vessels")
async def get_vessels(
    bbox: str | None = Query(default=None, description="south,west,north,east in degrees"),
    max_rows: int = Query(default=_DEFAULT_MAX_ROWS, ge=1, le=50_000),
):
    """Return the current vessel picture, newest position first.

    ``bbox`` limits the rows to the map viewport. The response always carries
    the feed status so the map can label cached vessels as STALE while the
    decoder is down or off channel, rather than silently drawing old data.
    """
    vessels, feed = await vessel_snapshot.vessel_snapshot(max_rows, _parse_bbox(bbox))
    return JSONResponse({"vessels": vessels, **feed}, headers=_status_headers(feed))


@router.get("/vessels/{mmsi}/track")
async def get_vessel_track(mmsi: str):
    """Return one vessel's recent path (oldest fix first) plus its current record.

    404 when the vessel is not in the store — it has never been heard, or it
    fell outside the retention window.
    """
    if not _MMSI_PATTERN.match(mmsi):
        raise HTTPException(status_code=400, detail="mmsi must be 5–10 digits")
    vessel = ais_store.store.get(mmsi)
    if vessel is None:
        raise HTTPException(status_code=404, detail="vessel not found")
    return JSONResponse(
        {"mmsi": mmsi, "vessel": vessel, "samples": ais_store.store.track(mmsi)},
        headers=_status_headers(await vessel_snapshot.feed_status()),
    )


@router.get("/status")
async def get_feed_status():
    """The AIS decoder's health: whether a receiver is set, decoding and on channel."""
    return JSONResponse(await vessel_snapshot.feed_status(), headers={"Cache-Control": "no-store"})
