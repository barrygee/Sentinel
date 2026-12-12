"""The main app's parts tagged by component, and the app built from a chosen set (sentinel_app.composition).

The all-components path (the test suite's app) is pinned by
tests/backend/test_in_process_app.py, test_core_app.py and the parity goldens;
these check what happens when components are switched off.
"""

from __future__ import annotations

import pytest
from backend.core import spa_serving
from backend.core.app import CORE_LIFECYCLES, core_routers
from backend.core.service_registry import ServiceRegistry
from fastapi.testclient import TestClient
from sentinel_air import adsb_source_router
from sentinel_air import module as air_module
from sentinel_air import router as air_router
from sentinel_docs import module as docs_module
from sentinel_docs import router as docs_router
from sentinel_radio import module as radio_module
from sentinel_radio.routers import radios as radio_radios_router
from sentinel_sdr import module as sdr_module
from sentinel_sdr import router as sdr_router

from sentinel_app import composition
from sentinel_app.components import ALL_COMPONENTS
from sentinel_app.composition import (
    TAGGED_LIFECYCLES,
    TAGGED_MANIFESTS,
    create_sentinel_app,
    lifecycles_for,
    manifests_for,
    routers_for,
    tagged_routers,
)

NO_COMPONENTS: frozenset[str] = frozenset()


@pytest.fixture()
def fresh_registry(monkeypatch) -> ServiceRegistry:
    """A registry of the test's own, so building an app doesn't re-register into the suite's."""
    registry = ServiceRegistry()
    monkeypatch.setattr(composition, "registry", registry)
    return registry


class TestTags:
    def test_every_tag_is_core_or_a_known_component(self):
        tags = {tag for tag, _part in (*TAGGED_LIFECYCLES, *TAGGED_MANIFESTS, *tagged_routers())}
        assert tags <= ALL_COMPONENTS | {None}

    def test_each_manifest_is_tagged_with_its_own_service_id(self):
        assert [tag for tag, _manifest in TAGGED_MANIFESTS] == [manifest.id for _tag, manifest in TAGGED_MANIFESTS]

    def test_every_component_has_a_manifest_and_a_router(self):
        assert {tag for tag, _manifest in TAGGED_MANIFESTS} == ALL_COMPONENTS
        assert {tag for tag, _router in tagged_routers()} - {None} == ALL_COMPONENTS

    def test_core_parts_are_exactly_cores_own(self):
        assert [lifecycle for tag, lifecycle in TAGGED_LIFECYCLES if tag is None] == list(CORE_LIFECYCLES)
        assert [router for tag, router in tagged_routers() if tag is None] == core_routers()

    def test_the_docs_have_no_lifecycle(self):
        assert "docs" not in {tag for tag, _lifecycle in TAGGED_LIFECYCLES}


class TestLifecyclesFor:
    def test_no_components_runs_only_cores_lifecycles(self):
        assert lifecycles_for(NO_COMPONENTS) == CORE_LIFECYCLES

    def test_keeps_the_run_order_of_what_is_left(self):
        assert lifecycles_for(frozenset({"air", "radio", "sdr"})) == (
            *CORE_LIFECYCLES,
            sdr_module.lifecycle,
            radio_module.lifecycle,
            air_module.lifecycle,
        )

    def test_a_component_without_a_lifecycle_adds_none(self):
        assert lifecycles_for(frozenset({"docs"})) == CORE_LIFECYCLES

    def test_every_component_runs_every_lifecycle_once(self):
        lifecycles = lifecycles_for(ALL_COMPONENTS)
        assert lifecycles == tuple(lifecycle for _tag, lifecycle in TAGGED_LIFECYCLES)
        assert len(set(lifecycles)) == len(lifecycles)


class TestManifestsFor:
    def test_no_components_registers_nothing(self):
        assert manifests_for(NO_COMPONENTS) == ()

    def test_keeps_the_registration_order_of_what_is_left(self):
        assert manifests_for(frozenset({"docs", "air"})) == (air_module.manifest, docs_module.manifest)


class TestRoutersFor:
    def test_no_components_serves_only_cores_routers_in_order(self):
        assert routers_for(NO_COMPONENTS) == core_routers()

    def test_keeps_a_components_routers_in_route_matching_order(self):
        routers = routers_for(frozenset({"air"}))

        assert routers[0] is air_router.router
        assert adsb_source_router.router in routers
        assert [router for router in routers if router not in (air_router.router, adsb_source_router.router)] == (
            core_routers()
        )

    def test_leaves_out_the_routers_of_components_that_are_off(self):
        routers = routers_for(frozenset({"sdr"}))

        assert sdr_router.router in routers
        assert radio_radios_router.router not in routers
        assert docs_router.router not in routers


class TestCreateSentinelApp:
    def test_registers_only_the_chosen_services_as_core(self, fresh_registry):
        create_sentinel_app(frozenset({"docs", "sdr"}))

        registered = fresh_registry.services()
        assert [service.manifest.id for service in registered] == ["sdr", "docs"]
        assert {service.instance_id for service in registered} == {"core"}

    def test_registers_nothing_with_no_components(self, fresh_registry):
        create_sentinel_app(NO_COMPONENTS)

        assert fresh_registry.services() == []

    def test_builds_core_with_the_chosen_parts_and_the_section_remotes(self, fresh_registry, monkeypatch):
        built_with: dict = {}

        def spy(**options):
            built_with.update(options)
            return object()

        monkeypatch.setattr(composition, "create_core_app", spy)
        chosen_components = frozenset({"radio", "air"})

        create_sentinel_app(chosen_components)

        assert built_with == {
            "routers": routers_for(chosen_components),
            "lifecycles": lifecycles_for(chosen_components),
            "serve_section_remotes": True,
            "withheld_section_remotes": ALL_COMPONENTS - chosen_components,
        }

    def test_serves_the_chosen_components_routes_and_not_the_others(self, fresh_registry):
        app = create_sentinel_app(frozenset({"docs"}))

        paths = {getattr(route, "path", "") for route in app.routes}
        assert {route.path for route in docs_router.router.routes} <= paths
        assert not {route.path for route in air_router.router.routes} & paths
        assert "/api/app/mode" in paths
        assert "/remotes" in paths

    def test_withholds_the_ui_remotes_of_the_components_left_out(self, fresh_registry, monkeypatch, tmp_path):
        # A built remote for a component left out (air), one chosen (sdr), and
        # one that is no component at all (SDR Manager on this machine, its own
        # process): only the first is withheld.
        remotes_dir = tmp_path / "remotes"
        for remote_id in ("air", "sdr", "sdr-manager-local"):
            (remotes_dir / remote_id).mkdir(parents=True)
            (remotes_dir / remote_id / "remoteEntry.js").write_text("export const init = () => {}\n")
        # The bundle mount needs its folder; the test needs nothing in it.
        (tmp_path / "spa-assets").mkdir()
        monkeypatch.setattr(spa_serving, "SPA_DIR", tmp_path)
        client = TestClient(create_sentinel_app(frozenset({"sdr"})))

        assert client.get("/remotes/air/remoteEntry.js").status_code == 404
        assert client.get("/remotes/sdr/remoteEntry.js").status_code == 200
        assert client.get("/remotes/sdr-manager-local/remoteEntry.js").status_code == 200
