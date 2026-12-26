"""Sending a message through the API (``api.sending_routes``, ``sending.message_sender``).

What matters: nothing reaches the radio unless this browser signed in, the
target is still what the operator saw, and the text and the hour's airtime fit;
and the stored record says truthfully what became of the message.
"""

from __future__ import annotations

import dataclasses
import time

import httpx
import meshcore_packets as build
import pytest
from fastapi import FastAPI
from pydantic import ValidationError

from sentinel_meshcore import container as container_module
from sentinel_meshcore.api.router import create_meshcore_router
from sentinel_meshcore.api.sending_routes import RadioLocationRequest
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.radio_reports import ReportedRadio
from sentinel_meshcore.sending import message_sender
from sentinel_meshcore.sending import scopes as scopes_module
from sentinel_meshcore.sending.airtime import RadioSettings
from sentinel_meshcore.sending.outgoing import (
    ChannelTarget,
    OutcomeUnknownError,
    RadioContact,
    RadioRefusedError,
    ReadyRadio,
)
from sentinel_meshcore.sources.companion import CompanionSource
from sentinel_meshcore.sources.supervisor import SourceSupervisor
from sentinel_meshcore.store.engine import create_mesh_engine
from sentinel_meshcore.store.mesh_store import ReadableMessage

USERNAME, PASSWORD = "barney", "long enough"
LOGIN = {"username": USERNAME, "password": PASSWORD}
WRONG_LOGIN = {**LOGIN, "password": "wrong"}
NEW_LOGIN = {"username": USERNAME, "newPassword": PASSWORD}
ALICE = RadioContact("cc" * 32, "Alice")
CHANNEL = ChannelTarget(1, ChannelKey("#test", bytes(range(16))))
RADIO_KEY = "ab" * 32
RADIO = ReadyRadio(RADIO_KEY, "Base", RadioSettings(869.618, 62.5, 8, 8), (CHANNEL,), (ALICE,))
TO_CHANNEL = {"channelIndex": 1, "channelName": "#test"}
TO_ALICE = {"contactKey": ALICE.public_key}


class FakeConnection(CompanionSource):
    """A companion connection that keeps what it is asked to send."""

    def __init__(self) -> None:
        self.radio: ReadyRadio | None = RADIO
        self.sent = []
        self.locations = []
        self.default_scopes = []
        self.failure: Exception | None = None

    def ready_radio(self):
        return self.radio

    async def send(self, message):
        self.sent.append(message)
        if self.failure is not None:
            raise self.failure

    async def set_location(self, latitude, longitude):
        self.locations.append((latitude, longitude))
        if self.failure is not None:
            raise self.failure

    async def set_default_scope(self, scope):
        self.default_scopes.append(scope)
        if self.failure is not None:
            raise self.failure


@pytest.fixture()
async def engine(tmp_path):
    engine = create_mesh_engine(tmp_path / "mesh.db")
    yield engine
    await engine.dispose()


@pytest.fixture()
def connection():
    return FakeConnection()


@pytest.fixture()
async def container(engine, connection, monkeypatch):
    companion = {"transport": "tcp", "tcpHost": "radio.lan"}
    container = MeshcoreContainer(engine, MeshcoreConfig.model_validate({"companion": companion}))
    await container.create_tables()
    monkeypatch.setattr(SourceSupervisor, "source_for", lambda _self, _config: connection)
    return container


def browser(container, scheme: str = "http") -> httpx.AsyncClient:
    """A browser of its own, with its own cookies."""
    app = FastAPI()
    app.include_router(create_meshcore_router(container))
    return httpx.AsyncClient(transport=httpx.ASGITransport(app), base_url=f"{scheme}://sentinel")


@pytest.fixture()
async def client(container):
    """The browser the login was set from."""
    async with browser(container) as client:
        assert (await client.put("/sending/login", json=NEW_LOGIN)).status_code == 204
        yield client


async def send(client, text: str = "hello", target: dict | None = None) -> httpx.Response:
    return await client.post("/messages", json={"text": text, **(target or TO_ALICE)})


async def stored(client) -> list[dict]:
    return (await client.get("/messages")).json()["messages"]


class TestWhoMaySend:
    async def test_nobody_until_a_login_is_set(self, container, connection):
        async with browser(container) as client:
            assert (await client.get("/sending")).json()["loginSet"] is False
            answer = await send(client)
        assert (answer.status_code, connection.sent) == (409, [])
        assert "Transmit is off" in answer.json()["detail"]

    async def test_a_browser_signs_in_once(self, container, client, connection):
        async with browser(container) as other:
            assert (await send(other)).status_code == 403
            assert (await other.post("/sending/sign-in", json=WRONG_LOGIN)).status_code == 403
            assert (await other.get("/sending")).json()["signedIn"] is False
            assert connection.sent == []
            assert (await other.post("/sending/sign-in", json=LOGIN)).status_code == 204
            assert (await other.get("/sending")).json()["signedIn"] is True
            for _ in range(2):
                assert (await send(other)).status_code == 200
        assert len(connection.sent) == 2

    async def test_a_new_login_signs_out_every_other_browser(self, container, client):
        async with browser(container) as other:
            await other.post("/sending/sign-in", json=LOGIN)
            assert (
                await client.put("/sending/login", json={**NEW_LOGIN, "currentPassword": PASSWORD})
            ).status_code == 204
            assert (await send(other)).status_code == 403
        assert (await send(client)).status_code == 200

    async def test_turning_sending_off_takes_the_cookie_away(self, client, connection):
        assert (
            await client.put("/sending/login", json={"currentPassword": "wrong", "newPassword": ""})
        ).status_code == 403
        assert (
            await client.put("/sending/login", json={"currentPassword": PASSWORD, "newPassword": ""})
        ).status_code == 204
        assert (dict(client.cookies), (await send(client)).status_code, connection.sent) == ({}, 409, [])

    @pytest.mark.parametrize(("scheme", "is_secure"), [("http", False), ("https", True)])
    async def test_the_cookie_is_out_of_scripts_reach(self, container, scheme, is_secure):
        async with browser(container, scheme) as client:
            cookie = (await client.put("/sending/login", json=NEW_LOGIN)).headers["set-cookie"].lower()
        assert "httponly" in cookie
        assert "samesite=strict" in cookie
        assert ("secure" in cookie) is is_secure
        assert PASSWORD not in cookie
        assert USERNAME not in cookie

    async def test_sending_renews_the_cookie(self, client):
        assert "mesh_sending=" in (await send(client)).headers["set-cookie"]

    async def test_too_many_wrong_logins_say_when_to_try_again(self, client):
        for _ in range(5):
            await client.post("/sending/sign-in", json=WRONG_LOGIN)
        answer = await client.post("/sending/sign-in", json=LOGIN)
        assert answer.status_code == 429
        assert 0 < int(answer.headers["Retry-After"]) <= 300

    @pytest.mark.parametrize(
        ("username", "password"),
        [
            ("", PASSWORD),
            ("  ", PASSWORD),
            ("a\nb", PASSWORD),
            ("b" * 33, PASSWORD),
            ("b", "7 chars"),
            ("b", "p" * 129),
        ],
    )
    async def test_an_unfit_login_is_refused_without_repeating_the_password(self, client, username, password):
        body = {"currentPassword": PASSWORD, "username": username, "newPassword": password}
        answer = await client.put("/sending/login", json=body)
        assert answer.status_code == 422
        assert PASSWORD not in answer.text
        assert password not in answer.text
        assert (await client.get("/sending")).json()["signedIn"] is True

    @pytest.mark.parametrize(("username", "password"), [("b", "8 chars!"), ("b" * 32, "p" * 128)])
    async def test_the_shortest_and_longest_login_work(self, container, client, username, password):
        body = {"currentPassword": PASSWORD, "username": username, "newPassword": password}
        assert (await client.put("/sending/login", json=body)).status_code == 204
        async with browser(container) as other:
            login = {"username": username, "password": password}
            assert (await other.post("/sending/sign-in", json=login)).status_code == 204


class TestTheRadio:
    async def test_is_described_with_the_operators_channel_names(self, container, client):
        keys = [{"name": "Ops", "keyHex": CHANNEL.channel.key.hex()}]
        container.apply_config(container.config.model_copy(update={"channel_keys": _keys(keys)}))
        assert (await client.get("/sending")).json() == {
            "loginSet": True,
            "signedIn": True,
            "radio": {
                "name": "Base",
                "channels": [{"index": 1, "name": "Ops", "scope": ""}],
                "contacts": [{"publicKey": ALICE.public_key, "name": "Alice"}],
                "channelTextBytes": 144,
                "directTextBytes": 150,
                "defaultScope": None,
            },
            "scopes": [],
        }
        assert (await send(client, target=TO_CHANNEL)).status_code == 409
        renamed = await send(client, target={"channelIndex": 1, "channelName": "Ops"})
        assert renamed.json()["channelName"] == "Ops"

    async def test_nothing_is_sent_while_it_is_not_connected(self, client, connection):
        connection.radio = None
        assert (await client.get("/sending")).json()["radio"] is None
        answer = await send(client)
        assert (answer.status_code, connection.sent, await stored(client)) == (409, [], [])

    async def test_nothing_is_sent_without_one(self, container, client, connection):
        container.apply_config(MeshcoreConfig())
        assert (await client.get("/sending")).json()["radio"] is None
        assert ((await send(client)).status_code, connection.sent) == (409, [])


def _keys(entries: list[dict]) -> list:
    return MeshcoreConfig.model_validate({"channelKeys": entries}).channel_keys


class TestTheMessage:
    async def test_to_a_contact(self, client, connection):
        answer = (await send(client, "  hi\x07 there \n")).json()
        assert (answer["direction"], answer["status"], answer["text"]) == ("out", "sent", "hi there")
        assert (answer["peerPublicKey"], answer["channelName"], answer["senderName"]) == (
            ALICE.public_key,
            None,
            "Base",
        )
        (message,) = connection.sent
        assert (message.message_id, message.target, message.text) == (answer["id"], ALICE, "hi there")
        assert message.timestamp == answer["senderTimestamp"] == pytest.approx(time.time(), abs=5)
        assert await stored(client) == [answer]

    async def test_on_a_channel(self, client, connection):
        answer = (await send(client, target=TO_CHANNEL)).json()
        assert (answer["peerPublicKey"], answer["channelName"], answer["senderName"]) == (None, "#test", "Base")
        assert connection.sent[0].target == CHANNEL

    @pytest.mark.parametrize(
        "target",
        [
            {"channelIndex": 1, "channelName": "Public"},
            {"channelIndex": 0, "channelName": "#test"},
            {"contactKey": "dd" * 32},
        ],
    )
    async def test_for_someone_the_radio_does_not_have_is_not_sent(self, client, connection, target):
        assert ((await send(client, target=target)).status_code, connection.sent) == (409, [])

    @pytest.mark.parametrize(
        "target",
        [
            {},
            {"channelIndex": 1},
            {"channelName": "#test"},
            {**TO_CHANNEL, **TO_ALICE},
            {"channelIndex": 1, **TO_ALICE},
            {"contactKey": "cc"},
            {**TO_ALICE, **LOGIN},
        ],
    )
    async def test_needs_exactly_one_whole_target(self, client, connection, target):
        answer = await client.post("/messages", json={"text": "hello", **target})
        assert (answer.status_code, connection.sent) == (422, [])

    # "Base: " takes 6 of a channel's bytes, and é is two bytes.
    @pytest.mark.parametrize(("target", "limit"), [(TO_ALICE, 150), (TO_CHANNEL, 144)])
    async def test_fits_the_limit_in_bytes(self, client, connection, target, limit):
        assert (await send(client, "é" * (limit // 2), target)).status_code == 200
        too_long = await send(client, "é" * (limit // 2) + "x", target)
        assert (too_long.status_code, len(connection.sent)) == (409, 1)
        assert f"{limit} bytes" in too_long.json()["detail"]

    async def test_with_nothing_to_read_is_not_sent(self, client, connection):
        assert ((await send(client, " \x00 ")).status_code, connection.sent) == (409, [])

    @pytest.mark.parametrize(
        ("failure", "code", "status"),
        [(RadioRefusedError("no"), 502, "failed"), (OutcomeUnknownError("silence"), 504, "unknown")],
    )
    async def test_that_did_not_go_is_kept_and_says_so(self, client, connection, failure, code, status):
        connection.failure = failure
        answer = await send(client)
        assert (answer.status_code, answer.json()["detail"]) == (code, str(failure))
        assert [message["status"] for message in await stored(client)] == [status]


class TestAfterwards:
    async def test_a_confirmed_message_stays_confirmed(self, container, client, connection):
        # The confirmation can overtake the answer to the send.
        async def confirm_at_once(message):
            await container.message_delivered(message.message_id)

        connection.send = confirm_at_once
        assert (await send(client)).json()["status"] == "acked"

    async def test_news_of_a_message_no_longer_kept_is_ignored(self, container, client):
        await container.message_delivered(99)
        assert await container._store.settle_outgoing(99, "sent") is None
        assert await stored(client) == []

    async def test_a_repeater_passing_a_channel_message_on_ties_it_to_its_packet(self, container, client):
        container.learn_channels([CHANNEL.channel])
        sent = (await send(client, target=TO_CHANNEL)).json()
        text = build.channel_text("Base: hello", sent["senderTimestamp"], key=CHANNEL.channel.key)
        raw = build.packet(build.GRP_TXT, text, path=b"\x01")
        await container.ingest(PacketObservation("companion", "aa" * 32, int(time.time() * 1000), raw, None, None))
        (message,) = await stored(client)
        assert (message["direction"], message["status"]) == ("out", "sent")
        assert message["packetHash"] is not None

    async def test_one_cut_off_by_a_restart_has_an_unknown_outcome(self, container, client):
        await container._store.add_outgoing(ReadableMessage("cut off", 1, "Base"), int(time.time() * 1000))
        await send(client, "finished")
        await container.create_tables()
        assert [(message["text"], message["status"]) for message in await stored(client)] == [
            ("finished", "sent"),
            ("cut off", "unknown"),
        ]


class TestAirtime:
    """Each message is made to take 60 s here, against an allowance of 180 s an hour."""

    @pytest.fixture(autouse=True)
    def _long_messages(self, monkeypatch):
        self.now = 1_800_000_000.0
        self.lengths = []

        def airtime(text_bytes, _settings):
            self.lengths.append(text_bytes)
            return 60.0

        monkeypatch.setattr(message_sender, "message_airtime_s", airtime)
        monkeypatch.setattr(message_sender.time, "time", lambda: self.now)

    async def test_stops_at_the_hours_allowance_and_says_when_there_is_room(self, client, connection):
        for _ in range(3):
            assert (await send(client)).status_code == 200
            self.now += 600
        answer = await send(client)
        assert (answer.status_code, answer.headers["Retry-After"]) == (429, "1800")
        assert "Try again in 30 minutes" in answer.json()["detail"]
        self.now += 1799
        assert "Try again in 1 minute." in (await send(client)).json()["detail"]
        self.now += 2
        assert (await send(client)).status_code == 200
        assert len(connection.sent) == 4

    async def test_counts_what_may_have_been_sent_but_not_what_was_refused(self, client, connection):
        for failure in (RadioRefusedError("no"), OutcomeUnknownError("silence"), OutcomeUnknownError("silence")):
            connection.failure = failure
            await send(client)
        connection.failure = None
        assert (await send(client)).status_code == 200
        assert (await send(client)).status_code == 429

    async def test_a_message_that_alone_takes_too_long_waits_the_whole_hour(self, client, connection, monkeypatch):
        monkeypatch.setattr(message_sender, "hourly_allowance_s", lambda _settings: 1.8)
        answer = await send(client)
        assert (answer.status_code, answer.headers["Retry-After"], connection.sent) == (429, "3600", [])

    async def test_a_channel_message_is_counted_with_the_radios_name(self, client):
        await send(client, "four", TO_CHANNEL)
        await send(client, "four", TO_ALICE)
        # The new message, then those of the last hour and the new one.
        assert self.lengths == [10, 10, 4]

    async def test_waits_for_as_many_old_messages_as_the_new_one_needs(self, client, monkeypatch):
        for _ in range(3):
            await send(client)
            self.now += 600
        # A long one needs the room of two; the second was sent 20 minutes ago.
        monkeypatch.setattr(
            message_sender, "message_airtime_s", lambda text_bytes, _settings: 120 if text_bytes > 9 else 60
        )
        assert (await send(client, "a longer message")).headers["Retry-After"] == "2400"


async def add_scope(client, name: str) -> httpx.Response:
    return await client.post("/sending/scopes", json={"name": name})


async def choose_scope(client, scope: str, **channel) -> httpx.Response:
    return await client.put("/sending/channel-scope", json={**TO_CHANNEL, "scope": scope, **channel})


async def scopes_shown(client) -> tuple[list[str], list[str]]:
    """The list, and each channel's choice."""
    state = (await client.get("/sending")).json()
    return state["scopes"], [channel["scope"] for channel in state["radio"]["channels"]]


class TestScopes:
    async def test_a_channels_messages_go_with_its_scope(self, client, connection):
        assert (await add_scope(client, "northeast")).status_code == 204
        assert (await choose_scope(client, "northeast")).status_code == 204
        assert await scopes_shown(client) == (["northeast"], ["northeast"])
        await send(client, target=TO_CHANNEL)
        await send(client, target=TO_ALICE)
        assert (await choose_scope(client, "")).status_code == 204
        await send(client, target=TO_CHANNEL)
        assert [message.scope for message in connection.sent] == ["northeast", "", ""]

    async def test_the_list_is_sorted_and_holds_each_once(self, client):
        for name in ("Wales", " #northeast ", "northeast", "Northeast"):
            assert (await add_scope(client, name)).status_code == 204
        names, _ = await scopes_shown(client)
        # Capitals count, so these are two regions; they don't put one after "Wales".
        assert set(names) == {"northeast", "Northeast", "Wales"}
        assert len(names) == 3
        assert names[-1] == "Wales"

    @pytest.mark.parametrize("name", ["#", " ", "north east", "a/b", "é" * 15 + "a"])
    async def test_a_name_no_region_can_have_is_refused(self, client, name):
        answer = await add_scope(client, name)
        assert (answer.status_code, (await scopes_shown(client))[0]) == (409, [])
        assert "Use letters" in answer.json()["detail"]

    async def test_the_longest_name_fits(self, client):
        assert (await add_scope(client, "é" * 15)).status_code == 204

    async def test_a_full_list_takes_no_more(self, client, monkeypatch):
        monkeypatch.setattr(scopes_module, "MAX_SCOPES", 1)
        await add_scope(client, "wales")
        assert (await add_scope(client, "wales")).status_code == 204
        answer = await add_scope(client, "northeast")
        assert (answer.status_code, "full" in answer.json()["detail"]) == (409, True)

    async def test_two_browsers_can_add_the_same_one_at_once(self, client, monkeypatch):
        await add_scope(client, "wales")

        async def read_before_the_other_was_saved(_self):
            return []

        with monkeypatch.context() as patch:
            patch.setattr(scopes_module.ChannelScopes, "names", read_before_the_other_was_saved)
            assert (await add_scope(client, "wales")).status_code == 204
        assert (await scopes_shown(client))[0] == ["wales"]

    async def test_one_in_use_is_kept_until_no_channel_uses_it(self, client):
        await add_scope(client, "wales")
        await choose_scope(client, "wales")
        answer = await client.delete("/sending/scopes/wales")
        assert (answer.status_code, "#test uses this scope" in answer.json()["detail"]) == (409, True)
        assert await scopes_shown(client) == (["wales"], ["wales"])
        await choose_scope(client, "")
        assert (await client.delete("/sending/scopes/wales")).status_code == 204
        assert (await scopes_shown(client))[0] == []

    async def test_removing_one_with_no_radio_connected_forgets_its_choices(self, client, connection):
        await add_scope(client, "wales")
        await choose_scope(client, "wales")
        connection.radio = None
        assert (await client.delete("/sending/scopes/wales")).status_code == 204
        connection.radio = RADIO
        # Adding it again must not quietly bring the old choice back.
        await add_scope(client, "wales")
        assert await scopes_shown(client) == (["wales"], [""])

    async def test_a_choice_follows_the_channel_when_it_is_moved_and_renamed(self, client, connection):
        await add_scope(client, "wales")
        await choose_scope(client, "wales")
        other = ChannelTarget(1, ChannelKey("#other", bytes(16)))
        moved = ChannelTarget(2, ChannelKey("#renamed", CHANNEL.channel.key))
        connection.radio = dataclasses.replace(RADIO, channels=(other, moved))
        assert (await scopes_shown(client))[1] == ["", "wales"]

    async def test_what_is_gone_cannot_be_chosen(self, client, connection):
        assert "isn’t in the list" in (await choose_scope(client, "wales")).json()["detail"]
        await add_scope(client, "wales")
        assert (await choose_scope(client, "wales", channelName="#other")).status_code == 409
        connection.radio = None
        assert (await choose_scope(client, "wales")).status_code == 409
        connection.radio = RADIO
        assert (await scopes_shown(client))[1] == [""]


class TestDefaultScope:
    async def set_default(self, client, scope: str) -> httpx.Response:
        return await client.put("/sending/default-scope", json={"scope": scope})

    async def test_is_shown_and_given_to_the_radio(self, client, connection):
        connection.radio = dataclasses.replace(RADIO, default_scope="kent")
        assert (await client.get("/sending")).json()["radio"]["defaultScope"] == "kent"
        for scope in (" #wales ", "", "é" * 14 + "a"):
            assert (await self.set_default(client, scope)).status_code == 204
        assert connection.default_scopes == ["wales", "", "é" * 14 + "a"]

    @pytest.mark.parametrize(("name", "reason"), [("north east", "Use letters"), ("é" * 15, "up to 29 letters")])
    async def test_one_the_radio_could_not_keep_never_reaches_it(self, client, connection, name, reason):
        answer = await self.set_default(client, name)
        assert (answer.status_code, reason in answer.json()["detail"]) == (409, True)
        assert connection.default_scopes == []

    @pytest.mark.parametrize(
        ("failure", "status"), [(RadioRefusedError("no"), 502), (OutcomeUnknownError("perhaps"), 504)]
    )
    async def test_says_why_it_was_not_changed(self, client, connection, failure, status):
        connection.failure = failure
        answer = await self.set_default(client, "wales")
        assert (answer.status_code, answer.json()["detail"]) == (status, str(failure))

    async def test_needs_a_radio(self, client, monkeypatch):
        monkeypatch.setattr(SourceSupervisor, "source_for", lambda _self, _config: None)
        assert (await self.set_default(client, "wales")).status_code == 409


class TestKnownRadios:
    BASE = ReportedRadio(RADIO_KEY, "Base", "ble", (54.9, -1.6), True)
    VAN = ReportedRadio("cd" * 32, "Van", "serial", None, False)

    @pytest.fixture(autouse=True)
    async def both_connected_once(self, container, monkeypatch):
        for moment_s, radio in ((1000, self.BASE), (2000, self.VAN)):
            with monkeypatch.context() as patch:
                patch.setattr(container_module.time, "time", lambda moment_s=moment_s: moment_s)
                await container.learn_radio(radio)

    async def listed(self, client) -> list[tuple[str, bool]]:
        radios = (await client.get("/sending/radios")).json()["radios"]
        return [(radio["name"], radio["connected"]) for radio in radios]

    async def test_are_listed_with_where_they_were_and_which_is_connected(self, client):
        assert (await client.get("/sending/radios")).json() == {
            "loginSet": True,
            "signedIn": True,
            "radios": [
                {
                    "publicKey": self.VAN.public_key,
                    "name": "Van",
                    "transport": "serial",
                    "connected": False,
                    "location": None,
                    "sharesLocation": False,
                    "lastConnectedAt": 2_000_000,
                },
                {
                    "publicKey": RADIO_KEY,
                    "name": "Base",
                    "transport": "ble",
                    "connected": True,
                    "location": {"latitude": 54.9, "longitude": -1.6},
                    "sharesLocation": True,
                    "lastConnectedAt": 1_000_000,
                },
            ],
        }

    async def test_none_is_connected_while_the_radio_is_away(self, client, connection):
        connection.radio = None
        assert await self.listed(client) == [("Van", False), ("Base", False)]

    async def test_connecting_again_brings_one_up_to_date(self, container, client):
        await container.learn_radio(dataclasses.replace(self.BASE, name="Renamed", location=None))
        radios = (await client.get("/sending/radios")).json()["radios"]
        assert [(radio["name"], radio["location"]) for radio in radios] == [("Renamed", None), ("Van", None)]

    async def test_a_browser_that_has_not_signed_in_is_told_so(self, container, client):
        async with browser(container) as other:
            state = (await other.get("/sending/radios")).json()
        assert (state["loginSet"], state["signedIn"], len(state["radios"])) == (True, False, 2)

    async def test_only_the_connected_one_can_be_given_a_location(self, client, connection):
        for radio, expected in ((self.BASE, 204), (self.VAN, 409)):
            body = {"publicKey": radio.public_key, "latitude": 1, "longitude": 2}
            assert (await client.put("/sending/location", json=body)).status_code == expected
        assert connection.locations == [(1, 2)]
        connection.radio = None
        body = {"publicKey": RADIO_KEY, "latitude": 3, "longitude": 4}
        assert (await client.put("/sending/location", json=body)).status_code == 409
        assert connection.locations == [(1, 2)]

    async def test_one_that_is_away_can_be_forgotten(self, client, connection):
        assert (await client.delete(f"/sending/radios/{self.VAN.public_key}")).status_code == 204
        answer = await client.delete(f"/sending/radios/{RADIO_KEY}")
        assert (answer.status_code, "is connected" in answer.json()["detail"]) == (409, True)
        assert await self.listed(client) == [("Base", True)]
        connection.radio = None
        assert (await client.delete(f"/sending/radios/{RADIO_KEY}")).status_code == 204
        assert await self.listed(client) == []

    async def test_a_browser_that_has_not_signed_in_can_forget_none(self, container, client):
        async with browser(container) as other:
            assert (await other.delete(f"/sending/radios/{self.VAN.public_key}")).status_code == 403
        assert len(await self.listed(client)) == 2

    async def test_what_is_not_a_key_is_refused(self, client):
        assert (await client.delete("/sending/radios/van")).status_code == 422


class TestLocation:
    async def test_is_given_to_the_radio(self, client, connection):
        for latitude, longitude in ((90, -180), (None, None)):
            body = {"publicKey": RADIO_KEY, "latitude": latitude, "longitude": longitude}
            assert (await client.put("/sending/location", json=body)).status_code == 204
        # The firmware keeps 0,0 for none.
        assert connection.locations == [(90, -180), (0, 0)]

    @pytest.mark.parametrize(
        "body",
        [
            '"latitude": 90.1, "longitude": 0',
            '"latitude": 0, "longitude": -180.1',
            '"latitude": 1, "longitude": null',
            '"latitude": null, "longitude": 1',
            '"latitude": 1',
        ],
    )
    async def test_an_impossible_one_never_reaches_the_radio(self, client, connection, body):
        headers = {"Content-Type": "application/json"}
        document = f'{{"publicKey": "{RADIO_KEY}", {body}}}'
        assert (await client.put("/sending/location", content=document, headers=headers)).status_code == 422
        assert connection.locations == []

    @pytest.mark.parametrize("latitude", [float("nan"), float("inf")])
    def test_is_a_real_number(self, latitude):
        with pytest.raises(ValidationError):
            RadioLocationRequest(public_key=RADIO_KEY, latitude=latitude, longitude=1)

    @pytest.mark.parametrize(
        ("failure", "status"), [(RadioRefusedError("no"), 502), (OutcomeUnknownError("perhaps"), 504)]
    )
    async def test_says_why_it_was_not_changed(self, client, connection, failure, status):
        connection.failure = failure
        answer = await client.put("/sending/location", json={"publicKey": RADIO_KEY, "latitude": 1, "longitude": 2})
        assert (answer.status_code, answer.json()["detail"]) == (status, str(failure))

    async def test_needs_a_radio(self, client, monkeypatch):
        monkeypatch.setattr(SourceSupervisor, "source_for", lambda _self, _config: None)
        answer = await client.put("/sending/location", json={"publicKey": RADIO_KEY, "latitude": 1, "longitude": 2})
        assert answer.status_code == 409


async def test_a_browser_that_has_not_signed_in_changes_nothing(container, client, connection):
    await add_scope(client, "wales")
    async with browser(container) as other:
        answers = [
            await add_scope(other, "northeast"),
            await other.delete("/sending/scopes/wales"),
            await choose_scope(other, "wales"),
            await other.put("/sending/location", json={"publicKey": RADIO_KEY, "latitude": 1, "longitude": 2}),
            await other.put("/sending/default-scope", json={"scope": "wales"}),
        ]
    assert [answer.status_code for answer in answers] == [403] * 5
    assert await scopes_shown(client) == (["wales"], [""])
    assert connection.locations == []
    assert connection.default_scopes == []
