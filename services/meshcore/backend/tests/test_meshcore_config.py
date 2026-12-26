"""The MeshCore configuration (``sentinel_meshcore.config``).

What matters: every host gets the same validation, so a bad companion, broker
or channel key is refused with a reason rather than half-applied; nothing
unknown slips through (a typo is an error); the caps hold; and ``has_source``
counts only sources that would actually listen.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from sentinel_meshcore.config import (
    MAX_BROKERS,
    MAX_CHANNEL_KEYS,
    BrokerConfig,
    ChannelKeyConfig,
    CompanionConfig,
    MeshcoreConfig,
)

PUBLIC_KEY_HEX = "8b3387e9c5cdea6ac9e5edbaa115cd72"


def broker(broker_id: str = "lan", **fields) -> dict:
    """A broker entry as the settings hold it."""
    return {"id": broker_id, "host": "192.168.1.20", **fields}


class TestCompanionConfig:
    def test_serial_companion_keeps_its_device(self):
        companion = CompanionConfig.model_validate({"transport": "serial", "serialDevice": "/dev/ttyUSB0"})
        assert companion.serial_device == "/dev/ttyUSB0"
        assert companion.tcp_host is None

    @pytest.mark.parametrize("device", [None, "", "   "])
    def test_serial_companion_without_a_device_is_refused(self, device):
        with pytest.raises(ValidationError, match="serial device"):
            CompanionConfig.model_validate({"transport": "serial", "serialDevice": device})

    def test_tcp_companion_strips_its_host_and_defaults_the_port(self):
        companion = CompanionConfig.model_validate({"transport": "tcp", "tcpHost": "  radio.local "})
        assert companion.tcp_host == "radio.local"
        assert companion.tcp_port == 5000

    def test_tcp_companion_without_a_host_is_refused(self):
        with pytest.raises(ValidationError, match="needs a host"):
            CompanionConfig.model_validate({"transport": "tcp"})

    @pytest.mark.parametrize("host", ["http://radio.local", "radio.local/path", "radio local", ""])
    def test_tcp_host_with_a_scheme_path_or_space_is_refused(self, host):
        with pytest.raises(ValidationError, match="host name or IP address"):
            CompanionConfig.model_validate({"transport": "tcp", "tcpHost": host})

    @pytest.mark.parametrize(
        "device", ["/etc/passwd", "/dev/../etc/passwd", "/dev/tty USB0", "ttyUSB0", "/dev/a//b", "/dev/"]
    )
    def test_anything_but_a_device_is_refused(self, device):
        with pytest.raises(ValidationError, match="a device under /dev"):
            CompanionConfig.model_validate({"transport": "serial", "serialDevice": device})

    @pytest.mark.parametrize("address", [" aa:bb:cc:dd:ee:ff ", "12345678-abcd-abcd-abcd-1234567890ab"])
    def test_bluetooth_address_is_either_systems_and_kept_in_capitals(self, address):
        companion = CompanionConfig.model_validate({"transport": "ble", "bleAddress": address})
        assert companion.ble_address == address.strip().upper()
        assert companion.address == f"ble://{address.strip().upper()}"

    @pytest.mark.parametrize("address", ["", "Shed", "AA:BB:CC:DD:EE", "AA:BB:CC:DD:EE:GG"])
    def test_anything_but_a_bluetooth_address_is_refused(self, address):
        with pytest.raises(ValidationError, match="Bluetooth address"):
            CompanionConfig.model_validate({"transport": "ble", "bleAddress": address})

    def test_bluetooth_companion_without_an_address_is_refused(self):
        with pytest.raises(ValidationError, match="needs the radio's address"):
            CompanionConfig.model_validate({"transport": "ble"})

    @pytest.mark.parametrize("pin", ["12345", "12345a", "1234567"])
    def test_a_pin_is_six_digits_and_a_wrong_one_is_not_repeated(self, pin):
        radio = {"transport": "ble", "bleAddress": "AA:BB:CC:DD:EE:FF"}
        assert CompanionConfig.model_validate({**radio, "pin": "012345"}).configured_password == "012345"
        with pytest.raises(ValidationError, match="six digits") as error:
            CompanionConfig.model_validate({**radio, "pin": pin})
        assert pin not in str(error.value)

    def test_each_connection_has_its_own_address_for_a_pin_to_belong_to(self):
        serial = CompanionConfig.model_validate({"transport": "serial", "serialDevice": "/dev/ttyUSB0"})
        network = CompanionConfig.model_validate({"transport": "tcp", "tcpHost": "Radio.local", "tcpPort": 5001})
        assert (serial.address, network.address) == ("serial:///dev/ttyUSB0", "tcp://radio.local:5001")

    @pytest.mark.parametrize(("name", "shown"), [("Shed", "Shed"), ("", "Bluetooth AA:BB:CC:DD:EE:FF")])
    def test_a_bluetooth_companion_is_called_by_its_name_or_address(self, name, shown):
        radio = {"transport": "ble", "bleAddress": "AA:BB:CC:DD:EE:FF", "bleName": name}
        assert CompanionConfig.model_validate(radio).display_name == f"Companion ({shown})"

    @pytest.mark.parametrize("port", [0, 65536])
    def test_tcp_port_out_of_range_is_refused(self, port):
        with pytest.raises(ValidationError):
            CompanionConfig.model_validate({"transport": "tcp", "tcpHost": "10.0.0.2", "tcpPort": port})

    @pytest.mark.parametrize("port", [1, 65535])
    def test_tcp_port_at_its_bounds_is_accepted(self, port):
        companion = CompanionConfig.model_validate({"transport": "tcp", "tcpHost": "10.0.0.2", "tcpPort": port})
        assert companion.tcp_port == port

    def test_unknown_transport_is_refused(self):
        with pytest.raises(ValidationError):
            CompanionConfig.model_validate({"transport": "ble", "serialDevice": "x"})

    def test_unknown_field_is_refused(self):
        with pytest.raises(ValidationError, match="Extra inputs"):
            CompanionConfig.model_validate({"transport": "serial", "serialDevice": "/dev/x", "baud": 115200})


class TestBrokerConfig:
    def test_defaults_listen_to_every_observer_over_plain_tcp(self):
        config = BrokerConfig.model_validate(broker())
        assert (config.port, config.transport, config.topic, config.enabled) == (
            1883,
            "tcp",
            "meshcore/+/+/packets",
            True,
        )

    def test_ipv6_literal_is_a_valid_host(self):
        assert BrokerConfig.model_validate(broker(host="[fd00::1]")).host == "[fd00::1]"

    @pytest.mark.parametrize("broker_id", ["", "has space", "slash/id", "x" * 65])
    def test_bad_id_is_refused(self, broker_id):
        with pytest.raises(ValidationError):
            BrokerConfig.model_validate(broker(broker_id))

    def test_host_with_a_scheme_is_refused(self):
        with pytest.raises(ValidationError, match="without a scheme"):
            BrokerConfig.model_validate(broker(host="mqtts://broker.example"))

    def test_unknown_transport_is_refused(self):
        with pytest.raises(ValidationError):
            BrokerConfig.model_validate(broker(transport="udp"))

    def test_password_is_never_shown_when_printed(self):
        config = BrokerConfig.model_validate(broker(password="hunter2"))
        assert "hunter2" not in repr(config)
        assert config.password.get_secret_value() == "hunter2"

    @pytest.mark.parametrize("topic", ["", "a/#/b", "a/b#", "a/b+/c", "a b", "a\x00b"])
    def test_topic_mqtt_would_not_take_is_refused(self, topic):
        with pytest.raises(ValidationError):
            BrokerConfig.model_validate(broker(topic=topic))

    @pytest.mark.parametrize("topic", ["#", "meshcore/EU/#", "+/+", "meshcore/EU/shed/packets"])
    def test_topic_filters_are_kept(self, topic):
        assert BrokerConfig.model_validate(broker(topic=topic)).topic == topic

    @pytest.mark.parametrize("path", ["mqtt", "", "/a b"])
    def test_bad_websocket_path_is_refused(self, path):
        with pytest.raises(ValidationError):
            BrokerConfig.model_validate(broker(websocketPath=path))

    @pytest.mark.parametrize(
        ("fields", "address"),
        [
            ({"host": "MQTT.Example"}, "tcp://mqtt.example:1883"),
            # The path counts only where it is used.
            ({"websocketPath": "/feed"}, "tcp://192.168.1.20:1883"),
            ({"transport": "wss", "port": 443, "websocketPath": "/feed"}, "wss://192.168.1.20:443/feed"),
        ],
    )
    def test_address_says_where_and_how(self, fields, address):
        assert BrokerConfig.model_validate(broker(**fields)).address == address


class TestChannelKeyConfig:
    def test_key_is_stored_in_lower_case(self):
        key = ChannelKeyConfig.model_validate({"name": "Public", "keyHex": PUBLIC_KEY_HEX.upper()})
        assert key.key_hex == PUBLIC_KEY_HEX

    @pytest.mark.parametrize("key_hex", ["", PUBLIC_KEY_HEX[:-1], PUBLIC_KEY_HEX + "0", "g" * 32])
    def test_key_that_is_not_32_hex_digits_is_refused(self, key_hex):
        with pytest.raises(ValidationError, match="32 hexadecimal digits"):
            ChannelKeyConfig.model_validate({"name": "Public", "keyHex": key_hex})

    def test_nameless_channel_is_refused(self):
        with pytest.raises(ValidationError):
            ChannelKeyConfig.model_validate({"name": "", "keyHex": PUBLIC_KEY_HEX})


class TestMeshcoreConfig:
    def test_empty_document_means_no_sources_and_a_day_of_history(self):
        config = MeshcoreConfig.model_validate({})
        assert config.companion is None
        assert config.brokers == []
        assert config.channel_keys == []
        assert config.retention_minutes == 24 * 60
        assert config.has_source is False

    def test_brokers_must_have_their_own_ids(self):
        with pytest.raises(ValidationError, match="its own id"):
            MeshcoreConfig.model_validate({"brokers": [broker("same"), broker("same")]})

    def test_more_than_the_broker_cap_is_refused(self):
        brokers = [broker(f"b{index}") for index in range(MAX_BROKERS + 1)]
        with pytest.raises(ValidationError):
            MeshcoreConfig.model_validate({"brokers": brokers})
        assert len(MeshcoreConfig.model_validate({"brokers": brokers[:MAX_BROKERS]}).brokers) == MAX_BROKERS

    def test_more_than_the_channel_cap_is_refused(self):
        keys = [{"name": f"c{index}", "keyHex": PUBLIC_KEY_HEX} for index in range(MAX_CHANNEL_KEYS + 1)]
        with pytest.raises(ValidationError):
            MeshcoreConfig.model_validate({"channelKeys": keys})

    @pytest.mark.parametrize("minutes", [0, 7 * 24 * 60 + 1])
    def test_retention_out_of_range_is_refused(self, minutes):
        with pytest.raises(ValidationError):
            MeshcoreConfig.model_validate({"retentionMinutes": minutes})

    @pytest.mark.parametrize("minutes", [1, 7 * 24 * 60])
    def test_retention_at_its_bounds_is_accepted(self, minutes):
        assert MeshcoreConfig.model_validate({"retentionMinutes": minutes}).retention_minutes == minutes

    def test_unknown_top_level_field_is_refused(self):
        with pytest.raises(ValidationError, match="Extra inputs"):
            MeshcoreConfig.model_validate({"broker": [broker()]})

    def test_companion_alone_is_a_source(self):
        config = MeshcoreConfig.model_validate({"companion": {"transport": "serial", "serialDevice": "/dev/ttyACM0"}})
        assert config.has_source is True

    def test_enabled_broker_is_a_source(self):
        assert MeshcoreConfig.model_validate({"brokers": [broker()]}).has_source is True

    def test_only_disabled_brokers_are_no_source(self):
        config = MeshcoreConfig.model_validate({"brokers": [broker(enabled=False)]})
        assert config.has_source is False
