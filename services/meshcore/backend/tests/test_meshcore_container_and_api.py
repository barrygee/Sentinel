"""The MeshCore container and its status API (``sentinel_meshcore.container``, ``api.router``).

What matters: the container reports each configured source (companion first)
under a stable id and a label the operator recognises; a refused configuration
leaves no sources and says why, until a good one replaces it; and ``GET /status``
sends exactly that, with the camelCase field the frontend reads.
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine

from sentinel_meshcore.api.router import create_meshcore_router
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer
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
            SourceStatus("companion", "companion", "Companion (/dev/ttyUSB0)", "disabled"),
            SourceStatus("mqtt:shed", "mqtt", "Shed observer", "disabled"),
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


def status_of(container: MeshcoreContainer) -> dict:
    app = FastAPI()
    app.include_router(create_meshcore_router(container), prefix="/mesh")
    response = TestClient(app).get("/mesh/status")
    assert response.status_code == 200
    return response.json()


class TestStatusEndpoint:
    def test_unconfigured(self):
        assert status_of(container_with()) == {"configured": False, "configError": None, "sources": []}

    def test_configured_source_is_listed(self):
        container = container_with(config(brokers=[{"id": "lan", "host": "10.0.0.5", "label": "Shed"}]))
        assert status_of(container) == {
            "configured": True,
            "configError": None,
            "sources": [{"id": "mqtt:lan", "kind": "mqtt", "label": "Shed", "state": "disabled", "error": None}],
        }

    def test_refused_config_is_reported_with_its_reason(self):
        container = container_with()
        container.refuse_config("retentionHours: too big")
        assert status_of(container) == {"configured": False, "configError": "retentionHours: too big", "sources": []}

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
