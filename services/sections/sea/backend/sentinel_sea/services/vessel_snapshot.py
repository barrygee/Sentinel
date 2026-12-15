"""Sea's vessel snapshot: the read behind the map's vessel feed.

`GET /api/sea/vessels` and `/api/sea/status` report the AIS decoder's state
through `feed_status`; the rows come from one store query, newest position
first.
"""

from __future__ import annotations

from backend.cache import now_ms
from backend.config import settings as app_settings
from backend.platform.bus import bus

from sentinel_sea.services import ais_store

Bbox = tuple[float, float, float, float]
"""``(south, west, north, east)`` in degrees; west > east crosses the antimeridian."""


def parse_bbox(raw: str | None) -> Bbox | None:
    """Parse ``south,west,north,east`` degrees; None when empty, `ValueError` when malformed."""
    if raw is None or raw.strip() == "":
        return None
    parts = raw.split(",")
    if len(parts) != 4:
        raise ValueError("bbox must be south,west,north,east")
    try:
        south, west, north, east = (float(part) for part in parts)
    except ValueError as exc:
        raise ValueError("bbox values must be numbers") from exc
    if not (-90 <= south <= north <= 90) or abs(west) > 180 or abs(east) > 180:
        raise ValueError("bbox out of range")
    return south, west, north, east


async def feed_status() -> dict[str, object]:
    """The state of Sea's only source, the SDR AIS decode bridge.

    The statuses are chosen for what the operator can DO about them:

      * ``no-source``  — no radio picked yet: nothing can ever arrive (actionable)
      * ``down``       — bridge running but the decoder isn't connected
      * ``stale``      — decoding, but the radio has been moved off 162 MHz, so
                         only silence is reaching Direwolf until it retunes
      * ``live``       — on channel with the decoder attached

    The retune case is deliberately not ``live``: the vessel picture is going
    stale either way, and calling it live would hide the one fault the operator
    can actually see and fix.

    Reads the bridge's state over the bus (``hub.decode.ais.status``, B3)
    rather than importing ``radio_hub.services.sdr_decode`` directly, so Sea never reads
    the decode bridge in-process.
    """
    bridge_state = await bus.request("hub.decode.ais.status", {})
    running = bool(bridge_state["running"])
    on_channel = bool(bridge_state["on_channel"])
    decoder_reachable = bool(bridge_state["decoder_reachable"])
    if not running:
        status, error = "no-source", "No off-grid AIS receiver selected"
    elif not decoder_reachable:
        status, error = "down", "The AIS decoder container is not connected"
    elif not on_channel:
        status, error = "stale", "The radio has been tuned away from the AIS channels"
    else:
        status, error = "live", None
    newest_position_ms = ais_store.store.newest_position_ms
    return {
        "status": status,
        "error": error,
        "lastMessageAt": newest_position_ms,
        "silentForMs": (now_ms() - newest_position_ms) if newest_position_ms is not None else None,
        "retentionMs": app_settings.sea_ais_stale_ms,
        "newestPositionAt": newest_position_ms,
        "vesselCount": len(ais_store.store),
        # Diagnostics for the decoder README's troubleshooting steps.
        "decoderReachable": decoder_reachable,
        "onChannel": on_channel,
        "channelAHz": bridge_state["channel_a_hz"],
        "channelBHz": bridge_state["channel_b_hz"],
    }


async def vessel_snapshot(max_rows: int, bbox: Bbox | None) -> tuple[list[dict[str, object]], dict[str, object]]:
    """The vessels inside `bbox` (everywhere when None), at most `max_rows`, plus the feed's status."""
    return ais_store.store.vessels(max_rows, bbox), await feed_status()
