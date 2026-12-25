"""The map and log API over real stored packets, and the live events (``api``, ``packet_log``, ``mesh_reader``).

Packets go in as a source would hand them over and are read back through HTTP.
What matters: each filter finds its packets and no others, routes improve as
nodes advert, forged senders are never shown, and a live event is exactly what
the log would show.
"""

from __future__ import annotations

import asyncio
import json

import httpx
import meshcore_packets as build
import pytest
from fastapi import FastAPI

from sentinel_meshcore import packet_log as packet_log_module
from sentinel_meshcore.api.router import create_meshcore_router
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.live import broadcaster as broadcaster_module
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.store import mesh_store
from sentinel_meshcore.store.engine import create_mesh_engine
from sentinel_meshcore.topology.directory import KnownNode

START_MS = 1_800_000_000_000
COMPANION_ROLE, REPEATER_ROLE = 1, 2
WALKER, HILL, PEAK, LISTENER = 1, 2, 3, 4  # node seeds
KEYS = {seed: build.public_key_hex(seed) for seed in (WALKER, HILL, PEAK, LISTENER)}
STRANGER_KEY = "ee" * 32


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


@pytest.fixture()
async def client(container):
    app = FastAPI()
    app.include_router(create_meshcore_router(container), prefix="/mesh")
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://mesh.test/mesh") as client:
        yield client


def heard(raw: bytes, observer_key: str = KEYS[LISTENER], at_ms: int = START_MS) -> PacketObservation:
    return PacketObservation("mqtt:lan", observer_key, at_ms, raw, snr=-9.25, rssi=-98)


def hop(seed: int, digits: int = 6) -> bytes:
    return bytes.fromhex(KEYS[seed][:digits])


async def advertise(container, seed: int, name: str, longitude: float, role: int = REPEATER_ROLE, **options) -> str:
    """Let a node announce itself, heard by a stranger, and return the packet's hash."""
    content = build.app_data(name, role=role, position=(54.0, longitude))
    raw = build.packet(build.ADVERT, build.advert(seed, content=content, **options))
    return (await container.ingest(heard(raw, observer_key=STRANGER_KEY))).packet_hash


@pytest.fixture()
async def known_nodes(container):
    """Four nodes some 20 km apart, west to east."""
    await advertise(container, WALKER, "Walker", 0.0, role=COMPANION_ROLE)
    await advertise(container, HILL, "Hill", 0.3)
    await advertise(container, PEAK, "Peak", 0.6)
    await advertise(container, LISTENER, "Listener", 0.9)


async def ingest(container, *args, **options) -> str:
    return (await container.ingest(heard(*args, **options))).packet_hash


def flooded_text(text: str, *seeds: int, sender: str = "Walker") -> bytes:
    path = b"".join(hop(seed) for seed in seeds)
    return build.packet(build.GRP_TXT, build.channel_text(f"{sender}: {text}"), path=path, hash_size=3)


def direct_text(destination_byte: str, source_byte: str, body: bytes = b"\1\2body", **options) -> bytes:
    return build.packet(build.TXT_MSG, bytes.fromhex(destination_byte + source_byte) + body, **options)


async def found(client, **parameters) -> list[str]:
    response = await client.get("/packets", params=parameters)
    assert response.status_code == 200, response.text
    return [packet["hash"] for packet in response.json()["packets"]]


class TestNodesAndLinks:
    async def test_nodes_as_they_announced_themselves(self, client, container):
        await advertise(container, HILL, "Hill", 0.3)
        assert (await client.get("/nodes")).json() == {
            "nodes": [
                {
                    "publicKey": KEYS[HILL],
                    "name": "Hill",
                    "role": "repeater",
                    "latitude": 54.0,
                    "longitude": 0.3,
                    "firstHeardAt": START_MS,
                    "lastHeardAt": START_MS,
                    "lastActiveAt": START_MS,
                }
            ]
        }

    async def test_passing_a_packet_on_makes_both_ends_active(self, client, container, known_nodes):
        await ingest(container, flooded_text("hi", HILL, PEAK), at_ms=START_MS + 5_000)
        nodes = {node["name"]: node for node in (await client.get("/nodes")).json()["nodes"]}
        assert {name: node["lastActiveAt"] - START_MS for name, node in nodes.items()} == {
            # A message only claims its sender's name, so it is no proof that Walker was there.
            "Walker": 0,
            "Hill": 5_000,
            "Peak": 5_000,
            "Listener": 5_000,
        }
        assert nodes["Hill"]["lastHeardAt"] == START_MS

    async def test_links_count_packets_not_observers(self, client, container, known_nodes):
        first = flooded_text("one", HILL, PEAK)
        await ingest(container, first, at_ms=START_MS + 1)
        await ingest(container, first, observer_key=STRANGER_KEY, at_ms=START_MS + 2)
        await ingest(container, flooded_text("two", HILL, PEAK), at_ms=START_MS + 9)
        links = (await client.get("/links")).json()["links"]
        assert {"fromPublicKey": KEYS[HILL], "toPublicKey": KEYS[PEAK], "packetCount": 2} == {
            key: links[0][key] for key in ("fromPublicKey", "toPublicKey", "packetCount")
        }
        assert (links[0]["firstHeardAt"], links[0]["lastHeardAt"]) == (START_MS + 1, START_MS + 9)
        assert {(link["fromPublicKey"], link["toPublicKey"]) for link in links} == {
            (KEYS[HILL], KEYS[PEAK]),
            (KEYS[PEAK], KEYS[LISTENER]),
        }

    async def test_links_since_and_limit(self, client, container, known_nodes):
        await ingest(container, flooded_text("old", HILL), at_ms=START_MS)
        await ingest(container, flooded_text("new", PEAK), at_ms=START_MS + 10)
        recent = (await client.get("/links", params={"since": START_MS + 10})).json()["links"]
        assert [link["fromPublicKey"] for link in recent] == [KEYS[PEAK]]
        assert len((await client.get("/links", params={"limit": 1})).json()["links"]) == 1

    async def test_link_cap_drops_the_oldest(self, client, container, known_nodes, monkeypatch):
        await ingest(container, flooded_text("old", HILL), at_ms=START_MS)
        await ingest(container, flooded_text("new", PEAK), at_ms=START_MS + 10)
        monkeypatch.setattr(mesh_store, "MAX_LINKS", 1)
        await container._store.prune(START_MS + 10, 60_000)
        links = (await client.get("/links")).json()["links"]
        assert [link["fromPublicKey"] for link in links] == [KEYS[PEAK]]


class TestPacketRow:
    async def test_a_channel_message_with_its_route(self, client, container, known_nodes):
        packet_hash = await ingest(container, flooded_text("hello", HILL, PEAK), at_ms=START_MS + 5)
        body = (await client.get("/packets", params={"type": "grp_txt"})).json()
        assert body["hasMore"] is False
        [packet] = body["packets"]
        assert (packet["hash"], packet["type"], packet["channelName"]) == (packet_hash, "grp_txt", "Public")
        assert packet["message"] == {"senderName": "Walker", "text": "hello", "senderTimestamp": 1_700_000_000}
        assert (packet["observationCount"], packet["firstHeardAt"]) == (1, START_MS + 5)
        assert packet["destination"] is None
        assert packet["sender"] == {
            "kind": "sender",
            "namedAs": "Walker",
            "publicKey": KEYS[WALKER],
            "name": "Walker",
            "latitude": 54.0,
            "longitude": 0.0,
            "ambiguous": True,
            "candidates": [{"publicKey": KEYS[WALKER], "name": "Walker"}],
        }
        hearing = packet["hearing"]
        assert hearing["path"] == [KEYS[HILL][:6], KEYS[PEAK][:6]]
        assert (hearing["sourceId"], hearing["routeType"]) == ("mqtt:lan", "flood")
        assert (hearing["snr"], hearing["rssi"], hearing["receivedAt"]) == (-9.25, -98, START_MS + 5)
        assert hearing["rawHex"] == flooded_text("hello", HILL, PEAK).hex()
        assert hearing["observer"]["name"] == "Listener"
        assert hearing["route"]["meaning"] == "travelled"
        assert [stop["name"] for stop in hearing["route"]["stops"]] == ["Walker", "Hill", "Peak", "Listener"]

    async def test_a_path_gains_names_as_its_nodes_advert(self, client, container):
        await ingest(container, flooded_text("hello", HILL))

        async def first_hop() -> dict:
            [packet] = (await client.get("/packets", params={"type": "grp_txt"})).json()["packets"]
            return next(stop for stop in packet["hearing"]["route"]["stops"] if stop["kind"] == "hop")

        assert ((await first_hop())["name"], (await first_hop())["publicKey"]) == (None, None)
        await advertise(container, HILL, "Hill", 0.3)
        assert (await first_hop())["name"] == "Hill"

    async def test_a_forged_advert_names_no_sender(self, client, container, known_nodes):
        forged = await advertise(container, HILL, "Fake", 0.3, forged=True, timestamp=9_999)
        packet = (await client.get(f"/packets/{forged}")).json()
        assert packet["details"]["signature_valid"] is False
        assert [stop["kind"] for stop in packet["hearings"][0]["route"]["stops"]] == ["observer"]
        assert forged not in await found(client, sender=KEYS[HILL])

    async def test_a_trace_shows_only_the_hops_done(self, client, container, known_nodes):
        payload = b"TAG!AUTH" + bytes([1]) + hop(HILL, 4) + hop(PEAK, 4)
        one_done = build.packet(build.TRACE, payload, route=build.DIRECT, path=bytes([20]))
        packet_hash = await ingest(container, one_done)
        [hearing] = (await client.get(f"/packets/{packet_hash}")).json()["hearings"]
        assert [stop["name"] for stop in hearing["route"]["stops"]] == ["Hill", "Listener"]
        assert await found(client, via=KEYS[HILL]) == [packet_hash]
        assert await found(client, via=KEYS[PEAK]) == []


class TestFilters:
    async def test_latest_heard_first_and_limited(self, client, container):
        hashes = [await ingest(container, flooded_text(str(number)), at_ms=START_MS + number) for number in range(3)]
        assert await found(client) == hashes[::-1]
        body = (await client.get("/packets", params={"limit": 2})).json()
        assert [packet["hash"] for packet in body["packets"]] == [hashes[2], hashes[1]]
        assert body["hasMore"] is True
        assert (await client.get("/packets", params={"limit": 3})).json()["hasMore"] is False

    async def test_type_and_since(self, client, container, known_nodes):
        text = await ingest(container, flooded_text("x"), at_ms=START_MS + 10)
        direct = await ingest(container, direct_text("aa", "bb"), at_ms=START_MS + 20)
        assert await found(client, type="grp_txt") == [text]
        assert await found(client, type=["grp_txt", "txt_msg"]) == [direct, text]
        assert await found(client, since=START_MS + 20) == [direct]

    async def test_sender_by_key_first_byte_and_claimed_name(self, client, container, known_nodes):
        by_byte = await ingest(container, direct_text("aa", KEYS[WALKER][:2]), at_ms=START_MS + 1)
        by_name = await ingest(container, flooded_text("mine"), at_ms=START_MS + 2)
        await ingest(container, flooded_text("theirs", sender="Someone"), at_ms=START_MS + 3)
        await ingest(container, direct_text("aa", "00"), at_ms=START_MS + 4)
        advert_hash = (await found(client, sender=KEYS[WALKER]))[-1]
        assert await found(client, sender=KEYS[WALKER].upper()) == [by_name, by_byte, advert_hash]
        assert await found(client, sender=KEYS[WALKER], type="advert") == [advert_hash]

    async def test_a_nameless_or_unknown_sender_is_found_by_key_alone(self, client, container):
        request = build.packet(build.ANON_REQ, b"\xaa" + bytes.fromhex(STRANGER_KEY) + b"\1\2body")
        packet_hash = await ingest(container, request)
        await ingest(container, flooded_text("x"))
        assert await found(client, sender=STRANGER_KEY) == [packet_hash]

    async def test_sender_name_needs_no_known_node(self, client, container):
        theirs = await ingest(container, flooded_text("hi", sender="Someone"))
        await ingest(container, flooded_text("hi", sender="Another"))
        assert await found(client, senderName="Someone") == [theirs]
        # With a key as well, either will do.
        assert await found(client, senderName="Someone", sender=STRANGER_KEY) == [theirs]

    async def test_a_short_name_the_route_rules_out_is_not_matched(self, client, container, known_nodes):
        """Two repeaters share a first byte; the path only makes sense through the near one."""
        container._directory.put(
            KnownNode(KEYS[HILL][:2] + "0" * 62, "Far", "repeater", 54.0, 20.0, last_heard_ms=START_MS)
        )
        raw = build.packet(build.GRP_TXT, build.channel_text("x"), path=hop(HILL, 2))
        packet_hash = await ingest(container, raw)
        assert await found(client, via=KEYS[HILL]) == [packet_hash]
        assert await found(client, via=KEYS[HILL][:2] + "0" * 62) == []

    async def test_a_sender_the_route_settles_is_not_matched_to_its_namesake(self, client, container, known_nodes):
        """Heard with no hops between, so of two nodes sharing a first byte only the near one can have sent it."""
        far_key = KEYS[PEAK][:2] + "0" * 62
        container._directory.put(KnownNode(far_key, "Far", "repeater", 54.0, 20.0, last_heard_ms=START_MS))
        packet_hash = await ingest(container, direct_text("aa", KEYS[PEAK][:2]), at_ms=START_MS + 1)
        assert await found(client, sender=KEYS[PEAK], type="txt_msg") == [packet_hash]
        assert await found(client, sender=far_key) == []

    async def test_receiver_is_the_destination_or_who_heard_it(self, client, container, known_nodes):
        to_walker = await ingest(container, direct_text(KEYS[WALKER][:2], "00"), observer_key=STRANGER_KEY)
        overheard = await ingest(container, flooded_text("x"), at_ms=START_MS + 1)
        assert await found(client, receiver=KEYS[WALKER]) == [to_walker]
        assert await found(client, receiver=KEYS[LISTENER]) == [overheard]

    async def test_via_a_repeater_whatever_the_name_length(self, client, container, known_nodes):
        expected = []
        for size in (1, 2, 3):
            raw = build.packet(build.GRP_TXT, build.channel_text(f"{size}"), path=hop(HILL, size * 2), hash_size=size)
            expected.insert(0, await ingest(container, raw, at_ms=START_MS + size))
        await ingest(container, flooded_text("elsewhere", PEAK), at_ms=START_MS + 9)
        assert await found(client, via=KEYS[HILL]) == expected

    async def test_observer_shows_that_observers_hearing(self, client, container, known_nodes):
        raw = flooded_text("x", HILL)
        packet_hash = await ingest(container, raw, observer_key=STRANGER_KEY)
        await ingest(container, raw, at_ms=START_MS + 5)
        await ingest(container, flooded_text("other"), observer_key=STRANGER_KEY, at_ms=START_MS + 6)
        [packet] = (await client.get("/packets", params={"observer": KEYS[LISTENER]})).json()["packets"]
        assert (packet["hash"], packet["hearing"]["observer"]["name"]) == (packet_hash, "Listener")
        assert packet["observationCount"] == 2

    async def test_filters_must_hold_for_the_same_hearing(self, client, container, known_nodes):
        await ingest(container, flooded_text("x", HILL), observer_key=STRANGER_KEY)
        await ingest(container, flooded_text("x", PEAK))
        assert await found(client, via=KEYS[HILL], observer=KEYS[LISTENER]) == []
        assert len(await found(client, via=KEYS[PEAK], observer=KEYS[LISTENER])) == 1

    async def test_reads_page_after_page(self, client, container, monkeypatch):
        monkeypatch.setattr(packet_log_module, "_PAGE_SIZE", 2)
        hashes = [await ingest(container, flooded_text(str(number)), at_ms=START_MS + number) for number in range(5)]
        assert await found(client) == hashes[::-1]
        # A last page that is exactly full.
        assert await found(client, since=START_MS + 1) == hashes[:0:-1]

    async def test_a_long_search_stops_and_says_so(self, client, container, monkeypatch):
        monkeypatch.setattr(packet_log_module, "_PAGE_SIZE", 2)
        monkeypatch.setattr(packet_log_module, "MAX_SCANNED", 2)
        for number in range(5):
            await ingest(container, flooded_text(str(number)), at_ms=START_MS + number)
        body = (await client.get("/packets")).json()
        assert (len(body["packets"]), body["hasMore"]) == (2, True)

    @pytest.mark.parametrize(
        "query",
        [
            "sender=abcd",
            "sender=" + "g" * 64,
            "receiver=" + "a" * 65,
            "via=%27%20OR%201%3D1",
            "observer=",
            "senderName=",
            "senderName=" + "x" * 65,
            "type=nonsense",
            "limit=0",
            "limit=501",
            "since=-1",
            "since=99999999999999999999",
        ],
    )
    async def test_bad_filters_are_refused(self, client, query):
        assert (await client.get(f"/packets?{query}")).status_code == 422


class TestPacketDetail:
    async def test_every_hearing_in_order_with_the_payload(self, client, container, known_nodes):
        packet_hash = await ingest(container, flooded_text("x", HILL, PEAK), at_ms=START_MS + 9)
        await ingest(container, flooded_text("x", HILL), observer_key=STRANGER_KEY, at_ms=START_MS + 2)
        packet = (await client.get(f"/packets/{packet_hash}")).json()
        assert packet["details"]["message"]["text"] == "x"
        assert [hearing["receivedAt"] - START_MS for hearing in packet["hearings"]] == [2, 9]
        assert [len(hearing["path"]) for hearing in packet["hearings"]] == [1, 2]
        assert (packet["firstHeardAt"], packet["lastHeardAt"]) == (START_MS + 2, START_MS + 9)

    async def test_unknown_and_malformed_hashes(self, client):
        assert (await client.get("/packets/" + "0" * 16)).status_code == 404
        assert (await client.get("/packets/nothex")).status_code == 422


class TestMessages:
    async def test_newest_first_by_channel_and_time(self, client, container):
        container.apply_config(
            MeshcoreConfig.model_validate({"channelKeys": [{"name": "Club", "keyHex": build.OPERATOR_KEY.hex()}]})
        )
        public_hash = await ingest(container, flooded_text("one"), at_ms=START_MS + 1)
        club = build.packet(build.GRP_TXT, build.channel_text("Walker: two", key=build.OPERATOR_KEY))
        await ingest(container, club, at_ms=START_MS + 2)

        async def texts(**parameters) -> list[str]:
            return [
                message["text"] for message in (await client.get("/messages", params=parameters)).json()["messages"]
            ]

        assert await texts() == ["two", "one"]
        assert await texts(limit=1) == ["two"]
        assert await texts(channel="Public") == ["one"]
        assert await texts(since=START_MS + 2) == ["two"]
        message = (await client.get("/messages")).json()["messages"][1]
        assert message.pop("id") > 0
        assert message == {
            "direction": "in",
            "status": "received",
            "packetHash": public_hash,
            "channelName": "Public",
            "peerPublicKey": None,
            "senderName": "Walker",
            "text": "one",
            "senderTimestamp": 1_700_000_000,
            "recordedAt": START_MS + 1,
        }


async def next_event(stream) -> tuple[str, dict]:
    async with asyncio.timeout(2):
        event_line, data_line = (await anext(stream)).strip().split("\n")
    return event_line.removeprefix("event: "), json.loads(data_line.removeprefix("data: "))


class TestLive:
    async def test_events_match_what_the_api_shows(self, client, container):
        stream = container.live.open()
        await anext(stream)
        await advertise(container, HILL, "Hill", 0.3)
        assert await next_event(stream) == ("node", (await client.get("/nodes")).json()["nodes"][0])
        assert await next_event(stream) == ("packet", (await client.get("/packets")).json()["packets"][0])
        await stream.aclose()

    async def test_each_new_hearing_once_and_no_node_for_a_forgery(self, container, known_nodes):
        stream = container.live.open()
        await anext(stream)
        raw = flooded_text("x")
        for observer_key in (KEYS[LISTENER], KEYS[LISTENER], STRANGER_KEY):
            await ingest(container, raw, observer_key=observer_key)
        await advertise(container, HILL, "Fake", 0.3, forged=True, timestamp=9_999)
        events = [await next_event(stream) for _ in range(3)]
        assert [(name, event["type"], event["observationCount"]) for name, event in events] == [
            ("packet", "grp_txt", 1),
            ("packet", "grp_txt", 2),
            ("packet", "advert", 1),
        ]
        await stream.aclose()

    async def test_served_as_an_unbuffered_event_stream(self, client, container):
        container.wake()  # a stream opened during a shutdown ends at once, so the response completes
        response = await client.get("/live/stream")
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/event-stream")
        assert response.headers["x-accel-buffering"] == "no"
        assert response.text == "retry: 3000\n\n"

    async def test_too_many_open_maps_are_refused(self, client, monkeypatch):
        monkeypatch.setattr(broadcaster_module, "MAX_STREAMS", 0)
        assert (await client.get("/live/stream")).status_code == 503

    async def test_stopping_ends_streams_and_starting_accepts_them_again(self, container):
        await container.start()
        stream = container.live.open()
        await anext(stream)
        await container.stop()
        assert [frame async for frame in stream] == []
        await container.start()
        again = container.live.open()
        await anext(again)
        assert container.live.has_listeners
        await again.aclose()
        await container.stop()


class TestDirectoryUpkeep:
    async def test_a_restart_remembers_the_nodes(self, engine, container, known_nodes):
        restarted = MeshcoreContainer(engine, MeshcoreConfig())
        await restarted.create_tables()
        assert restarted._directory.get(KEYS[HILL]).name == "Hill"

    async def test_pruned_nodes_are_no_longer_offered(self, container):
        await container.ingest(heard(build.packet(build.ADVERT, build.advert(HILL)), at_ms=1_000))
        assert container._directory.get(KEYS[HILL]) is not None
        await container.prune_expired()
        assert container._directory.get(KEYS[HILL]) is None
