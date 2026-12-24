"""The routing table built from the registry (backend/core/registry_routes.py).

Pins the longest-prefix order the registry proxy relies on and — against the
monolith's real manifests — which service every public path actually lands on
(plan §4.4).
"""

import pytest

from backend.core.registry_proxy import matching_route
from backend.core.registry_routes import (
    CORE_SERVICE_ID,
    RegistryRoute,
    routing_table,
)
from backend.core.service_registry import RegisteredService
from backend.platform.service_manifest import RESERVED_ROUTE_PREFIXES, ServiceManifest
from tests.in_process_app import IN_PROCESS_MANIFESTS as MANIFESTS

CORE_URL = "http://127.0.0.1:8080"


def make_registration(
    service_id: str = "weather",
    *,
    routes: list[str] | None = None,
    internal_url: str | None = None,
    ui: bool = False,
    available: bool = True,
) -> RegisteredService:
    body: dict = {
        "id": service_id,
        "kind": "section",
        "version": "0.1.0",
        "internalUrl": internal_url or f"http://{service_id}:8000",
        "routes": routes if routes is not None else [f"/api/{service_id}/"],
    }
    if ui:
        body["ui"] = {"remoteEntry": f"/remotes/{service_id}/remoteEntry.js"}
    return RegisteredService(
        manifest=ServiceManifest.model_validate(body),
        instance_id=f"{service_id}-1",
        in_process=False,
        registered_at_ms=0,
        available=available,
    )


class TestRoutingTable:
    def test_lists_every_core_reserved_prefix_for_core(self):
        table = routing_table([], CORE_URL)

        assert {route.prefix for route in table} == set(RESERVED_ROUTE_PREFIXES)
        assert all(route.service_id == CORE_SERVICE_ID for route in table)
        assert all(
            route.internal_url == CORE_URL and route.available for route in table
        )

    def test_orders_longest_prefix_first(self):
        table = routing_table(
            [
                make_registration("sdr", routes=["/api/sdr/"]),
                make_registration("radio", routes=["/api/sdr/radios"]),
            ],
            CORE_URL,
        )

        lengths = [len(route.prefix) for route in table]
        assert lengths == sorted(lengths, reverse=True)
        prefixes = [route.prefix for route in table]
        assert prefixes.index("/api/sdr/radios") < prefixes.index("/api/sdr/")

    def test_core_keeps_a_tie_with_a_service_of_the_same_length(self):
        # "/api/settings" and "/api/weather1" are both 13 characters.
        assert len("/api/settings") == len("/api/weather1")
        table = routing_table(
            [make_registration("weather", routes=["/api/weather1"])], CORE_URL
        )

        prefixes = [route.prefix for route in table]
        assert prefixes.index("/api/settings") < prefixes.index("/api/weather1")

    def test_adds_the_remote_prefix_only_for_a_service_with_a_ui(self):
        table = routing_table(
            [
                make_registration("sea", ui=True),
                make_registration("radio", routes=["/api/sdr/radios"]),
            ],
            CORE_URL,
        )

        remote_routes = [
            route for route in table if route.prefix.startswith("/remotes/")
        ]
        assert remote_routes == [
            RegistryRoute("/remotes/sea/", "sea", "http://sea:8000", True)
        ]

    def test_carries_each_service_s_url_and_availability(self):
        table = routing_table([make_registration("weather", available=False)], CORE_URL)

        (weather,) = [route for route in table if route.service_id == "weather"]
        assert weather == RegistryRoute(
            "/api/weather/", "weather", "http://weather:8000", False
        )


class TestTheMonolithsRoutes:
    """Every public path, routed through the table the monolith's own manifests produce."""

    @pytest.fixture
    def table(self) -> list[RegistryRoute]:
        registrations = [
            RegisteredService(
                manifest=manifest,
                instance_id="core",
                in_process=True,
                registered_at_ms=0,
            )
            for manifest in MANIFESTS
        ]
        return routing_table(registrations, CORE_URL)

    @pytest.mark.parametrize(
        ("path", "service_id"),
        [
            # Core's notifications sit inside Air's prefix and must stay core's.
            ("/api/air/messages", CORE_SERVICE_ID),
            ("/api/air/messages/stream", CORE_SERVICE_ID),
            ("/api/air/aircraft", "air"),
            # Air's SDR Manager dongle sits inside the SDR section's prefix (plan §4.4).
            ("/api/sdr/adsb/source", "air"),
            ("/api/sdr/radios", "radio"),
            ("/api/sdr/radios/3", "radio"),
            ("/api/sdr/connect", "radio"),
            ("/api/sdr/status/3", "radio"),
            ("/api/sdr/aprs/start", "radio"),
            ("/api/sdr/ais/status/3", "radio"),
            ("/api/sdr/decoders/register", "radio"),
            ("/api/sdr-manager/remote/hosts/locations", "sdr-manager-remote"),
            ("/ws/sdr/3/iq", "radio"),
            ("/api/sdr/groups", "sdr"),
            ("/api/sdr/data/bandplan", "sdr"),
            ("/api/space/tle/list", "space"),
            ("/api/sea/vessels", "sea"),
            ("/api/comms/repeaters", "comms"),
            ("/api/settings/app", CORE_SERVICE_ID),
            ("/api/app/sections", CORE_SERVICE_ID),
            ("/remotes/sea/remoteEntry.js", "sea"),
        ],
    )
    def test_each_path_reaches_its_owner(self, table, path, service_id):
        route = matching_route(table, path)

        assert route is not None and route.service_id == service_id

    def test_nothing_is_routed_under_internal(self, table):
        assert table and not any(route.prefix.startswith("/internal") for route in table)
