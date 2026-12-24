"""The request guard on the main app with every component in one process (GUARD_PROFILE=sentinel).

Each service's own app is checked against its profile by the access-matrix
script; this runs the same startup classification the guard runs before
serving (`classify_and_protect_routes`) on the combined app, so a route the
`sentinel` profile leaves unclassified, or an endpoint two rules put in
different groups, fails here rather than when a native install starts.

Run with:  uv run --project backend pytest services/app/backend/tests/test_sentinel_app_guard.py
"""

from __future__ import annotations

import pytest
from backend.core.service_registry import ServiceRegistry
from backend.platform.security.access import AccessRules
from backend.platform.security.access_middleware import ServedRoutes
from backend.platform.security.install import classify_and_protect_routes
from backend.platform.security.policy import load_policy
from backend.platform.security.route_groups import RouteClassificationError
from fastapi import FastAPI
from tests.backend.request_guard_helpers import pin_guard_settings

from sentinel_app import composition
from sentinel_app.components import ALL_COMPONENTS
from sentinel_app.composition import create_sentinel_app

SENTINEL_PROFILE = "sentinel"


@pytest.fixture()
def guarded_sentinel_app(monkeypatch: pytest.MonkeyPatch) -> FastAPI:
    """The combined app built with the guard on and the `sentinel` profile, as a native install runs it."""
    pin_guard_settings(monkeypatch, guard_profile=SENTINEL_PROFILE)
    # A registry of the test's own, so building the app doesn't re-register into the suite's.
    monkeypatch.setattr(composition, "registry", ServiceRegistry())
    return create_sentinel_app(ALL_COMPONENTS)


def classify(app: FastAPI) -> dict[str, str]:
    """Run the guard's startup classification on `app` with the shipped policy and the `sentinel` profile."""
    policy = load_policy()
    return classify_and_protect_routes(
        app,
        policy,
        AccessRules(policy, SENTINEL_PROFILE),
        app.state.guard_decorator,
        ServedRoutes(),
    )


async def unclassified_endpoint() -> None:
    return None


class TestSentinelProfile:
    def test_the_policy_defines_it_with_the_radio_hubs_rate_limit(self) -> None:
        rate_limit = load_policy().profile_settings(SENTINEL_PROFILE).rate_limit
        assert (rate_limit.requests, rate_limit.window_seconds) == (3000, 60)


class TestCombinedAppClassification:
    def test_the_guard_is_installed_on_the_combined_app(self, guarded_sentinel_app: FastAPI) -> None:
        # Without the decorator on app.state every per-route protection would be ignored.
        assert guarded_sentinel_app.state.guard_decorator is not None

    def test_every_route_is_classified_and_each_endpoint_has_one_group(self, guarded_sentinel_app: FastAPI) -> None:
        # Raises RouteClassificationError for an unclassified route or an endpoint in two groups.
        groups = classify(guarded_sentinel_app)

        # Every component's endpoints are protected, not just core's.
        modules = {endpoint.split(".", 1)[0] for endpoint in groups}
        assert {
            "backend",
            "sentinel_air",
            "sentinel_space",
            "sentinel_sea",
            "sentinel_comms",
            "sentinel_sdr",
            "sentinel_radio",
            "sentinel_docs",
            "sentinel_sdr_manager_remote",
        } <= modules

    def test_a_route_with_no_rule_stops_startup(self, guarded_sentinel_app: FastAPI) -> None:
        guarded_sentinel_app.add_api_route("/api/not-in-the-policy", unclassified_endpoint, methods=["POST"])

        with pytest.raises(RouteClassificationError, match="/api/not-in-the-policy"):
            classify(guarded_sentinel_app)

    def test_an_endpoint_under_two_groups_stops_startup(self, guarded_sentinel_app: FastAPI) -> None:
        # The same function served as a health probe and as a settings read: two rules, two groups.
        guarded_sentinel_app.add_api_route("/health", unclassified_endpoint, methods=["GET"])
        guarded_sentinel_app.add_api_route("/api/settings", unclassified_endpoint, methods=["GET"])

        with pytest.raises(RouteClassificationError, match="two route groups"):
            classify(guarded_sentinel_app)
