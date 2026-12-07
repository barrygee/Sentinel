"""The test suite's app: core plus every component, built by the main app's composer (`sentinel_app`).

The backend tests run their router tests, parity goldens and lifecycle tests
against every section, the radio hub, the docs service and
sdr-manager-remote at once, through one `TestClient`. This builds that app
with every component switched on, whatever SENTINEL_COMPONENTS or
SENTINEL_MODE say, so the parity goldens never depend on the environment.
The parts, their order and the factory live in `sentinel_app.composition`.
"""

from __future__ import annotations

from fastapi import APIRouter, FastAPI
from sentinel_app.components import ALL_COMPONENTS
from sentinel_app.composition import (
    create_sentinel_app,
    lifecycles_for,
    manifests_for,
    routers_for,
)

from backend.platform.lifecycle import ModuleLifecycle
from backend.platform.service_manifest import ServiceManifest

# Every module's lifecycle, in the order the app runs them.
IN_PROCESS_LIFECYCLES: tuple[ModuleLifecycle, ...] = lifecycles_for(ALL_COMPONENTS)

# Every hosted service's manifest, in the order they are registered.
IN_PROCESS_MANIFESTS: tuple[ServiceManifest, ...] = manifests_for(ALL_COMPONENTS)


def in_process_routers() -> list[APIRouter]:
    """Core's routers and every component's, in route-matching order (the route-inventory golden pins it)."""
    return routers_for(ALL_COMPONENTS)


def create_in_process_app() -> FastAPI:
    """Build the all-in-one test app and register every hosted service with the registry."""
    return create_sentinel_app(ALL_COMPONENTS)


app = create_in_process_app()
