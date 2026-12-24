"""
Comms domain router — APRS stations heard by the SDR APRS decoder.

Endpoints:
  GET  /api/comms/aprs/stations      — Recent APRS traffic (stations, objects, messages)
  GET  /api/comms/repeaters          — UK amateur-radio repeater directory
  POST /api/comms/repeaters/refresh  — Download the current directory once and store it
  GET  /api/comms/repeaters/file     — The directory as an editable JSON document {stations: [...]}
  POST /api/comms/repeaters/file     — Replace the directory from an edited JSON document
  /api/comms/mesh/…                  — The MeshCore live map (``sentinel_meshcore``, ADR 0012)

The Comms map polls the stations snapshot to plot received APRS traffic. It comes
from the operator's own receivers: the APRS decode ingest path (see the SDR
router's ``/api/sdr/aprs/ingest``) and a KISS TNC
(:mod:`sentinel_comms.services.aprs_kiss`), both stored by
:mod:`sentinel_comms.services.aprs_store`. The live waterfall panels use the
existing per-radio decode WebSocket instead.
"""

from backend.cache import now_ms
from backend.database import get_db
from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_comms.services import aprs_store, mesh, repeaters
from sentinel_comms.services.aprs_kiss import feed as aprs_kiss_feed

router = APIRouter(prefix="/api/comms", tags=["comms"])


@router.get("/aprs/stations")
async def list_aprs_stations():
    """Return the APRS traffic heard within the TTL window.

    ``stations`` is the latest fix for every station, with the weather and
    telemetry it last reported; ``objects`` the live objects and items
    (events, nets, landmarks); ``messages`` the messages and bulletins heard.
    Each is ordered most-recently-heard first, so the map can style or
    prioritise fresh traffic. Expired traffic is excluded (and swept by the
    cleanup loop), so a poller always sees the current picture. ``kiss`` says how
    the KISS TNC connection is doing.
    """
    return JSONResponse(
        {
            **await aprs_store.get_snapshot(now_ms()),
            "kiss": aprs_kiss_feed.snapshot(),
        }
    )


@router.get("/repeaters")
async def list_repeaters(db: AsyncSession = Depends(get_db)):
    """Return the UK amateur-radio repeater directory, one station per callsign.

    The list the operator last stored (``X-Cache: HIT``), else the snapshot
    shipped with the backend (``BUNDLED``). Never fetched from the internet.
    """
    try:
        payload, cache_state = await repeaters.get_repeaters(db)
    except repeaters.RepeaterDataUnavailable as exc:
        raise HTTPException(status_code=503, detail="repeater directory unavailable") from exc
    return JSONResponse(payload, headers={"X-Cache": cache_state, "Cache-Control": "no-store"})


@router.post("/repeaters/refresh")
async def refresh_repeaters(db: AsyncSession = Depends(get_db)):
    """Download the register from ukrepeater.net once and serve it from now on.

    Only for an update the operator asks for; nothing calls it in the
    background. Returns the station count and the fetch time (unix ms). If the
    download fails the answer is 502 and the list served so far is kept.
    """
    try:
        station_count, fetched_at = await repeaters.refresh_repeaters(db)
    except repeaters.RepeaterUpdateFailed as exc:
        raise HTTPException(
            status_code=502,
            detail="Couldn't get the list from ukrepeater.net. Your current list is unchanged",
        ) from exc
    return JSONResponse({"status": "ok", "stations": station_count, "fetchedAt": fetched_at})


@router.get("/repeaters/file")
async def get_repeaters_file(db: AsyncSession = Depends(get_db)):
    """The directory as the JSON document Settings › COMMS › REPEATERS edits — the
    same shape as the bundled ``backend/data/uk_repeaters.json``."""
    try:
        payload, _cache_state = await repeaters.get_repeaters(db)
    except repeaters.RepeaterDataUnavailable as exc:
        raise HTTPException(status_code=503, detail="repeater directory unavailable") from exc
    return JSONResponse({"stations": payload["stations"]})


@router.post("/repeaters/file")
async def set_repeaters_file(body: dict = Body(...), db: AsyncSession = Depends(get_db)):
    """Replace the directory from an edited ``{stations: [...]}`` document.

    Validated whole — every station needs a callsign, a UK position and at least
    one channel with a band and both frequencies — and refused with the first
    problem named, so a typo never half-applies. The upload is served until it
    is replaced.
    """
    if not isinstance(body, dict) or not isinstance(body.get("stations"), list):
        raise HTTPException(status_code=400, detail="Body must be a JSON object with a stations array")
    try:
        count = await repeaters.replace_repeaters(db, body["stations"])
    except repeaters.RepeaterDataInvalid as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return JSONResponse({"status": "ok", "stations": count})


# The MeshCore live map's own API, built by the self-contained package around COMMS's container.
router.include_router(mesh.router, prefix="/mesh")
