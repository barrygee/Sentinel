"""The MeshCore container and its status API (``sentinel_meshcore.container``, ``api.router``).

What matters: the container reports each configured source (companion first)
under a stable id and a label the operator recognises; a refused configuration
leaves no sources and says why, until a good one replaces it; and ``GET /status``
sends exactly that, with the camelCase field the frontend reads.
"""

from __future__ import annotations

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine

from sentinel_meshcore.api.router import create_meshcore_router
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer, UnknownBrokerError
from sentinel_meshcore.sources import bluetooth
from sentinel_meshcore.status import SourceStatus


def config(**document) -> MeshcoreConfig:
    return MeshcoreConfig.model_validate(document)


def container_with(configuration: MeshcoreConfig | None = None) -> MeshcoreContainer:
    """A container on a throwaway in-memory database."""
    return MeshcoreContainer(create_async_engine("sqlite+aiosqlite://"), configuration)


class TestContainer:
    def test_starts_empty_and_accepted(self):
        container = container_with()
        assert container.config == MeshcoreConfig()
        assert container.config_error is None
        assert container.source_statuses() == []

    def test_lists_the_companion_first_then_each_broker(self):
        container = container_with(
            config(
                companion={"transport": "serial", "serialDevice": "/dev/ttyUSB0"},
                brokers=[
                    {"id": "shed", "host": "10.0.0.5", "label": "Shed observer"},
                    {"id": "eu", "host": "mqtt.example", "enabled": False},
                ],
            )
        )
        assert container.source_statuses() == [
            SourceStatus("companion", "companion", "Companion (/dev/ttyUSB0)", "connecting"),
            SourceStatus("mqtt:shed", "mqtt", "Shed observer", "connecting"),
            # No label: the host stands in for it.
            SourceStatus("mqtt:eu", "mqtt", "mqtt.example", "disabled"),
        ]

    def test_network_companion_is_labelled_with_its_host(self):
        container = container_with(config(companion={"transport": "tcp", "tcpHost": "radio.local"}))
        assert container.source_statuses()[0].label == "Companion (radio.local)"

    def test_refusing_drops_every_source_and_keeps_the_reason(self):
        container = container_with(config(brokers=[{"id": "lan", "host": "10.0.0.5"}]))
        container.refuse_config("brokers.0.host: bad")
        assert container.config_error == "brokers.0.host: bad"
        assert container.config.has_source is False
        assert container.source_statuses() == []

    def test_applying_a_good_config_clears_an_earlier_refusal(self):
        container = container_with()
        container.refuse_config("bad")
        good = config(brokers=[{"id": "lan", "host": "10.0.0.5"}])
        container.apply_config(good)
        assert container.config is good
        assert container.config_error is None


@pytest.fixture(autouse=True)
def on_linux(monkeypatch) -> None:
    """Where a radio's PIN is typed depends on the operating system; these run as if on Linux."""
    monkeypatch.setattr(bluetooth.sys, "platform", "linux")


def status_of(container: MeshcoreContainer) -> dict:
    app = FastAPI()
    app.include_router(create_meshcore_router(container), prefix="/mesh")
    response = TestClient(app).get("/mesh/status")
    assert response.status_code == 200
    return response.json()


class TestStatusEndpoint:
    def test_unconfigured(self):
        assert status_of(container_with()) == {
            "configured": False,
            "configError": None,
            "bluetoothPinEntry": "sentinel",
            "sources": [],
        }

    def test_configured_source_is_listed(self):
        container = container_with(config(brokers=[{"id": "lan", "host": "10.0.0.5", "label": "Shed"}]))
        assert status_of(container) == {
            "configured": True,
            "configError": None,
            "bluetoothPinEntry": "sentinel",
            "sources": [
                {
                    "id": "mqtt:lan",
                    "kind": "mqtt",
                    "label": "Shed",
                    "state": "connecting",
                    "error": None,
                    "packets": 0,
                    "lastPacketAt": None,
                    "nextAttemptAt": None,
                    "passwordSet": False,
                }
            ],
        }

    def test_refused_config_is_reported_with_its_reason(self):
        container = container_with()
        container.refuse_config("retentionMinutes: too big")
        assert status_of(container) == {
            "configured": False,
            "configError": "retentionMinutes: too big",
            "bluetoothPinEntry": "sentinel",
            "sources": [],
        }

    def test_disabled_broker_is_listed_but_not_counted_as_configured(self):
        container = container_with(config(brokers=[{"id": "lan", "host": "10.0.0.5", "enabled": False}]))
        body = status_of(container)
        assert body["configured"] is False
        assert [source["id"] for source in body["sources"]] == ["mqtt:lan"]

    def test_never_sends_a_broker_password(self):
        container = container_with(config(brokers=[{"id": "lan", "host": "10.0.0.5", "password": "hunter2"}]))
        app = FastAPI()
        app.include_router(create_meshcore_router(container))
        assert "hunter2" not in TestClient(app).get("/status").text


LAN = {"id": "lan", "host": "10.0.0.5"}


@pytest.fixture()
async def container(tmp_path):
    """A container with two brokers, its tables made, on a throwaway database file."""
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'mesh.db'}")
    container = MeshcoreContainer(engine, config(brokers=[LAN, {"id": "eu", "host": "mqtt.example"}]))
    await container.create_tables()
    yield container
    await container.stop()
    await engine.dispose()


class TestBrokerPasswords:
    async def test_a_saved_password_shows_only_as_set(self, container):
        await container.save_broker_password("lan", "hunter2")
        statuses = {status.source_id: status for status in container.source_statuses()}
        assert statuses["mqtt:lan"].password_set is True
        assert statuses["mqtt:eu"].password_set is False
        assert "hunter2" not in repr(statuses)

    async def test_an_unknown_broker_is_refused(self, container):
        with pytest.raises(UnknownBrokerError):
            await container.save_broker_password("nobody", "hunter2")

    async def test_a_removed_brokers_password_is_forgotten(self, container):
        await container.save_broker_password("lan", "hunter2")
        container.apply_config(config(brokers=[{"id": "eu", "host": "mqtt.example"}]))
        await container.forget_removed_sources()
        container.apply_config(config(brokers=[LAN]))
        assert container.source_statuses()[0].password_set is False

    async def test_a_refused_configuration_does_not_lose_them(self, container):
        await container.save_broker_password("lan", "hunter2")
        container.refuse_config("bad")
        await container.forget_removed_sources()
        container.apply_config(config(brokers=[LAN]))
        assert container.source_statuses()[0].password_set is True


class FakeSupervisor:
    """Stands in for the sources, so nothing here opens a connection."""

    def __init__(self) -> None:
        self.calls: list[str] = []
        self.status: SourceStatus | None = None

    async def start(self) -> None:
        self.calls.append("start")

    async def stop(self) -> None:
        self.calls.append("stop")

    def cancel(self) -> None:
        self.calls.append("cancel")

    def notice_change(self) -> None:
        self.calls.append("change")

    def status_of(self, _broker) -> SourceStatus | None:
        return self.status


class TestSources:
    @pytest.fixture()
    def sources(self, container, monkeypatch) -> FakeSupervisor:
        sources = FakeSupervisor()
        monkeypatch.setattr(container, "_sources", sources)
        return sources

    async def test_follow_the_containers_life(self, container, sources):
        await container.start()
        container.wake()
        await container.stop()
        assert sources.calls == ["start", "cancel", "stop"]

    async def test_are_told_of_every_change(self, container, sources):
        container.apply_config(config())
        container.refuse_config("bad")
        container.apply_config(config(brokers=[LAN]))
        await container.save_broker_password("lan", "hunter2")
        assert sources.calls == ["change"] * 4

    async def test_enabled_brokers_are_wanted_with_their_passwords(self, container):
        container.apply_config(config(brokers=[LAN, {"id": "off", "host": "mqtt.example", "enabled": False}]))
        await container.save_broker_password("lan", "hunter2")
        assert [(broker.id, password) for broker, password in container._wanted_sources()] == [("lan", "hunter2")]

    async def test_not_listening_wants_none_and_shows_them_off(self, container):
        container.apply_config(config(brokers=[LAN], retentionMinutes=48), listening=False)
        assert container._wanted_sources() == []
        assert [status.state for status in container.source_statuses()] == ["disabled"]
        assert container.config.retention_minutes == 48

    async def test_a_running_source_reports_itself(self, container, sources):
        sources.status = SourceStatus("mqtt:lan", "mqtt", "Shed", "live", packets=3, last_packet_at_ms=12)
        await container.save_broker_password("lan", "hunter2")
        [status, _other] = container.source_statuses()
        assert (status.state, status.packets, status.last_packet_at_ms, status.password_set) == ("live", 3, 12, True)

    async def test_a_disabled_broker_reads_off_even_while_its_source_is_stopping(self, container, sources):
        container.apply_config(config(brokers=[{**LAN, "enabled": False}]))
        sources.status = SourceStatus("mqtt:lan", "mqtt", "Shed", "live")
        assert container.source_statuses()[0].state == "disabled"


class TestPasswordEndpoint:
    @pytest.fixture()
    def client(self, container) -> TestClient:
        app = FastAPI()
        app.include_router(create_meshcore_router(container), prefix="/mesh")
        return TestClient(app)

    def test_saves_it_and_never_sends_it_back(self, client):
        response = client.put("/mesh/brokers/lan/password", json={"password": "hunter2"})
        assert (response.status_code, response.content) == (204, b"")
        status = client.get("/mesh/status")
        assert status.json()["sources"][0]["passwordSet"] is True
        assert "hunter2" not in status.text

    def test_an_empty_one_clears_it(self, client):
        client.put("/mesh/brokers/lan/password", json={"password": "hunter2"})
        assert client.put("/mesh/brokers/lan/password", json={"password": ""}).status_code == 204
        assert client.get("/mesh/status").json()["sources"][0]["passwordSet"] is False

    def test_an_unknown_broker_is_404(self, client):
        response = client.put("/mesh/brokers/nobody/password", json={"password": "hunter2"})
        assert response.status_code == 404
        assert response.json() == {"detail": "no such broker"}

    @pytest.mark.parametrize(
        ("broker_id", "body"),
        [
            ("a.b", {"password": "x"}),
            ("x" * 65, {"password": "x"}),
            ("lan", {}),
            ("lan", {"password": None}),
            ("lan", {"password": "x" * 256}),
        ],
    )
    def test_a_malformed_request_is_refused(self, client, broker_id, body):
        assert client.put(f"/mesh/brokers/{broker_id}/password", json=body).status_code == 422
