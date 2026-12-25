"""The live stream: what is heard, as it is heard."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.live.broadcaster import TooManyStreamsError


def create_live_router(container: MeshcoreContainer) -> APIRouter:
    """Build the Server-Sent Events route."""
    router = APIRouter()

    @router.get("/live/stream", response_class=StreamingResponse)
    async def live_stream() -> StreamingResponse:
        """Server-Sent Events: ``packet`` (as in ``GET /packets``) and ``node`` (as in ``GET /nodes``).

        A ``packet`` event is one hearing, so a packet comes again, with the
        same hash, for each observer that hears it. Nothing is replayed: on
        every (re)connection, read ``GET /packets`` for what was missed.
        """
        try:
            frames = container.live.open()
        except TooManyStreamsError as exc:
            raise HTTPException(status_code=503, detail="too many live maps are open") from exc
        return StreamingResponse(
            frames,
            media_type="text/event-stream",
            # A proxy must pass each event straight on.
            headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
        )

    return router
