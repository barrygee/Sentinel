"""Tests for Comms's MeshCore broker list contract (backend/platform/mesh_brokers.py).

Comms dials these addresses, and any page on the network can read the setting,
so the important cases are hosts that would point somewhere unexpected and a
password that would end up in the settings.
"""

from __future__ import annotations

import pytest
from sentinel_meshcore.config import MeshcoreConfig

from backend.platform.mesh_brokers import (
    MAX_BROKERS,
    InvalidMeshBrokers,
    validated_mesh_brokers,
)


def broker(**fields) -> dict:
    return {"id": "lan", "host": "192.168.1.20", **fields}


class TestAccepted:
    @pytest.mark.parametrize("value", [None, []])
    def test_nothing_means_no_brokers(self, value):
        assert validated_mesh_brokers(value) == []

    def test_every_field_is_filled_in_and_text_trimmed(self):
        assert validated_mesh_brokers(
            [broker(host=" mqtt.example ", label=" Shed ")]
        ) == [
            {
                "id": "lan",
                "label": "Shed",
                "host": "mqtt.example",
                "port": 1883,
                "transport": "tcp",
                "websocketPath": "/mqtt",
                "username": "",
                "topic": "meshcore/+/+/packets",
                "enabled": True,
            }
        ]

    @pytest.mark.parametrize(
        "fields",
        [
            {"host": "[fd00::1]"},
            {"host": "fd00::1"},
            {"port": 1},
            {"port": 65535},
            {"topic": "#"},
            {"topic": "meshcore/EU/#"},
            {"transport": "wss", "websocketPath": "/"},
        ],
    )
    def test_what_core_accepts_the_mesh_package_accepts_too(self, fields):
        # Two copies of the contract (core can't import the package): they must agree.
        brokers = validated_mesh_brokers([broker(**fields)])
        assert MeshcoreConfig.model_validate({"brokers": brokers}).has_source

    def test_as_many_as_the_cap(self):
        brokers = [broker(id=f"b{index}") for index in range(MAX_BROKERS)]
        assert len(validated_mesh_brokers(brokers)) == MAX_BROKERS


class TestRefused:
    @pytest.mark.parametrize(
        ("fields", "where"),
        [
            ({"host": "mqtt://broker.example"}, "0.host: must be a host name"),
            ({"host": "broker.example/path"}, "0.host"),
            ({"host": "user@broker.example"}, "0.host"),
            ({"host": "broker.example:1883"}, "0.host"),
            ({"host": ""}, "0.host"),
            ({"host": "a\nb"}, "0.host"),
            ({"port": 0}, "0.port"),
            ({"port": 65536}, "0.port"),
            ({"port": "1883"}, "0.port"),
            ({"transport": "ws"}, "0.transport"),
            ({"websocketPath": "mqtt"}, "0.websocketPath"),
            ({"websocketPath": "/a b"}, "0.websocketPath"),
            ({"topic": ""}, "0.topic"),
            ({"topic": "a/#/b"}, "# may only be the whole last level"),
            ({"topic": "a/b#"}, "# may only be the whole last level"),
            ({"topic": "a/b+/c"}, r"\+ must be a whole level"),
            ({"topic": "a b"}, "can't contain spaces"),
            ({"topic": "a\x00b"}, "can't contain spaces"),
            ({"id": "a/b"}, "0.id"),
            ({"enabled": "yes"}, "0.enabled"),
            ({"colour": "red"}, "0.colour"),
        ],
    )
    def test_a_bad_field_is_named(self, fields, where):
        with pytest.raises(InvalidMeshBrokers, match=where):
            validated_mesh_brokers([broker(**fields)])

    def test_a_password_is_refused_without_being_repeated(self):
        with pytest.raises(
            InvalidMeshBrokers, match="not kept in the settings"
        ) as error:
            validated_mesh_brokers([broker(password="hunter2")])
        assert "hunter2" not in str(error.value)
        assert error.value.__cause__ is None

    def test_a_value_that_is_not_a_list(self):
        with pytest.raises(InvalidMeshBrokers, match="^meshBrokers: Input should be"):
            validated_mesh_brokers("mqtt.example")

    def test_more_than_the_cap(self):
        with pytest.raises(InvalidMeshBrokers, match="^meshBrokers: "):
            validated_mesh_brokers(
                [broker(id=f"b{index}") for index in range(MAX_BROKERS + 1)]
            )

    def test_two_brokers_with_one_id(self):
        with pytest.raises(InvalidMeshBrokers, match="its own id"):
            validated_mesh_brokers([broker(), broker(host="10.0.0.5")])
