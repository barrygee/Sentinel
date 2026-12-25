"""The sending PIN (``sentinel_meshcore.sending.pin``).

What matters: nothing passes without the right PIN, the PIN itself isn't stored,
guessing is stopped however the guesses are sent, and a browser's token lasts
exactly as long as the PIN it came from.
"""

from __future__ import annotations

import asyncio

import pytest
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_meshcore.sending import pin as pin_module
from sentinel_meshcore.sending.outgoing import SendingLimitedError, SendingRefusedError, WrongPinError
from sentinel_meshcore.sending.pin import LOCKOUT_S, MAX_WRONG_PINS, SendingPin
from sentinel_meshcore.store.engine import create_mesh_engine
from sentinel_meshcore.store.tables import MeshBase, MeshSendingPin


@pytest.fixture()
async def engine(tmp_path):
    engine = create_mesh_engine(tmp_path / "mesh.db")
    async with engine.begin() as connection:
        await connection.run_sync(MeshBase.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest.fixture()
def clock(monkeypatch):
    """The monotonic clock, moved by hand."""

    class Clock:
        now = 1_000.0

    monkeypatch.setattr(pin_module.time, "monotonic", lambda: Clock.now)
    return Clock


async def guess(sending_pin: SendingPin, times: int, pin: str = "0000") -> None:
    for _ in range(times):
        with pytest.raises(WrongPinError):
            await sending_pin.check(pin)


async def test_nothing_passes_until_a_pin_is_set(engine):
    sending_pin = SendingPin(engine)
    assert not await sending_pin.is_set()
    with pytest.raises(SendingRefusedError, match="Sending is off"):
        await sending_pin.check("")


async def test_only_the_right_pin_passes(engine):
    sending_pin = SendingPin(engine)
    await sending_pin.change("", "4821")
    assert await sending_pin.is_set()
    await sending_pin.check("4821")
    for wrong in ("", "482", "48210", "4822"):
        with pytest.raises(WrongPinError):
            await sending_pin.check(wrong)


async def test_is_stored_only_as_a_hash_with_a_salt_of_its_own(engine):
    sending_pin = SendingPin(engine)
    saved = []
    for current in ("", "4821"):
        await sending_pin.change(current, "4821")
        async with AsyncSession(engine) as session:
            saved.append((await session.scalars(select(MeshSendingPin))).one())
    first, second = saved
    assert "4821" not in (first.pin_hash, first.salt)
    assert first.salt != second.salt
    assert first.pin_hash != second.pin_hash


async def test_changing_or_removing_it_needs_the_current_one(engine):
    sending_pin = SendingPin(engine)
    await sending_pin.change("", "4821")
    for new_pin in ("9999", ""):
        with pytest.raises(WrongPinError):
            await sending_pin.change("", new_pin)
    await sending_pin.check("4821")
    await sending_pin.change("4821", "9999")
    await sending_pin.check("9999")
    await sending_pin.change("9999", "")
    assert not await sending_pin.is_set()


async def test_wrong_pins_lock_out_the_right_one_too_for_a_while(engine, clock):
    sending_pin = SendingPin(engine)
    await sending_pin.change("", "4821")
    await guess(sending_pin, MAX_WRONG_PINS)
    with pytest.raises(SendingLimitedError, match="Try again in 5 minutes") as locked:
        await sending_pin.check("4821")
    assert locked.value.retry_after_s == LOCKOUT_S
    with pytest.raises(SendingLimitedError):
        await sending_pin.change("4821", "")
    clock.now += LOCKOUT_S - 30
    with pytest.raises(SendingLimitedError, match="Try again in 1 minute[.]"):
        await sending_pin.check("4821")
    clock.now += 30
    await sending_pin.check("4821")


async def test_guesses_sent_together_are_all_counted(engine):
    sending_pin = SendingPin(engine)
    await sending_pin.change("", "4821")
    results = await asyncio.gather(
        *(sending_pin.check("0000") for _ in range(MAX_WRONG_PINS + 3)), return_exceptions=True
    )
    assert [type(result) for result in results] == [WrongPinError] * MAX_WRONG_PINS + [SendingLimitedError] * 3


async def test_the_right_pin_starts_the_count_again(engine):
    sending_pin = SendingPin(engine)
    await sending_pin.change("", "4821")
    await guess(sending_pin, MAX_WRONG_PINS - 1)
    await sending_pin.check("4821")
    await guess(sending_pin, MAX_WRONG_PINS - 1)
    await sending_pin.check("4821")


async def test_clearing_it_in_the_database_works_at_once(engine):
    sending_pin = SendingPin(engine)
    await sending_pin.change("", "4821")
    async with engine.begin() as connection:
        await connection.execute(delete(MeshSendingPin))
    with pytest.raises(SendingRefusedError):
        await sending_pin.check("4821")


class TestTokens:
    async def test_the_right_pin_lets_a_browser_in_until_the_pin_changes(self, engine):
        sending_pin = SendingPin(engine)
        setters_token = await sending_pin.change("", "4821")
        other_token = await sending_pin.check("4821")
        assert setters_token != other_token
        for token in (setters_token, other_token):
            assert await sending_pin.accepts(token)
            await sending_pin.require(token)
        # Even the same PIN set again is a new one.
        new_token = await sending_pin.change("4821", "4821")
        for token in (setters_token, other_token):
            assert not await sending_pin.accepts(token)
            with pytest.raises(WrongPinError):
                await sending_pin.require(token)
        await sending_pin.require(new_token)

    async def test_no_token_passes_once_sending_is_off(self, engine):
        sending_pin = SendingPin(engine)
        token = await sending_pin.change("", "4821")
        assert await sending_pin.change("4821", "") == ""
        assert not await sending_pin.accepts(token)
        with pytest.raises(SendingRefusedError, match="Sending is off"):
            await sending_pin.require(token)

    async def test_made_up_and_altered_ones_are_refused(self, engine):
        sending_pin = SendingPin(engine)
        browser_id, signature = (await sending_pin.change("", "4821")).split(".")
        for forged in ("", ".", "4821", browser_id, f"{browser_id}.", f"0{browser_id}.{signature}", f"{browser_id}.é"):
            assert not await sending_pin.accepts(forged), forged

    async def test_wrong_pins_do_not_stop_a_browser_already_let_in(self, engine):
        sending_pin = SendingPin(engine)
        token = await sending_pin.change("", "4821")
        await guess(sending_pin, MAX_WRONG_PINS)
        await sending_pin.require(token)
