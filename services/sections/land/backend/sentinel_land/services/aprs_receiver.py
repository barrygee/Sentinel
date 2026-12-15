"""Land's APRS receiver: keep the designated radio decoding, browser or not.

``land.aprsSdrRadioId`` names the radio the operator designated as the APRS
receiver (Settings › LAND › Off Grid APRS SDR). While one is designated it
should be decoding, whatever connectivity mode is stored; otherwise none should.
This module makes that so from the backend, at startup and whenever the setting
changes, by asking the radio hub to start or stop
(``hub.decode.aprs.{start,stop}``) — the twin of Sea's ``sea_ais_receiver``.

The hub persists which radio is actually decoding (``sdr.aprs_radio_id``); this
module only reads it, to know what to stop.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from backend.database import AsyncSessionLocal
from backend.platform.bus import bus
from backend.platform.settings_client import read_setting
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

# The Land setting whose change moves the receiver.
_TRIGGER_KEY = "aprsSdrRadioId"

# Reconciles run in the background, one at a time; held so they aren't garbage-collected.
_background: set[asyncio.Task] = set()
_reconcile_lock = asyncio.Lock()

# How long to wait for the radio hub to start or stop a decode. Generous, since
# reaching a dongle can take seconds, but bounded: a request the hub never
# answers (it is down, or the broker refused the subject) must fail, so the
# reconcile lock is released and the caller's retry runs, instead of hanging.
HUB_REQUEST_TIMEOUT_S = 30.0


def _radio_id(value: object) -> int | None:
    """A stored radio id, or None when unset (bools are not ids)."""
    return value if isinstance(value, int) and not isinstance(value, bool) else None


async def desired_receiver(db: AsyncSession) -> int | None:
    """The radio that should be decoding APRS now: the designated one, or None."""
    return _radio_id(await read_setting(db, "land", _TRIGGER_KEY, default=None))


async def reconcile(db: AsyncSession) -> dict[str, Any] | None:
    """Ask the hub to make APRS decode match :func:`desired_receiver`.

    Returns the hub's reply, or None when nothing needed doing. Starting the
    radio that is already decoding is a no-op on the hub, so a start is always
    sent while a receiver is wanted — which also recovers a decode whose
    previous start failed (an unreachable dongle).
    """
    wanted = await desired_receiver(db)
    if wanted is not None:
        reply = await bus.request(
            "hub.decode.aprs.start", {"radio_id": wanted, "db": db}, timeout=HUB_REQUEST_TIMEOUT_S
        )
        if not reply.get("ok"):
            logger.warning("Land: could not start APRS decode on radio %s: %s", wanted, reply.get("message"))
        return reply
    decoding = _radio_id(await read_setting(db, "sdr", "aprs_radio_id", default=None))
    if decoding is None:
        return None
    return await bus.request("hub.decode.aprs.stop", {"radio_id": decoding, "db": db}, timeout=HUB_REQUEST_TIMEOUT_S)


async def reconcile_now() -> bool:
    """Reconcile with a session of its own, never raising (startup and background use).

    Returns False when the reconcile itself failed (core's settings or the hub
    unreachable) — not when the hub answered that it couldn't start the radio.
    """
    async with _reconcile_lock:
        try:
            async with AsyncSessionLocal() as db:
                await reconcile(db)
        except Exception:
            logger.exception("Land: APRS receiver reconcile failed")
            return False
    return True


async def _on_settings_changed(payload: dict) -> None:
    if _TRIGGER_KEY not in payload.get("keys", ()):
        return
    # In the background: reaching a dongle can take seconds, and a settings
    # save (whose PUT awaits its subscribers) must not wait for it.
    task = asyncio.create_task(reconcile_now(), name="land-aprs-receiver-reconcile")
    _background.add(task)
    task.add_done_callback(_background.discard)


# Registered at import time, like every other subscriber (tests skip lifespan).
bus.subscribe("settings.changed.land", _on_settings_changed)
