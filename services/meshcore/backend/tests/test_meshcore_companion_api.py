"""What the container and its API make of a companion radio (``container``, ``api.companion_routes``).

What matters: nodes and messages the radio reports are stored once, whichever
way they came; a node we heard ourselves isn't overwritten by older news; the PIN
is write-only and belongs to one radio; and the scan says why when it can't run.
"""

from __future__ import annotations

import asyncio
import time

import httpx
import meshcore_packets as build
import pytest
from fastapi import FastAPI
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_meshcore.api import companion_routes
from sentinel_meshcore.api.router import create_meshcore_router
from sentinel_meshcore.config import BrokerConfig, MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.radio_reports import ReportedMessage
from sentinel_meshcore.reported_node import ReportedNode
from sentinel_meshcore.sources.bluetooth import BluetoothUnavailableError, NearbyRadio
from sentinel_meshcore.sources.companion import CompanionSource
from sentinel_meshcore.sources.mqtt import MqttBrokerSource
from sentinel_meshcore.store.engine import create_mesh_engine
from sentinel_meshcore.store.mesh_store import NODE_RETENTION_MS
from sentinel_meshcore.store.tables import MeshMessage, MeshNode

OWN_KEY = "aa" * 32
PEER_KEY = "bb" * 32
TEST_CHANNEL = ChannelKey("#test", bytes(range(16)))
SENT_AT = 1_700_000_000
RADIO = {"transport": "ble", "bleAddress": "AA:BB:CC:DD:EE:FF"}


@pytest.fixture()
async def engine(tmp_path):
    engine = create_mesh_engine(tmp_path / "mesh.db")
    yield engine
    await engine.dispose()


@pytest.fixture()
async def container(engine):
    container = MeshcoreContainer(engine, MeshcoreConfig.model_validate({"companion": RADIO}))
    await container.create_tables()
    return container


@pytest.fixture()
async def client(container):
    app = FastAPI()
    app.include_router(create_meshcore_router(container))
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app), base_url="http://sentinel") as client:
        yield client


def reported(key: str = PEER_KEY, name: str | None = "Hill", **fields) -> ReportedNode:
    values = {
        "role": "repeater",
        "latitude": 56.0,
        "longitude": -3.4,
        "advert_timestamp": 1_000,
        "last_heard_ms": int(time.time() * 1000),
        **fields,
    }
    return ReportedNode(public_key=key, name=name, **values)


def heard(raw: bytes, source: str = "companion", observer: str = OWN_KEY) -> PacketObservation:
    return PacketObservation(source, observer, int(time.time() * 1000), raw, snr=6.25, rssi=-91)


async def rows(engine, table) -> list:
    async with AsyncSession(engine) as session:
        return list(await session.scalars(select(table).order_by(table.__table__.primary_key.columns.values()[0])))


class TestNodes:
    async def test_are_stored_and_sent_to_open_maps(self, container, engine):
        await container.learn_nodes([reported()])
        stream = container.live.open()
        await anext(stream)
        await container.learn_nodes([reported(name="Hill 2", advert_timestamp=2_000)])
        assert '"name":"Hill 2"' in (await anext(stream)).replace(": ", ":")
        await stream.aclose()
        assert [(node.name, node.advert_timestamp) for node in await rows(engine, MeshNode)] == [("Hill 2", 2_000)]

    async def test_older_news_does_not_replace_what_we_heard(self, container, engine):
        await container.learn_nodes([reported(advert_timestamp=2_000)])
        await container.learn_nodes([reported(name="Old", advert_timestamp=2_000)])
        assert [node.name for node in await rows(engine, MeshNode)] == ["Hill"]

    async def test_the_radio_itself_is_always_brought_up_to_date(self, container, engine):
        for name in ("Base", "Renamed"):
            await container.learn_nodes([reported(OWN_KEY, name, advert_timestamp=0)])
        assert [node.name for node in await rows(engine, MeshNode)] == ["Renamed"]

    async def test_one_last_heard_too_long_ago_is_left_out(self, container, engine):
        long_ago = int(time.time() * 1000) - NODE_RETENTION_MS - 60_000
        await container.learn_nodes([reported(last_heard_ms=long_ago)])
        assert await rows(engine, MeshNode) == []

    async def test_the_radios_own_advert_passed_back_changes_nothing(self, container, engine):
        own_key = build.public_key_hex()
        await container.learn_nodes([reported(own_key, "Base", advert_timestamp=0)])
        advert = build.packet(build.ADVERT, build.advert(content=build.app_data("Base", position=None)))
        await container.ingest(heard(advert, observer=own_key))
        node = (await rows(engine, MeshNode))[0]
        assert (node.latitude, node.advert_timestamp) == (56.0, 0)


class TestMessages:
    def channel_packet(self) -> bytes:
        text = build.channel_text("Bob: hello", SENT_AT, key=TEST_CHANNEL.key)
        return build.packet(build.GRP_TXT, text)

    async def test_a_channel_message_is_split_from_its_sender(self, container, engine):
        await container.take_message(ReportedMessage("Bob: hello", SENT_AT, channel=TEST_CHANNEL))
        message = (await rows(engine, MeshMessage))[0]
        assert (message.sender_name, message.text, message.channel_name) == ("Bob", "hello", "#test")
        assert (message.direction, message.status, message.packet_hash) == ("in", "received", None)

    async def test_uses_the_operators_own_name_for_a_channel(self, container, engine):
        keys = [{"name": "Family", "keyHex": TEST_CHANNEL.key.hex()}]
        container.apply_config(MeshcoreConfig.model_validate({"companion": RADIO, "channelKeys": keys}))
        await container.take_message(ReportedMessage("Bob: hello", SENT_AT, channel=TEST_CHANNEL))
        assert (await rows(engine, MeshMessage))[0].channel_name == "Family"

    @pytest.mark.parametrize("packet_first", [True, False])
    async def test_is_stored_once_with_its_packet_whichever_comes_first(self, container, engine, packet_first):
        container.learn_channels([TEST_CHANNEL])
        handed_over = ReportedMessage("Bob: hello", SENT_AT, channel=TEST_CHANNEL)
        if packet_first:
            await container.ingest(heard(self.channel_packet()))
            await container.take_message(handed_over)
        else:
            await container.take_message(handed_over)
            await container.ingest(heard(self.channel_packet()))
        messages = await rows(engine, MeshMessage)
        assert [(message.text, message.packet_hash is not None) for message in messages] == [("hello", True)]

    async def test_a_direct_message_names_the_contact(self, container, engine):
        await container.learn_nodes([reported()])
        await container.take_message(ReportedMessage("hi", SENT_AT, peer_key_prefix=PEER_KEY[:12]))
        message = (await rows(engine, MeshMessage))[0]
        assert (message.sender_name, message.peer_public_key) == ("Hill", PEER_KEY)

    async def test_a_direct_message_from_a_stranger_keeps_what_is_known_of_their_key(self, container, engine):
        await container.take_message(ReportedMessage("hi", SENT_AT, peer_key_prefix="cc" * 6))
        message = (await rows(engine, MeshMessage))[0]
        assert (message.sender_name, message.peer_public_key) == (None, "cc" * 6)

    async def test_a_room_post_names_its_author_not_the_room(self, container, engine):
        await container.learn_nodes([reported(name="Room"), reported("cc" * 32, "Ann")])
        await container.take_message(
            ReportedMessage("hi", SENT_AT, peer_key_prefix=PEER_KEY[:12], author_key_prefix="cc" * 4)
        )
        message = (await rows(engine, MeshMessage))[0]
        assert (message.sender_name, message.peer_public_key) == ("Ann", PEER_KEY)

    async def test_a_key_start_two_nodes_share_names_neither(self, container, engine):
        await container.learn_nodes([reported("cc" * 32, "Ann"), reported("cc" * 31 + "dd", "Bea")])
        await container.take_message(ReportedMessage("hi", SENT_AT, peer_key_prefix="cc" * 6))
        assert (await rows(engine, MeshMessage))[0].sender_name is None

    async def test_a_message_from_nobody_known_at_all(self, container, engine):
        await container.take_message(ReportedMessage("hi", SENT_AT))
        assert (await rows(engine, MeshMessage))[0].peer_public_key is None


class TestChannels:
    async def readable(self, container) -> bool:
        body = f"Bob: {time.monotonic_ns()}"
        raw = build.packet(build.GRP_TXT, build.channel_text(body, SENT_AT, key=TEST_CHANNEL.key))
        await container.ingest(heard(raw))
        return body.removeprefix("Bob: ") in [
            message.text for message in await container.reader.messages(channel_name=None, since_ms=None, limit=100)
        ]

    async def test_the_radios_channels_last_until_another_radio_is_set(self, container):
        assert not await self.readable(container)
        container.learn_channels([TEST_CHANNEL])
        assert await self.readable(container)
        container.apply_config(MeshcoreConfig.model_validate({"companion": RADIO, "retentionMinutes": 120}))
        assert await self.readable(container)
        container.apply_config(MeshcoreConfig.model_validate({"companion": {**RADIO, "readMessages": False}}))
        assert not await self.readable(container)


class TestPin:
    async def test_shows_only_as_set_and_empty_forgets_it(self, container, client):
        assert (await client.put("/companion/pin", json={"pin": "123456"})).status_code == 204
        status = await client.get("/status")
        assert status.json()["sources"][0]["passwordSet"] is True
        assert "123456" not in status.text
        assert (await client.put("/companion/pin", json={"pin": ""})).status_code == 204
        assert (await client.get("/status")).json()["sources"][0]["passwordSet"] is False

    async def test_belongs_to_the_radio_it_was_entered_for(self, container, client):
        await client.put("/companion/pin", json={"pin": "123456"})
        other = {"transport": "ble", "bleAddress": "11:22:33:44:55:66"}
        container.apply_config(MeshcoreConfig.model_validate({"companion": other}))
        assert container.source_statuses()[0].password_set is False

    @pytest.mark.parametrize("pin", ["12345", "1234567", "12345a", "١٢٣٤٥٦", None])
    async def test_anything_but_six_digits_is_refused(self, client, pin):
        assert (await client.put("/companion/pin", json={"pin": pin})).status_code == 422

    @pytest.mark.parametrize("config", [{}, {"companion": {"transport": "tcp", "tcpHost": "radio.local"}}])
    async def test_without_a_bluetooth_radio_there_is_nothing_to_set(self, container, client, config):
        container.apply_config(MeshcoreConfig.model_validate(config))
        assert (await client.put("/companion/pin", json={"pin": "123456"})).status_code == 404


class TestScan:
    async def test_lists_the_radios_found(self, client, monkeypatch):
        async def find():
            return [NearbyRadio("AA:BB:CC:DD:EE:FF", "MeshCore-T096", -58)]

        monkeypatch.setattr(companion_routes, "find_radios", find)
        response = await client.post("/companion/scan")
        assert response.json() == {"radios": [{"address": "AA:BB:CC:DD:EE:FF", "name": "MeshCore-T096", "rssi": -58}]}

    async def test_says_why_it_could_not_scan(self, client, monkeypatch):
        async def find():
            raise BluetoothUnavailableError("Bluetooth is off")

        monkeypatch.setattr(companion_routes, "find_radios", find)
        response = await client.post("/companion/scan")
        assert (response.status_code, response.json()) == (503, {"detail": "Bluetooth is off"})

    async def test_one_scan_at_a_time(self, client, monkeypatch):
        started, finish = asyncio.Event(), asyncio.Event()

        async def find():
            started.set()
            await finish.wait()
            return []

        monkeypatch.setattr(companion_routes, "find_radios", find)
        first = asyncio.create_task(client.post("/companion/scan"))
        await started.wait()
        assert (await client.post("/companion/scan")).status_code == 409
        finish.set()
        assert (await first).status_code == 200
        assert (await client.post("/companion/scan")).status_code == 200


def test_each_kind_of_source_is_made_as_its_own(container):
    broker = BrokerConfig(id="lan", host="10.0.0.5")
    assert isinstance(container._make_source(container.config.companion, "123456"), CompanionSource)
    assert isinstance(container._make_source(broker, ""), MqttBrokerSource)
