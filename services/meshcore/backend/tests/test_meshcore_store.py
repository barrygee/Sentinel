"""The MeshCore store and its pruning (``sentinel_meshcore.store``, and the container that drives it).

What matters: one packet heard by many is one row with many observations, and
the same hearing twice counts once; only a signed, up-to-date advert makes or
changes a node; pruning removes exactly what is past the retention window,
keeps nodes longer, and never runs on a guessed retention.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time

import meshcore_packets as build
import pytest
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_meshcore import container as container_module
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.store import mesh_store
from sentinel_meshcore.store.engine import create_mesh_engine
from sentinel_meshcore.store.mesh_store import NODE_RETENTION_MS, MeshStore, RecordedPacket
from sentinel_meshcore.store.tables import (
    MeshChannel,
    MeshLink,
    MeshMessage,
    MeshNode,
    MeshObservation,
    MeshPacket,
)

HOUR_MS = 60 * 60 * 1000
START_MS = 1_800_000_000_000


@pytest.fixture()
async def engine(tmp_path):
    engine = create_mesh_engine(tmp_path / "mesh.db")
    yield engine
    await engine.dispose()


@pytest.fixture()
async def container(engine):
    container = MeshcoreContainer(engine, MeshcoreConfig())
    await container.create_tables()
    return container


def heard(raw: bytes, observer: str = "aa", at_ms: int = START_MS, source: str = "mqtt:lan") -> PacketObservation:
    return PacketObservation(source, observer, at_ms, raw, snr=-9.25, rssi=-98)


async def rows(engine, table) -> list:
    async with AsyncSession(engine) as session:
        return list((await session.execute(select(table))).scalars())


async def only_row(engine, table):
    [row] = await rows(engine, table)
    return row


class TestPackets:
    async def test_stores_a_packet_and_how_it_was_heard(self, container, engine):
        recorded = await container.ingest(heard(build.REAL_PACKET))
        assert recorded == RecordedPacket(build.REAL_PACKET_HASH, is_new_packet=True, is_new_observation=True)
        packet = await only_row(engine, MeshPacket)
        assert (packet.packet_hash, packet.payload_type) == (build.REAL_PACKET_HASH, "path")
        assert (packet.source_key, packet.destination_key, packet.channel_name) == ("fc", "8f", None)
        assert json.loads(packet.details) == {"destination_hash": "8f", "source_hash": "fc"}
        assert (packet.observation_count, packet.first_heard_ms, packet.last_heard_ms) == (1, START_MS, START_MS)
        observation = await only_row(engine, MeshObservation)
        assert (observation.packet_hash, observation.observer_key) == (build.REAL_PACKET_HASH, "aa")
        assert (observation.source_id, observation.route_type) == ("mqtt:lan", "transport_flood")
        assert observation.path == "864ae3,bbc37f,39c4ba,6edc9b,e426c0,737843"
        assert (observation.snr, observation.rssi, observation.received_at_ms) == (-9.25, -98, START_MS)
        assert observation.raw_hex == build.REAL_PACKET.hex()

    async def test_other_observers_and_paths_add_to_the_same_packet(self, container, engine):
        await container.ingest(heard(build.packet(build.ACK, b"abcd")))
        other_observer = await container.ingest(heard(build.packet(build.ACK, b"abcd"), observer="bb"))
        other_path = await container.ingest(heard(build.packet(build.ACK, b"abcd", path=b"\x01")))
        assert (other_observer.is_new_packet, other_observer.is_new_observation) == (False, True)
        assert (other_path.is_new_packet, other_path.is_new_observation) == (False, True)
        assert (await only_row(engine, MeshPacket)).observation_count == 3
        assert len(await rows(engine, MeshObservation)) == 3

    async def test_same_hearing_through_a_second_broker_counts_once(self, container, engine):
        await container.ingest(heard(build.REAL_PACKET))
        again = await container.ingest(heard(build.REAL_PACKET, source="mqtt:eu", at_ms=START_MS + 5))
        assert (again.is_new_packet, again.is_new_observation) == (False, False)
        packet = await only_row(engine, MeshPacket)
        assert (packet.observation_count, packet.last_heard_ms) == (1, START_MS)
        assert (await only_row(engine, MeshObservation)).source_id == "mqtt:lan"

    async def test_times_cover_every_hearing_whatever_order_they_arrive_in(self, container, engine):
        for observer, at_ms in (("aa", START_MS), ("bb", START_MS + 7), ("cc", START_MS - 3)):
            await container.ingest(heard(build.REAL_PACKET, observer, at_ms))
        packet = await only_row(engine, MeshPacket)
        assert (packet.first_heard_ms, packet.last_heard_ms) == (START_MS - 3, START_MS + 7)

    async def test_sources_hearing_one_packet_at_once_store_it_once(self, container, engine):
        results = await asyncio.gather(
            *(container.ingest(heard(build.REAL_PACKET, observer=f"{number:02x}")) for number in range(20))
        )
        assert sum(result.is_new_packet for result in results) == 1
        assert (await only_row(engine, MeshPacket)).observation_count == 20

    async def test_anonymous_request_keeps_its_whole_sender(self, container, engine):
        await container.ingest(heard(build.packet(build.ANON_REQ, b"\x24" + bytes(range(32)) + bytes(18))))
        packet = await only_row(engine, MeshPacket)
        assert (packet.source_key, packet.destination_key) == (bytes(range(32)).hex(), "24")

    async def test_malformed_packet_is_dropped(self, container, engine, caplog):
        with caplog.at_level(logging.DEBUG):
            assert await container.ingest(heard(b"\x01\xff")) is None
        assert "malformed packet from mqtt:lan" in caplog.text
        assert await rows(engine, MeshPacket) == []


class TestNodes:
    async def hear_advert(self, container, at_ms=START_MS, **options):
        await container.ingest(heard(build.packet(build.ADVERT, build.advert(**options)), at_ms=at_ms))

    async def test_signed_advert_adds_its_node(self, container, engine):
        await self.hear_advert(container, seed=1, timestamp=500)
        node = await only_row(engine, MeshNode)
        assert (node.public_key, node.name, node.role) == (build.public_key_hex(1), "Hilltop", "repeater")
        assert (node.latitude, node.longitude, node.advert_timestamp) == (54.5, -1.25, 500)
        assert (node.first_heard_ms, node.last_heard_ms) == (START_MS, START_MS)
        assert (await only_row(engine, MeshPacket)).source_key == build.public_key_hex(1)

    async def test_forged_advert_is_kept_as_a_packet_but_adds_no_node(self, container, engine):
        await self.hear_advert(container, forged=True)
        assert await rows(engine, MeshNode) == []
        assert len(await rows(engine, MeshPacket)) == 1

    async def test_forged_advert_cannot_change_a_known_node(self, container, engine):
        await self.hear_advert(container, timestamp=1)
        await self.hear_advert(container, timestamp=2, content=build.app_data(name="Hijacked"), forged=True)
        assert (await only_row(engine, MeshNode)).name == "Hilltop"

    async def test_newer_advert_replaces_everything_including_a_withdrawn_position(self, container, engine):
        await self.hear_advert(container, timestamp=1)
        renamed = build.app_data(name="Valley", role=3, position=None)
        await self.hear_advert(container, START_MS + 9, timestamp=2, content=renamed)
        node = await only_row(engine, MeshNode)
        assert (node.name, node.role, node.latitude, node.longitude) == ("Valley", "room", None, None)
        assert (node.first_heard_ms, node.last_heard_ms) == (START_MS, START_MS + 9)

    async def test_older_advert_sent_again_changes_nothing(self, container, engine):
        await self.hear_advert(container, timestamp=10)
        await self.hear_advert(container, START_MS + 9, timestamp=9, content=build.app_data(name="Old name"))
        node = await only_row(engine, MeshNode)
        assert (node.name, node.advert_timestamp, node.last_heard_ms) == ("Hilltop", 10, START_MS)


class TestChannelsAndMessages:
    async def test_readable_message_is_stored_as_received(self, container, engine):
        await container.ingest(heard(build.packet(build.GRP_TXT, build.channel_text("Alice: hello"))))
        message = await only_row(engine, MeshMessage)
        assert (message.direction, message.status, message.channel_name) == ("in", "received", "Public")
        assert (message.sender_name, message.text, message.sender_timestamp) == ("Alice", "hello", 1_700_000_000)
        assert (message.peer_public_key, message.recorded_at_ms) == (None, START_MS)
        packet = await only_row(engine, MeshPacket)
        assert (message.packet_hash, packet.channel_name) == (packet.packet_hash, "Public")

    async def test_message_heard_by_many_is_stored_once(self, container, engine):
        raw = build.packet(build.GRP_TXT, build.channel_text("Alice: hello"))
        await container.ingest(heard(raw))
        await container.ingest(heard(raw, observer="bb"))
        assert len(await rows(engine, MeshMessage)) == 1
        assert (await only_row(engine, MeshChannel)).packet_count == 1

    async def test_counts_packets_per_channel(self, container, engine):
        for offset, message in enumerate(("Alice: one", "Alice: two")):
            raw = build.packet(build.GRP_TXT, build.channel_text(message))
            await container.ingest(heard(raw, at_ms=START_MS + offset))
        channel = await only_row(engine, MeshChannel)
        assert (channel.channel_hash, channel.name, channel.packet_count) == ("11", "Public", 2)
        assert (channel.first_heard_ms, channel.last_heard_ms) == (START_MS, START_MS + 1)

    async def test_unreadable_channel_is_counted_without_a_name_or_message(self, container, engine):
        await container.ingest(
            heard(build.packet(build.GRP_TXT, build.channel_text("Bob: secret", key=build.OPERATOR_KEY)))
        )
        assert (await only_row(engine, MeshChannel)).name == ""
        assert await rows(engine, MeshMessage) == []

    async def test_key_set_later_opens_the_next_message_and_refusal_drops_it(self, container, engine):
        def message(body: str) -> PacketObservation:
            return heard(build.packet(build.GRP_TXT, build.channel_text(body, key=build.OPERATOR_KEY)))

        keys = {"channelKeys": [{"name": "Family", "keyHex": build.OPERATOR_KEY.hex()}]}
        container.apply_config(MeshcoreConfig.model_validate(keys))
        await container.ingest(message("Bob: one"))
        container.refuse_config("bad")
        await container.ingest(message("Bob: two"))
        assert [(row.channel_name, row.text) for row in await rows(engine, MeshMessage)] == [("Family", "one")]


class TestPrune:
    @pytest.fixture()
    async def store(self, engine, container):
        """A store holding one of everything, all heard at START_MS."""
        await container.ingest(heard(build.packet(build.ADVERT, build.advert())))
        await container.ingest(heard(build.packet(build.GRP_TXT, build.channel_text("Alice: hello"))))
        async with AsyncSession(engine) as session, session.begin():
            session.add(
                MeshLink(
                    from_public_key="aa",
                    to_public_key="bb",
                    packet_count=1,
                    first_heard_ms=START_MS,
                    last_heard_ms=START_MS,
                )
            )
        return MeshStore(engine)

    async def count(self, engine) -> dict[str, int]:
        tables = (MeshPacket, MeshObservation, MeshMessage, MeshChannel, MeshLink, MeshNode)
        return {table.__tablename__: len(await rows(engine, table)) for table in tables}

    async def test_keeps_everything_up_to_the_retention_window(self, store, engine):
        before = await self.count(engine)
        assert min(before.values()) >= 1
        assert await store.prune(START_MS + 24 * HOUR_MS, 24 * HOUR_MS) == 0
        assert await self.count(engine) == before

    async def test_past_the_window_only_nodes_are_left(self, store, engine):
        assert await store.prune(START_MS + 24 * HOUR_MS + 1, 24 * HOUR_MS) == 2
        counts = await self.count(engine)
        assert counts.pop("mesh_nodes") == 1
        assert set(counts.values()) == {0}

    @pytest.mark.parametrize(("extra_ms", "nodes_left"), [(0, 1), (1, 0)])
    async def test_nodes_go_after_their_own_window(self, store, engine, extra_ms, nodes_left):
        await store.prune(START_MS + NODE_RETENTION_MS + extra_ms, HOUR_MS)
        assert len(await rows(engine, MeshNode)) == nodes_left

    async def test_nodes_outlast_a_longer_retention_too(self, store, engine):
        await store.prune(START_MS + NODE_RETENTION_MS + 1, NODE_RETENTION_MS + 1)
        assert len(await rows(engine, MeshNode)) == 1

    async def test_a_packet_still_being_heard_keeps_its_first_observation(self, store, container, engine):
        raw = build.packet(build.ACK, b"abcd")
        await container.ingest(heard(raw))
        await container.ingest(heard(raw, observer="bb", at_ms=START_MS + HOUR_MS))
        await store.prune(START_MS + HOUR_MS + 1, HOUR_MS)
        assert (await only_row(engine, MeshPacket)).payload_type == "ack"
        assert len(await rows(engine, MeshObservation)) == 2

    @pytest.mark.parametrize(
        ("age_ms", "texts_left"),
        [(HOUR_MS, ["ours"]), (HOUR_MS + 1, [])],
    )
    async def test_a_short_history_still_keeps_an_hour_of_what_we_sent(self, store, engine, age_ms, texts_left):
        # The limit on transmitting time is worked out from them.
        async with AsyncSession(engine) as session:
            await session.execute(delete(MeshMessage))
            for direction, words in (("out", "ours"), ("in", "theirs")):
                session.add(
                    MeshMessage(
                        direction=direction,
                        status="sent",
                        text=words,
                        sender_timestamp=START_MS // 1000,
                        recorded_at_ms=START_MS,
                    )
                )
            await session.commit()
        await store.prune(START_MS + age_ms, 60_000)
        assert [message.text for message in await rows(engine, MeshMessage)] == texts_left

    async def test_caps_drop_the_oldest(self, store, container, engine, monkeypatch):
        await container.ingest(heard(build.packet(build.ADVERT, build.advert(seed=2)), at_ms=START_MS + 1))
        monkeypatch.setattr(mesh_store, "MAX_PACKETS", 1)
        monkeypatch.setattr(mesh_store, "MAX_NODES", 1)
        assert await store.prune(START_MS + 1, HOUR_MS) == 2
        assert (await only_row(engine, MeshPacket)).source_key == build.public_key_hex(2)
        assert (await only_row(engine, MeshNode)).public_key == build.public_key_hex(2)
        assert len(await rows(engine, MeshObservation)) == 1


class TestRetention:
    async def hear_hours_ago(self, container, hours: float) -> None:
        await container.ingest(heard(build.REAL_PACKET, at_ms=int(time.time() * 1000 - hours * HOUR_MS)))

    async def test_prunes_by_the_configured_hours(self, container, engine):
        await self.hear_hours_ago(container, 30)
        container.apply_config(MeshcoreConfig.model_validate({"retentionMinutes": 48 * 60}))
        await container.prune_expired()
        assert len(await rows(engine, MeshPacket)) == 1
        container.apply_config(MeshcoreConfig.model_validate({"retentionMinutes": 24 * 60}))
        await container.prune_expired()
        assert await rows(engine, MeshPacket) == []

    async def test_nothing_is_pruned_before_a_configuration_arrives(self, engine):
        container = MeshcoreContainer(engine)
        await container.create_tables()
        await self.hear_hours_ago(container, 1000)
        await container.prune_expired()
        assert len(await rows(engine, MeshPacket)) == 1

    async def test_nothing_is_pruned_while_the_configuration_is_refused(self, container, engine):
        await self.hear_hours_ago(container, 1000)
        container.refuse_config("retentionMinutes: too big")
        await container.prune_expired()
        assert len(await rows(engine, MeshPacket)) == 1

    async def test_prunes_repeatedly_and_survives_a_failure(self, container, monkeypatch, caplog):
        monkeypatch.setattr(container_module, "PRUNE_INTERVAL_S", 0)
        runs = 0
        pruned_twice = asyncio.Event()

        async def flaky_prune() -> None:
            nonlocal runs
            runs += 1
            if runs == 1:
                raise RuntimeError("database is locked")
            pruned_twice.set()

        monkeypatch.setattr(container, "prune_expired", flaky_prune)
        with caplog.at_level(logging.ERROR):
            await container.start()
            await asyncio.wait_for(pruned_twice.wait(), timeout=2)
            await container.stop()
        assert "pruning failed" in caplog.text
        runs_when_stopped = runs
        await asyncio.sleep(0.01)
        assert runs == runs_when_stopped

    @pytest.mark.parametrize(("minutes", "expected_s"), [(1, 30), (15, 90), (100, 600), (10_080, 600)])
    def test_a_short_history_is_pruned_more_often(self, container, minutes, expected_s):
        container.apply_config(MeshcoreConfig.model_validate({"retentionMinutes": minutes}))
        assert container._prune_interval_s() == expected_s

    def test_prunes_at_the_usual_pace_while_the_configuration_is_refused(self, container):
        container.refuse_config("retentionMinutes: too big")
        assert container._prune_interval_s() == 600

    async def test_starting_twice_runs_one_loop_and_stopping_twice_is_harmless(self, container, monkeypatch):
        runs = []

        async def counting_prune() -> None:
            runs.append(1)

        monkeypatch.setattr(container, "prune_expired", counting_prune)
        await container.start()
        await container.start()
        await asyncio.sleep(0.01)
        await container.stop()
        await container.stop()
        assert runs == [1]


class TestTables:
    async def test_creating_them_again_keeps_what_is_there(self, container, engine):
        await container.ingest(heard(build.REAL_PACKET))
        await container.create_tables()
        assert len(await rows(engine, MeshPacket)) == 1

    async def test_standalone_database_lets_readers_carry_on_during_a_write(self, engine):
        async with engine.connect() as connection:
            assert (await connection.execute(text("PRAGMA journal_mode"))).scalar() == "wal"
            assert (await connection.execute(text("PRAGMA busy_timeout"))).scalar() == 5000
