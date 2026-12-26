"""COMMS's host for the MeshCore live map (``sentinel_comms.services.mesh``).

What matters: the ``comms.mesh*`` settings become the package's configuration,
and a change reaches it live (through the settings bus) without a restart; a
bad value is refused with a reason the operator can act on and leaves no
sources rather than a half-applied set; COMMS switched off means nothing
listens; a failed re-read keeps the configuration in force; and the status
endpoint is served under ``/api/comms/mesh``.
"""

from __future__ import annotations

import logging
from pathlib import Path

import pytest
from backend.platform.bus import bus
from backend.platform.security.access import AccessRules
from backend.platform.security.policy import GuardPolicy
from sentinel_meshcore.config import MeshcoreConfig
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

from sentinel_comms.services import mesh

SHIPPED_POLICY = Path(__file__).parents[5] / "backend/security/guard-policy.json"
BROKER = {"id": "lan", "host": "192.168.1.20", "label": "Shed observer"}


@pytest.fixture(autouse=True)
def fresh_container():
    """Every test starts from an empty, accepted configuration, and leaves it so."""
    mesh.container.apply_config(MeshcoreConfig())
    yield
    mesh.container.apply_config(MeshcoreConfig())


class TestConfigDocument:
    def test_maps_each_setting_to_its_field_and_leaves_unset_ones_out(self):
        document = mesh.config_document(
            {
                "comms.meshCompanion": None,
                "comms.meshBrokers": [BROKER],
                "comms.meshChannelKeys": [],
                "comms.meshRetentionMinutes": 12,
                "comms.aprsKissServer": "ignored",
            }
        )
        assert document == {"brokers": [BROKER], "channelKeys": [], "retentionMinutes": 12}

    def test_no_settings_give_an_empty_document(self):
        assert mesh.config_document({}) == {}


class TestApplySettings:
    def test_valid_settings_are_applied(self):
        mesh.apply_settings({"comms.enabled": True, "comms.meshBrokers": [BROKER]})
        assert mesh.container.config.has_source is True
        assert mesh.container.config_error is None

    def test_comms_switched_off_means_nothing_listens(self):
        mesh.apply_settings({"comms.enabled": False, "comms.meshBrokers": [BROKER]})
        assert [status.state for status in mesh.container.source_statuses()] == ["disabled"]
        assert mesh.container.config_error is None

    def test_comms_switched_off_still_keeps_history_as_long_as_asked(self):
        mesh.apply_settings({"comms.enabled": False, "comms.meshRetentionMinutes": 10080})
        assert mesh.container.config.retention_minutes == 10080

    def test_missing_enabled_key_counts_as_on(self):
        mesh.apply_settings({"comms.meshBrokers": [BROKER]})
        assert mesh.container.config.has_source is True

    def test_invalid_settings_are_refused_with_where_and_why(self, caplog):
        mesh.apply_settings({"comms.meshBrokers": [BROKER]})
        with caplog.at_level(logging.WARNING):
            mesh.apply_settings(
                {"comms.meshBrokers": [{"id": "bad", "host": "http://x/y"}], "comms.meshRetentionMinutes": 0}
            )
        error = mesh.container.config_error
        assert error is not None
        assert "brokers.0.host" in error and "without a scheme" in error
        assert "retentionMinutes" in error
        # The earlier good broker is not kept alongside the refusal.
        assert mesh.container.config.has_source is False
        assert "can't be used" in caplog.text


class TestReload:
    @pytest.fixture()
    def settings_on_test_engine(self, monkeypatch, test_engine, db_setup):
        monkeypatch.setattr(
            mesh, "AsyncSessionLocal", sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)
        )

    async def test_reads_the_stored_settings(self, monkeypatch):
        seen: list[str] = []

        class FakeSession:
            async def __aenter__(self):
                return "session"

            async def __aexit__(self, *exc_info):
                return False

        async def fake_settings_map(namespace, db):
            seen.append(f"{namespace}:{db}")
            return {"comms.meshBrokers": [BROKER]}

        monkeypatch.setattr(mesh, "AsyncSessionLocal", FakeSession)
        monkeypatch.setattr(mesh, "domain_settings_map", fake_settings_map)
        await mesh.reload_settings()
        assert seen == ["comms:session"]
        assert mesh.container.config.has_source is True

    @pytest.mark.parametrize(
        "key", ["meshBrokers", "meshCompanion", "meshChannelKeys", "meshRetentionMinutes", "enabled"]
    )
    async def test_a_change_to_a_mesh_key_or_enabled_reloads(self, monkeypatch, key):
        reloads: list[int] = []

        async def counting_reload():
            reloads.append(1)

        monkeypatch.setattr(mesh, "reload_settings", counting_reload)
        await bus.publish("settings.changed.comms", {"keys": [key]})
        assert reloads == [1]

    async def test_a_change_to_another_comms_key_does_not_reload(self, monkeypatch):
        reloads: list[int] = []

        async def counting_reload():
            reloads.append(1)

        monkeypatch.setattr(mesh, "reload_settings", counting_reload)
        await bus.publish("settings.changed.comms", {"keys": ["aprsKissServer"]})
        await bus.publish("settings.changed.comms", {})
        assert reloads == []

    async def test_a_failed_reload_keeps_the_configuration_in_force(self, monkeypatch, caplog):
        mesh.apply_settings({"comms.meshBrokers": [BROKER]})

        async def failing_reload():
            raise RuntimeError("core is down")

        monkeypatch.setattr(mesh, "reload_settings", failing_reload)
        with caplog.at_level(logging.WARNING):
            await bus.publish("settings.changed.comms", {"keys": ["meshBrokers"]})
        assert mesh.container.config.has_source is True
        assert "could not re-read the MeshCore settings" in caplog.text

    def test_saving_a_setting_reaches_the_status_endpoint(self, client, settings_on_test_engine):
        headers = {"Sec-Fetch-Site": "same-origin"}
        before = client.get("/api/comms/mesh/status", headers=headers).json()
        assert (before["configured"], before["configError"], before["sources"]) == (False, None, [])
        assert client.put("/api/settings/comms/meshBrokers", json={"value": [BROKER]}).status_code == 200
        body = client.get("/api/comms/mesh/status", headers=headers).json()
        assert body["configured"] is True
        assert body["sources"] == [
            {
                "id": "mqtt:lan",
                "kind": "mqtt",
                "label": "Shed observer",
                "state": "connecting",
                "error": None,
                "packets": 0,
                "lastPacketAt": None,
                "nextAttemptAt": None,
                "passwordSet": False,
            }
        ]

        # Core refuses a bad list, so the brokers in force stay as they were.
        refused = client.put("/api/settings/comms/meshBrokers", json={"value": [{"id": "x", "host": "http://x/"}]})
        assert refused.status_code == 400
        assert client.get("/api/comms/mesh/status", headers=headers).json() == body

    async def test_forgets_the_passwords_of_removed_brokers(self, monkeypatch, settings_on_test_engine):
        forgotten: list[list[str]] = []

        async def forget_removed_sources():
            forgotten.append([broker.id for broker in mesh.container.config.brokers])

        mesh.apply_settings({"comms.meshBrokers": [BROKER]})
        monkeypatch.setattr(mesh.container, "forget_removed_sources", forget_removed_sources)
        await mesh.reload_settings()
        # Once the new list, here empty, is in force.
        assert forgotten == [[]]


class TestGuardRule:
    def test_only_a_same_origin_browser_may_save_a_brokers_password(self):
        """The shipped policy, not the test one: the endpoint has a rule of its own."""
        policy = GuardPolicy.model_validate_json(SHIPPED_POLICY.read_text(encoding="utf-8"))
        rule = AccessRules(policy, "sentinel").explicit_rule_for("PUT", "/api/comms/mesh/brokers/{broker_id}/password")
        assert rule is not None
        assert (rule.rule.access, rule.rule.group) == (["browser"], "settings_write")
