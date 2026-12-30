"""The order every router is mounted in: a longer prefix must come before the shorter one it is inside.

Core's own order, and the rest of its app, are tested in the platform.
"""

from __future__ import annotations

from backend.core import (
    app_certificate,
    app_docs,
    app_mode,
    app_sections,
    notifications,
    registry_router,
)
from backend.core.app import create_core_app
from backend.routers import offline_map
from backend.routers import settings as settings_router
from sentinel_air import adsb_source_router as adsb_source
from sentinel_air import router as air
from sentinel_comms import router as comms
from sentinel_docs import router as docs
from sentinel_radio.routers import (
    decode,
    decoders,
    iq_captures,
    radio_control,
    radios,
)
from sentinel_sdr import router as sdr
from sentinel_sdr_manager_remote.routers import host_devices, host_wifi
from sentinel_sdr_manager_remote.routers import hosts as sdr_manager_remote_hosts
from sentinel_sea import router as sea
from sentinel_space import router as space
from tests.in_process_app import in_process_routers

SECTION_AND_HUB_ROUTERS = [
    air.router,
    adsb_source.router,
    space.router,
    comms.router,
    sea.router,
    sdr.router,
    radios.router,
    radio_control.router,
    decode.router,
    decoders.router,
    iq_captures.router,
    docs.router,
    sdr_manager_remote_hosts.router,
    host_devices.router,
    host_wifi.router,
]


def paths_of(router) -> list[str]:
    return [route.path for route in router.routes]


def test_the_in_process_app_keeps_the_original_route_order():
    assert in_process_routers() == [
        air.router,
        notifications.router,
        space.router,
        comms.router,
        sea.router,
        settings_router.router,
        radios.router,
        sdr.router,
        radio_control.router,
        decode.router,
        decoders.router,
        iq_captures.router,
        adsb_source.router,
        offline_map.router,
        app_sections.router,
        app_docs.router,
        app_mode.router,
        app_certificate.router,
        registry_router.router,
        docs.router,
        sdr_manager_remote_hosts.router,
        host_devices.router,
        host_wifi.router,
    ]


def test_serves_only_cores_routes_before_the_spa_catch_all():
    app = create_core_app()

    paths = [route.path for route in app.routes]
    assert paths[-1] == "/{full_path:path}"
    assert set(paths_of(settings_router.router)) <= set(paths)
    section_paths = {path for router in SECTION_AND_HUB_ROUTERS for path in paths_of(router)}
    assert not section_paths & set(paths)
