"""The sending login (``sentinel_meshcore.sending.login``).

What matters: nothing passes without the right username and password, the
password isn't stored, guessing is stopped however the guesses are sent, and a
browser's token lasts exactly as long as the login it came from.
"""

from __future__ import annotations

import asyncio

import pytest
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from sentinel_meshcore.sending import login as login_module
from sentinel_meshcore.sending.login import LOCKOUT_S, MAX_WRONG_LOGINS, SendingLogin
from sentinel_meshcore.sending.outgoing import SendingLimitedError, SendingRefusedError, WrongLoginError
from sentinel_meshcore.store.engine import create_mesh_engine
from sentinel_meshcore.store.tables import MeshBase, MeshSendingLogin

USERNAME = "Barney"
PASSWORD = "long enough"
NEW_PASSWORD = "another one"


@pytest.fixture()
async def engine(tmp_path):
    engine = create_mesh_engine(tmp_path / "mesh.db")
    async with engine.begin() as connection:
        await connection.run_sync(MeshBase.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest.fixture()
def unset(engine) -> SendingLogin:
    return SendingLogin(engine)


@pytest.fixture()
async def login(unset) -> SendingLogin:
    """A login that is set."""
    await unset.change("", USERNAME, PASSWORD)
    return unset


@pytest.fixture()
def clock(monkeypatch):
    """The monotonic clock, moved by hand."""

    class Clock:
        now = 1_000.0

    monkeypatch.setattr(login_module.time, "monotonic", lambda: Clock.now)
    return Clock


async def guess(login: SendingLogin, times: int) -> None:
    for _ in range(times):
        with pytest.raises(WrongLoginError):
            await login.sign_in(USERNAME, "wrong")


async def test_nothing_passes_until_a_login_is_set(unset):
    assert not await unset.is_set()
    with pytest.raises(SendingRefusedError, match="Transmit is off"):
        await unset.sign_in("", "")


async def test_only_the_right_username_and_password_pass(login):
    assert await login.is_set()
    for username in (USERNAME, "barney", " BARNEY "):
        await login.sign_in(username, PASSWORD)
    refusals = set()
    for username, password in (
        ("", PASSWORD),
        ("fred", PASSWORD),
        (USERNAME, ""),
        (USERNAME, PASSWORD.upper()),
    ):
        with pytest.raises(WrongLoginError) as refused:
            await login.sign_in(username, password)
        refusals.add(str(refused.value))
    assert len(refusals) == 1  # it doesn't tell which was wrong


async def test_a_wrong_username_counts_as_a_guess(login):
    for _ in range(MAX_WRONG_LOGINS):
        with pytest.raises(WrongLoginError):
            await login.sign_in("fred", PASSWORD)
    with pytest.raises(SendingLimitedError):
        await login.sign_in(USERNAME, PASSWORD)


async def test_the_password_is_stored_only_as_a_hash_with_a_salt_of_its_own(engine, login):
    saved = []
    for _ in range(2):
        async with AsyncSession(engine) as session:
            saved.append((await session.scalars(select(MeshSendingLogin))).one())
        await login.change(PASSWORD, f" {USERNAME} ", PASSWORD)
    first, second = saved
    assert (first.username, second.username) == (USERNAME, USERNAME)
    assert PASSWORD not in (first.password_hash, first.salt)
    assert first.salt != second.salt
    assert first.password_hash != second.password_hash


async def test_changing_or_removing_it_needs_the_current_password(login):
    for new_password in (NEW_PASSWORD, ""):
        with pytest.raises(WrongLoginError):
            await login.change("", USERNAME, new_password)
    await login.sign_in(USERNAME, PASSWORD)
    await login.change(PASSWORD, "Wilma", NEW_PASSWORD)
    with pytest.raises(WrongLoginError):
        await login.sign_in(USERNAME, NEW_PASSWORD)
    await login.sign_in("Wilma", NEW_PASSWORD)
    await login.change(NEW_PASSWORD, "", "")
    assert not await login.is_set()


async def test_wrong_guesses_lock_out_the_right_login_too_for_a_while(login, clock):
    await guess(login, MAX_WRONG_LOGINS)
    with pytest.raises(SendingLimitedError, match="Try again in 5 minutes") as locked:
        await login.sign_in(USERNAME, PASSWORD)
    assert locked.value.retry_after_s == LOCKOUT_S
    with pytest.raises(SendingLimitedError):
        await login.change(PASSWORD, "", "")
    clock.now += LOCKOUT_S - 30
    with pytest.raises(SendingLimitedError, match="Try again in 1 minute[.]"):
        await login.sign_in(USERNAME, PASSWORD)
    clock.now += 30
    await login.sign_in(USERNAME, PASSWORD)


async def test_guesses_sent_together_are_all_counted(login):
    results = await asyncio.gather(
        *(login.sign_in(USERNAME, "wrong") for _ in range(MAX_WRONG_LOGINS + 3)), return_exceptions=True
    )
    assert [type(result) for result in results] == [WrongLoginError] * MAX_WRONG_LOGINS + [SendingLimitedError] * 3


async def test_a_right_one_starts_the_count_again(login):
    for _ in range(2):
        await guess(login, MAX_WRONG_LOGINS - 1)
        await login.sign_in(USERNAME, PASSWORD)


async def test_clearing_it_in_the_database_works_at_once(engine, login):
    async with engine.begin() as connection:
        await connection.execute(delete(MeshSendingLogin))
    with pytest.raises(SendingRefusedError):
        await login.sign_in(USERNAME, PASSWORD)


class TestTokens:
    async def test_signing_in_lasts_until_the_login_changes(self, unset):
        setters_token = await unset.change("", USERNAME, PASSWORD)
        other_token = await unset.sign_in(USERNAME, PASSWORD)
        assert setters_token != other_token
        for token in (setters_token, other_token):
            assert await unset.accepts(token)
            await unset.require(token)
        # Even the same password set again is a new one.
        new_token = await unset.change(PASSWORD, USERNAME, PASSWORD)
        for token in (setters_token, other_token):
            assert not await unset.accepts(token)
            with pytest.raises(WrongLoginError):
                await unset.require(token)
        await unset.require(new_token)

    async def test_no_token_passes_once_sending_is_off(self, unset):
        token = await unset.change("", USERNAME, PASSWORD)
        assert await unset.change(PASSWORD, "", "") == ""
        assert not await unset.accepts(token)
        with pytest.raises(SendingRefusedError, match="Transmit is off"):
            await unset.require(token)

    async def test_made_up_and_altered_ones_are_refused(self, unset):
        browser_id, signature = (await unset.change("", USERNAME, PASSWORD)).split(".")
        for forged in (
            "",
            ".",
            PASSWORD,
            browser_id,
            f"{browser_id}.",
            f"0{browser_id}.{signature}",
            f"{browser_id}.é",
        ):
            assert not await unset.accepts(forged), forged

    async def test_wrong_guesses_do_not_stop_a_browser_already_signed_in(self, login):
        token = await login.sign_in(USERNAME, PASSWORD)
        await guess(login, MAX_WRONG_LOGINS)
        await login.require(token)
