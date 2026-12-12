"""The main app's parts, each tagged with its component, and the factory that builds the app from them.

Moved here from `tests/in_process_app.py`, which now builds the test suite's
all-in-one app with this module and every component. Each part carries the
id of the component it belongs to (`sentinel_app.components`), or None for
core's own parts, which always run. Filtering keeps the order of what is
left, so lifecycle order and route-matching order never change.
"""

from __future__ import annotations

from backend.core import (
    app_certificate,
    app_docs,
    app_mode,
    app_sections,
    notifications,
    registry_router,
    settings_secrets,
)
from backend.core.app import CORE_LIFECYCLES, create_core_app
from backend.core.service_registry import registry
from backend.platform.lifecycle import ModuleLifecycle
from backend.platform.service_manifest import ServiceManifest
from backend.routers import offline_map
from backend.routers import settings as settings_router
from fastapi import APIRouter, FastAPI
from sentinel_air import adsb_source_router
from sentinel_air import module as air_module
from sentinel_air import router as air_router
from sentinel_docs import module as docs_module
from sentinel_docs import router as docs_router
from sentinel_land import module as land_module
from sentinel_land import router as land_router
from sentinel_radio import module as radio_module
from sentinel_radio.routers import decode as radio_decode_router
from sentinel_radio.routers import decoders as radio_decoders_router
from sentinel_radio.routers import iq_captures as radio_iq_captures_router
from sentinel_radio.routers import radio_control as radio_control_router
from sentinel_radio.routers import radios as radio_radios_router
from sentinel_sdr import module as sdr_module
from sentinel_sdr import router as sdr_router
from sentinel_sdr_manager_remote import module as sdr_manager_remote_module
from sentinel_sdr_manager_remote.routers import ROUTERS as SDR_MANAGER_REMOTE_ROUTERS
from sentinel_sea import module as sea_module
from sentinel_sea import router as sea_router
from sentinel_space import module as space_module
from sentinel_space import router as space_router

from sentinel_app.components import ALL_COMPONENTS, keep_selected

# Every module's lifecycle, tagged with its component, in the order the app
# runs them. The order is load-bearing — see backend/platform/lifecycle.py:
#   prepare: core (schema, migrations, settings seed) → sdr (frequency +
#            band-plan seed) → space (its tables, satellite radio backfill) → …
#   start:   bus (NATS, when configured) → core (config file sync, offline
#            maps) → radio hub (resumed APRS/AIS decode) → sdr-manager-remote
#            (host poller) → land → sea → air (squawk watcher; it asks the hub where the
#            receiver is)
#   stop:    the reverse.
# The docs service has no lifecycle.
TAGGED_LIFECYCLES: tuple[tuple[str | None, ModuleLifecycle], ...] = (
    *((None, core_lifecycle) for core_lifecycle in CORE_LIFECYCLES),
    ("sdr", sdr_module.lifecycle),
    ("space", space_module.lifecycle),
    ("radio", radio_module.lifecycle),
    ("sdr-manager-remote", sdr_manager_remote_module.lifecycle),
    ("land", land_module.lifecycle),
    ("sea", sea_module.lifecycle),
    ("air", air_module.lifecycle),
)

# Every hosted service's manifest, tagged with its component, in the order they are registered.
TAGGED_MANIFESTS: tuple[tuple[str, ServiceManifest], ...] = (
    ("air", air_module.manifest),
    ("space", space_module.manifest),
    ("sea", sea_module.manifest),
    ("land", land_module.manifest),
    ("sdr", sdr_module.manifest),
    ("radio", radio_module.manifest),
    ("docs", docs_module.manifest),
    ("sdr-manager-remote", sdr_manager_remote_module.manifest),
)


def tagged_routers() -> list[tuple[str | None, APIRouter]]:
    """Core's routers and every component's, tagged, in route-matching order.

    The order is load-bearing: the parity route-inventory golden pins it. The
    radio hub and the SDR section share the /api/sdr/ prefix, so their routers
    are interleaved in the order the single SDR router once registered them;
    under Docker the gateway's longest-prefix match keeps them apart.
    """
    return [
        ("air", air_router.router),
        # Core notifications keep their /api/air/messages paths (B5).
        (None, notifications.router),
        ("space", space_router.router),
        ("land", land_router.router),
        ("sea", sea_router.router),
        (None, settings_router.router),
        ("radio", radio_radios_router.router),
        ("sdr", sdr_router.router),
        ("radio", radio_control_router.router),
        ("radio", radio_decode_router.router),
        ("radio", radio_decoders_router.router),
        ("radio", radio_iq_captures_router.router),
        # Air's, despite sitting under /api/sdr/ (the SDR Manager dongle behind Off Grid ADS-B).
        ("air", adsb_source_router.router),
        (None, offline_map.router),
        (None, app_sections.router),
        (None, app_docs.router),
        (None, app_mode.router),
        (None, app_certificate.router),
        (None, registry_router.router),
        (None, settings_secrets.router),
        # The in-app documentation (its own `docs` service under Docker).
        ("docs", docs_router.router),
        # The remote SDR hosts (its own `sdr-manager-remote` service under Docker).
        *(("sdr-manager-remote", remote_router) for remote_router in SDR_MANAGER_REMOTE_ROUTERS),
    ]


def lifecycles_for(components: frozenset[str]) -> tuple[ModuleLifecycle, ...]:
    """Core's lifecycles and the chosen components', in the order the app runs them."""
    return tuple(keep_selected(TAGGED_LIFECYCLES, components))


def manifests_for(components: frozenset[str]) -> tuple[ServiceManifest, ...]:
    """The chosen components' manifests, in the order they are registered."""
    return tuple(keep_selected(TAGGED_MANIFESTS, components))


def routers_for(components: frozenset[str]) -> list[APIRouter]:
    """Core's routers and the chosen components', in route-matching order."""
    return keep_selected(tagged_routers(), components)


def create_sentinel_app(components: frozenset[str]) -> FastAPI:
    """Build core plus the chosen components as one app, and register their services with the registry.

    Registered before returning, so the sections are listed before the first
    request (the tests skip the lifespan). `serve_section_remotes` is on
    because this one process serves every section's UI remote itself, except
    those of the components left out: a shell that loaded one would show a
    section whose API isn't there.
    """
    app = create_core_app(
        routers=routers_for(components),
        lifecycles=lifecycles_for(components),
        serve_section_remotes=True,
        withheld_section_remotes=ALL_COMPONENTS - components,
    )
    registry.register_in_process(list(manifests_for(components)), instance_id="core")
    return app
