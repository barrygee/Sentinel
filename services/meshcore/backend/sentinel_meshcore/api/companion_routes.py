"""Setting up the companion radio: finding it over Bluetooth, and saving its PIN."""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from sentinel_meshcore.config import is_bluetooth_pin
from sentinel_meshcore.container import MeshcoreContainer, NoBluetoothRadioError
from sentinel_meshcore.sources.bluetooth import BluetoothUnavailableError, find_radios


class NearbyRadioResponse(BaseModel):
    """A companion radio in range."""

    address: str
    name: str
    rssi: int = Field(description="Signal strength in dBm")


class BluetoothScanResponse(BaseModel):
    """The companion radios found, strongest first. One already connected to something isn't among them."""

    radios: list[NearbyRadioResponse]


class RadioPinRequest(BaseModel):
    """The radio's Bluetooth PIN; empty clears the saved one."""

    pin: str = Field(max_length=6)

    @field_validator("pin")
    @classmethod
    def _check_pin(cls, value: str) -> str:
        if value and not is_bluetooth_pin(value):
            raise ValueError("a Bluetooth PIN is six digits")
        return value


def create_companion_router(container: MeshcoreContainer) -> APIRouter:
    """The companion radio's part of the API."""
    router = APIRouter(prefix="/companion")
    # The radio in this computer does one scan at a time.
    scanning = asyncio.Lock()

    @router.post("/scan", response_model=BluetoothScanResponse)
    async def scan_for_radios() -> BluetoothScanResponse:
        """Look for companion radios over Bluetooth, for a few seconds."""
        if scanning.locked():
            raise HTTPException(status_code=409, detail="a scan is already running")
        async with scanning:
            try:
                radios = await find_radios()
            except BluetoothUnavailableError as exc:
                raise HTTPException(status_code=503, detail=str(exc)) from exc
        return BluetoothScanResponse(
            radios=[NearbyRadioResponse(address=radio.address, name=radio.name, rssi=radio.rssi) for radio in radios]
        )

    @router.put("/pin", status_code=204)
    async def save_radio_pin(body: RadioPinRequest) -> None:
        """Save the configured Bluetooth radio's PIN, and connect again with it."""
        try:
            await container.save_radio_pin(body.pin)
        except NoBluetoothRadioError as exc:
            raise HTTPException(status_code=404, detail="no Bluetooth radio is set") from exc

    return router
