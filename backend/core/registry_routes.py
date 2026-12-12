"""The routing table built from the service registry (section-containers plan §4.4).

Every prefix a registered service claims (its routes, plus `/remotes/<id>/` for
one with a UI), and core's reserved prefixes, ordered longest prefix first:
that is how `/api/air/messages` (core) beats `/api/air/` (Air), and
`/api/sdr/radios` (radio hub) beats `/api/sdr/` (SDR). `registry_proxy.py`
looks each request up in it.
"""

from __future__ import annotations

from typing import NamedTuple

from backend.core.service_registry import RegisteredService
from backend.platform.service_manifest import RESERVED_ROUTE_PREFIXES

# The core service's name in the table — what an unmatched path reaches anyway,
# but core's reserved prefixes are listed explicitly so they outrank a section
# that owns the shorter prefix around them (`/api/air/messages` in `/api/air/`).
CORE_SERVICE_ID = "core"


class RegistryRoute(NamedTuple):
    """One path prefix and the service it goes to."""

    prefix: str
    service_id: str
    internal_url: str
    available: bool


def _remote_prefix(service_id: str) -> str:
    return f"/remotes/{service_id}/"


def routing_table(services: list[RegisteredService], core_internal_url: str) -> list[RegistryRoute]:
    """Every routed prefix, longest first.

    Core's reserved prefixes come first in the input so that, for an equal
    length, core keeps its own path (the registry never lets a service claim
    one, so this is belt and braces).
    """
    table = [RegistryRoute(prefix, CORE_SERVICE_ID, core_internal_url, True) for prefix in RESERVED_ROUTE_PREFIXES]
    for registration in services:
        manifest = registration.manifest
        prefixes = list(manifest.routes)
        if manifest.ui is not None:
            prefixes.append(_remote_prefix(manifest.id))
        table.extend(
            RegistryRoute(prefix, manifest.id, manifest.internal_url, registration.available) for prefix in prefixes
        )
    # `sorted` is stable, so ties keep the order above.
    return sorted(table, key=lambda route: len(route.prefix), reverse=True)
