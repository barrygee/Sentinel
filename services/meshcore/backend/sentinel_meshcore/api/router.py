"""The MeshCore live map's HTTP API.

The router carries no prefix of its own: Sentinel mounts it under
``/api/comms/mesh`` and the standalone app under ``/api/mesh``, and the
frontend package is given that base URL.

Endpoints (relative to the mount):
  GET /status — whether any source is set, each source's state, and why a
                configuration was refused
"""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel, Field

from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.status import SourceKind, SourceState


class SourceStatusResponse(BaseModel):
    """One source's state."""

    id: str
    kind: SourceKind
    label: str
    state: SourceState
    error: str | None = None


class MeshStatusResponse(BaseModel):
    """What the map needs to say whether, and how, it is hearing the mesh."""

    configured: bool = Field(description="True when a companion or an enabled broker is set")
    config_error: str | None = Field(default=None, serialization_alias="configError")
    sources: list[SourceStatusResponse]


def create_meshcore_router(container: MeshcoreContainer) -> APIRouter:
    """Build the API for ``container``; the host decides where to mount it."""
    router = APIRouter(tags=["meshcore"])

    @router.get("/status", response_model=MeshStatusResponse, response_model_by_alias=True)
    async def mesh_status() -> MeshStatusResponse:
        """Whether the map has a source, and how each source is doing."""
        return MeshStatusResponse(
            configured=container.config.has_source,
            config_error=container.config_error,
            sources=[
                SourceStatusResponse(
                    id=status.source_id, kind=status.kind, label=status.label, state=status.state, error=status.error
                )
                for status in container.source_statuses()
            ],
        )

    return router
