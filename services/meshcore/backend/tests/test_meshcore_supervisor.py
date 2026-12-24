"""Keeping sources in step with the configuration (``sentinel_meshcore.sources.supervisor``).

What matters: a change to one broker restarts that one and leaves the others
connected; several changes at once mean one restart; a failed update doesn't
end the following of later ones; and stopping leaves nothing running.
"""

from __future__ import annotations

import asyncio
import logging

import pytest

from sentinel_meshcore.config import BrokerConfig
from sentinel_meshcore.sources import supervisor as supervisor_module
from sentinel_meshcore.sources.supervisor import SourceSupervisor


def broker(broker_id: str = "lan", **fields) -> BrokerConfig:
    return BrokerConfig.model_validate({"id": broker_id, "host": "10.0.0.5", **fields})


class FakeSource:
    def __init__(self, wanted: BrokerConfig, password: str, ingest) -> None:
        self.broker, self.password, self.ingest = wanted, password, ingest
        self.events: list[str] = []

    def start(self) -> None:
        self.events.append("start")

    async def stop(self) -> None:
        self.events.append("stop")

    def cancel(self) -> None:
        self.events.append("cancel")

    def status(self) -> str:
        return f"status of {self.broker.id}"


async def ingest(observation):
    return None


@pytest.fixture()
def wanted() -> list[tuple[BrokerConfig, str]]:
    return [(broker("lan"), "one"), (broker("eu"), "")]


@pytest.fixture()
def made() -> list[FakeSource]:
    return []


@pytest.fixture()
async def supervisor(wanted, made, monkeypatch):
    monkeypatch.setattr(supervisor_module, "SETTLE_S", 0.01)

    def make_source(*arguments) -> FakeSource:
        made.append(FakeSource(*arguments))
        return made[-1]

    supervisor = SourceSupervisor(lambda: list(wanted), ingest, make_source=make_source)
    yield supervisor
    await supervisor.stop()


async def until(condition) -> None:
    async with asyncio.timeout(2):
        while not condition():
            await asyncio.sleep(0.005)


async def test_starting_starts_each_wanted_broker_once(supervisor, made):
    await supervisor.start()
    await supervisor.start()
    assert [(source.broker.id, source.password, source.ingest) for source in made] == [
        ("lan", "one", ingest),
        ("eu", "", ingest),
    ]
    assert [source.events for source in made] == [["start"], ["start"]]


@pytest.mark.parametrize(
    "changed", [(broker("lan", port=1884), "one"), (broker("lan"), "two")], ids=["settings", "password"]
)
async def test_a_changed_broker_is_restarted_and_the_other_left_alone(supervisor, wanted, made, changed):
    await supervisor.start()
    wanted[0] = changed
    await supervisor.reconcile()
    assert [source.events for source in made] == [["start", "stop"], ["start"], ["start"]]
    assert (made[2].broker, made[2].password) == changed


async def test_a_broker_no_longer_wanted_is_stopped(supervisor, wanted, made):
    await supervisor.start()
    [gone] = wanted[1:]
    del wanted[1:]
    await supervisor.reconcile()
    assert [source.events for source in made] == [["start"], ["start", "stop"]]
    assert supervisor.status_of(gone[0]) is None


async def test_status_is_only_for_the_broker_exactly_as_it_is_running(supervisor):
    assert supervisor.status_of(broker("lan")) is None
    await supervisor.start()
    assert supervisor.status_of(broker("lan")) == "status of lan"
    assert supervisor.status_of(broker("lan", port=1884)) is None


async def test_changes_close_together_mean_one_restart(supervisor, wanted, made):
    await supervisor.start()
    wanted[0] = (broker("lan", port=1884), "one")
    supervisor.notice_change()
    wanted[0] = (broker("lan", port=1884), "two")
    supervisor.notice_change()
    await until(lambda: len(made) == 3)
    await asyncio.sleep(0.03)
    assert len(made) == 3
    assert made[2].password == "two"


async def test_a_failed_update_does_not_stop_later_ones(supervisor, wanted, made, monkeypatch, caplog):
    await supervisor.start()
    working_reconcile = supervisor.reconcile

    async def failing_reconcile() -> None:
        monkeypatch.setattr(supervisor, "reconcile", working_reconcile)
        raise RuntimeError("no database")

    monkeypatch.setattr(supervisor, "reconcile", failing_reconcile)
    with caplog.at_level(logging.ERROR):
        supervisor.notice_change()
        await until(lambda: "could not update the sources" in caplog.text)
    wanted.pop()
    supervisor.notice_change()
    await until(lambda: made[1].events == ["start", "stop"])


async def test_stop_stops_every_source_and_the_following(supervisor, wanted, made):
    await supervisor.start()
    await supervisor.stop()
    assert [source.events for source in made] == [["start", "stop"], ["start", "stop"]]
    supervisor.notice_change()
    await asyncio.sleep(0.03)
    assert len(made) == 2


async def test_cancel_reaches_every_source_without_waiting(supervisor, made):
    supervisor.cancel()  # nothing started yet: nothing to do
    await supervisor.start()
    supervisor.cancel()
    assert [source.events for source in made] == [["start", "cancel"], ["start", "cancel"]]
