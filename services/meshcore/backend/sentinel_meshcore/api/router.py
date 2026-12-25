"""The MeshCore live map's HTTP API.

The router carries no prefix of its own: Sentinel mounts it under
``/api/comms/mesh`` and the standalone app under ``/api/mesh``, and the
frontend package is given that base URL.

Endpoints (relative to the mount):
  GET /status — whether any source is set, each source's state, and why a
                configuration was refused
  PUT /brokers/{broker_id}/password — save or clear an MQTT broker's password
                (write-only: the status says only whether one is set)
  POST /companion/scan, PUT /companion/pin — finding and pairing the companion
                radio (:mod:`sentinel_meshcore.api.companion_routes`)
  GET /nodes, GET /links — what is on the map (:mod:`sentinel_meshcore.api.map_routes`)
  GET /packets, GET /packets/{hash}, GET /messages — the log (:mod:`sentinel_meshcore.api.log_routes`)
  GET /sending, PUT /sending/login, POST /sending/sign-in, POST /messages — sending through the companion
                radio, behind a PIN (:mod:`sentinel_meshcore.api.sending_routes`)
  GET /live/stream — packets and nodes as they are heard (:mod:`sentinel_meshcore.api.live_routes`)
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Path
from pydantic import BaseModel, Field

from sentinel_meshcore.api.companion_routes import create_companion_router
from sentinel_meshcore.api.live_routes import create_live_router
from sentinel_meshcore.api.log_routes import create_log_router
from sentinel_meshcore.api.map_routes import create_map_router
from sentinel_meshcore.api.sending_routes import create_sending_router
from sentinel_meshcore.container import MeshcoreContainer, UnknownBrokerError
from sentinel_meshcore.sources.bluetooth import PinEntry, pin_entry
from sentinel_meshcore.status import SourceKind, SourceState


class SourceStatusResponse(BaseModel):
    """One source's state."""

    id: str
    kind: SourceKind
    label: str
    state: SourceState
    error: str | None = None
    packets: int = Field(description="Valid packets heard since it was started")
    last_packet_at: int | None = Field(serialization_alias="lastPacketAt", description="Unix milliseconds")
    next_attempt_at: int | None = Field(
        serialization_alias="nextAttemptAt", description="When a dropped connection is retried, Unix milliseconds"
    )
    password_set: bool = Field(
        serialization_alias="passwordSet", description="A password, or the radio's PIN, is saved"
    )


class BrokerPasswordRequest(BaseModel):
    """A broker's password; empty clears the saved one."""

    password: str = Field(max_length=255)


class MeshStatusResponse(BaseModel):
    """What the map needs to say whether, and how, it is hearing the mesh."""

    configured: bool = Field(description="True when a companion or broker is set and enabled")
    config_error: str | None = Field(default=None, serialization_alias="configError")
    bluetooth_pin_entry: PinEntry = Field(
        serialization_alias="bluetoothPinEntry",
        description="Where a radio's Bluetooth PIN is typed: here, or in the operating system's own window",
    )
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
            bluetooth_pin_entry=pin_entry(),
            sources=[
                SourceStatusResponse(
                    id=status.source_id,
                    kind=status.kind,
                    label=status.label,
                    state=status.state,
                    error=status.error,
                    packets=status.packets,
                    last_packet_at=status.last_packet_at_ms,
                    next_attempt_at=status.next_attempt_at_ms,
                    password_set=status.password_set,
                )
                for status in container.source_statuses()
            ],
        )

    @router.put("/brokers/{broker_id}/password", status_code=204)
    async def save_broker_password(
        body: BrokerPasswordRequest, broker_id: str = Path(max_length=64, pattern=r"^[A-Za-z0-9_\-]+$")
    ) -> None:
        """Save the password for a configured broker, and reconnect with it."""
        try:
            await container.save_broker_password(broker_id, body.password)
        except UnknownBrokerError as exc:
            raise HTTPException(status_code=404, detail="no such broker") from exc

    router.include_router(create_companion_router(container))
    router.include_router(create_map_router(container))
    router.include_router(create_log_router(container))
    router.include_router(create_sending_router(container.sender))
    router.include_router(create_live_router(container))
    return router
