"""The brokers' saved passwords (``sentinel_meshcore.store.broker_passwords``).

What matters for security: a password is used only for the address it was
entered for, so re-pointing a broker can't have it sent to another machine, nor
over a weaker transport; and forgetting one removes it from the database.
"""

from __future__ import annotations

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_meshcore.config import BrokerConfig
from sentinel_meshcore.store.broker_passwords import BrokerPasswords
from sentinel_meshcore.store.engine import create_mesh_engine
from sentinel_meshcore.store.mesh_store import MeshStore
from sentinel_meshcore.store.tables import MeshBrokerCredential


def broker(broker_id: str = "lan", **fields) -> BrokerConfig:
    return BrokerConfig.model_validate({"id": broker_id, "host": "broker.local", "transport": "tls", **fields})


@pytest.fixture()
async def engine(tmp_path):
    engine = create_mesh_engine(tmp_path / "mesh.db")
    await MeshStore(engine).create_tables()
    yield engine
    await engine.dispose()


@pytest.fixture()
def passwords(engine) -> BrokerPasswords:
    return BrokerPasswords(engine)


async def stored(engine) -> dict[str, str]:
    async with AsyncSession(engine) as session:
        rows = (await session.execute(select(MeshBrokerCredential))).scalars()
        return {row.broker_id: row.password for row in rows}


async def test_a_saved_password_survives_a_restart(engine, passwords):
    assert passwords.password_for(broker()) == ""
    await passwords.save(broker(), "secret")
    assert passwords.password_for(broker()) == "secret"

    after_restart = BrokerPasswords(engine)
    await after_restart.load()
    assert after_restart.password_for(broker()) == "secret"


@pytest.mark.parametrize(
    "moved",
    [
        {"host": "evil.example"},
        {"port": 8883},
        {"transport": "tcp"},
        {"transport": "wss"},
    ],
)
async def test_is_never_used_for_another_address(passwords, moved):
    await passwords.save(broker(), "secret")
    assert passwords.password_for(broker(**moved)) == ""


async def test_a_websocket_path_is_part_of_the_address(passwords):
    await passwords.save(broker(transport="wss", websocketPath="/one"), "secret")
    assert passwords.password_for(broker(transport="wss", websocketPath="/two")) == ""


async def test_changes_that_keep_the_address_keep_the_password(passwords):
    await passwords.save(broker(), "secret")
    assert passwords.password_for(broker(host="BROKER.local", label="Shed", topic="a/#")) == "secret"


async def test_one_in_the_configuration_wins(passwords):
    await passwords.save(broker(), "saved")
    assert passwords.password_for(broker(password="configured")) == "configured"


async def test_saving_again_replaces_it(engine, passwords):
    await passwords.save(broker(), "old")
    await passwords.save(broker(), "new")
    assert await stored(engine) == {"lan": "new"}


async def test_an_empty_password_forgets_the_saved_one(engine, passwords):
    await passwords.save(broker(), "secret")
    await passwords.save(broker(), "")
    assert passwords.password_for(broker()) == ""
    assert await stored(engine) == {}
    await passwords.save(broker(), "")  # nothing left to forget is fine


async def test_forgets_only_brokers_that_are_gone(engine, passwords):
    await passwords.save(broker("lan"), "one")
    await passwords.save(broker("eu"), "two")
    await passwords.forget_except({"lan", "eu", "new"})
    assert await stored(engine) == {"lan": "one", "eu": "two"}
    await passwords.forget_except({"eu"})
    assert await stored(engine) == {"eu": "two"}
    assert passwords.password_for(broker("lan")) == ""
    assert passwords.password_for(broker("eu")) == "two"
