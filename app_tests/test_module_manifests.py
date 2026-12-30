"""The manifests each service registers, as the test suite's in-process app registers them (the platform's `tests/in_process_app.py`)."""

from backend.config import settings
from backend.core.service_registry import ServiceRegistry, registry
from backend.modules.manifest import SENTINEL_VERSION
from backend.platform.service_manifest import route_is_reserved
from tests.in_process_app import IN_PROCESS_MANIFESTS as MANIFESTS
from tests.in_process_app import app  # noqa: F401 — importing the app registers the manifests


def test_the_suite_hosts_every_section_and_the_radio_hub():
    assert [manifest.id for manifest in MANIFESTS] == [
        "air",
        "space",
        "sea",
        "comms",
        "sdr",
        "radio",
        "docs",
        "sdr-manager-remote",
    ]


def test_sections_are_in_the_shell_registration_order():
    """Nav order is the shell's registration order (platform/web/config/federation.ts)."""
    sections = [manifest for manifest in MANIFESTS if manifest.kind == "section"]

    ordered = sorted(sections, key=lambda manifest: manifest.nav_order)

    assert [manifest.id for manifest in ordered] == [
        "air",
        "space",
        "sea",
        "comms",
        "sdr",
    ]


def test_every_manifest_points_at_this_process():
    assert {manifest.internal_url for manifest in MANIFESTS} == {settings.core_internal_url}
    assert {manifest.version for manifest in MANIFESTS} == {SENTINEL_VERSION}


def test_each_section_and_platform_service_has_a_remote():
    # The radio hub's remote adds the Radios card; sdr-manager-remote's, the hosts in it.
    for manifest in MANIFESTS:
        if manifest.kind in ("section", "radio", "sdr-manager-remote"):
            assert manifest.ui is not None
            assert manifest.ui.remote_entry == f"/remotes/{manifest.id}/remoteEntry.js"
        else:
            assert manifest.ui is None


def test_the_manifests_register_together_without_a_conflict():
    ServiceRegistry().register_in_process(list(MANIFESTS), instance_id="core")


def test_every_api_route_is_claimed_by_some_manifest():
    """The routing table goes by these prefixes — an unclaimed path would 404."""
    claimed = [route for manifest in MANIFESTS for route in manifest.routes]
    for route in app.routes:
        path = getattr(route, "path", "")
        if not path.startswith(("/api/", "/ws/")) or route_is_reserved(path):
            continue
        assert any(path == prefix.rstrip("/") or path.startswith(prefix.rstrip("/") + "/") for prefix in claimed), path


def test_the_app_registers_them_in_process_at_import():
    for manifest in MANIFESTS:
        registration = registry.get(manifest.id)
        assert registration is not None
        assert registration.in_process is True
        assert registration.manifest is manifest
