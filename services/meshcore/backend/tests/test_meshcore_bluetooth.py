"""Finding radios over Bluetooth, and macOS's permission (``sources.bluetooth``, ``bluetooth_permission``).

What matters: only companion radios are listed, strongest first; every way
Bluetooth can be unavailable ends in a reason the operator can act on; and
macOS's question is asked by a child process, once, however often we look.
"""

from __future__ import annotations

import asyncio
import sys
from types import SimpleNamespace

import bleak
import pytest
from bleak.exc import BleakBluetoothNotAvailableError, BleakBluetoothNotAvailableReason, BleakError

from sentinel_meshcore.sources import bluetooth, bluetooth_permission
from sentinel_meshcore.sources.bluetooth import (
    BluetoothUnavailableError,
    NearbyRadio,
    describe_bluetooth_failure,
    find_radios,
    pin_entry,
)
from sentinel_meshcore.sources.bluetooth_permission import (
    CANNOT_ASK,
    PERMISSION_NEEDED,
    PERMISSION_REFUSED,
    bluetooth_refusal,
)

UNDECIDED, RESTRICTED, DENIED, ALLOWED = range(4)


def on_platform(monkeypatch, platform: str) -> None:
    monkeypatch.setattr(sys, "platform", platform)


def not_available(reason: BleakBluetoothNotAvailableReason) -> BleakBluetoothNotAvailableError:
    return BleakBluetoothNotAvailableError("unavailable", reason)


class TestReasons:
    @pytest.mark.parametrize(
        ("failure", "reason"),
        [
            (not_available(BleakBluetoothNotAvailableReason.POWERED_OFF), "switched off"),
            (not_available(BleakBluetoothNotAvailableReason.NO_BLUETOOTH), "has no Bluetooth"),
            (not_available(BleakBluetoothNotAvailableReason.UNKNOWN), "isn't available"),
        ],
    )
    def test_says_what_is_wrong_with_bluetooth(self, failure, reason):
        assert reason in describe_bluetooth_failure(failure)

    @pytest.mark.parametrize("failure", [FileNotFoundError(), PermissionError()])
    def test_a_missing_bluetooth_service_is_only_meant_on_linux(self, monkeypatch, failure):
        on_platform(monkeypatch, "linux")
        assert "Bluetooth service" in describe_bluetooth_failure(failure)
        on_platform(monkeypatch, "darwin")
        assert describe_bluetooth_failure(failure) is None

    def test_knows_nothing_of_other_failures(self):
        assert describe_bluetooth_failure(ValueError("x")) is None


@pytest.mark.parametrize(("platform", "where"), [("darwin", "system"), ("linux", "sentinel")])
def test_the_pin_is_typed_where_the_system_allows(monkeypatch, platform, where):
    on_platform(monkeypatch, platform)
    assert pin_entry() == where


def advertised(address: str, rssi: int, local_name=None, device_name=None, services=()):
    device = SimpleNamespace(address=address, name=device_name)
    return address, (device, SimpleNamespace(local_name=local_name, rssi=rssi, service_uuids=list(services)))


class TestScan:
    @pytest.fixture(autouse=True)
    def linux(self, monkeypatch):
        on_platform(monkeypatch, "linux")

    def scan_finds(self, monkeypatch, result) -> None:
        async def discover(**_options):
            if isinstance(result, BaseException):
                raise result
            return dict(result)

        monkeypatch.setattr(bleak.BleakScanner, "discover", discover)

    async def test_lists_companion_radios_only_strongest_first(self, monkeypatch):
        self.scan_finds(
            monkeypatch,
            [
                advertised("A", -90, local_name="MeshCore-Far"),
                advertised("B", -40, local_name="Headphones"),
                advertised("C", -50, device_name="MeshCore-Near"),
                advertised("D", -60, services=["6e400001-b5a3-f393-e0a9-e50e24dcca9e"]),
            ],
        )
        assert await find_radios() == [
            NearbyRadio("C", "MeshCore-Near", -50),
            NearbyRadio("D", "", -60),
            NearbyRadio("A", "MeshCore-Far", -90),
        ]

    @pytest.mark.parametrize(
        ("failure", "reason"),
        [
            (TimeoutError(), "did not answer"),
            (BleakError("odd"), "scan failed"),
            (PermissionError(), "Bluetooth service"),
        ],
    )
    async def test_a_scan_that_cannot_run_says_why(self, monkeypatch, failure, reason):
        self.scan_finds(monkeypatch, failure)
        with pytest.raises(BluetoothUnavailableError, match=reason):
            await find_radios()

    async def test_does_not_scan_without_permission(self, monkeypatch):
        self.scan_finds(monkeypatch, AssertionError("scanned"))

        async def refused() -> str:
            return "not allowed"

        monkeypatch.setattr(bluetooth, "bluetooth_refusal", refused)
        with pytest.raises(BluetoothUnavailableError, match="not allowed"):
            await find_radios()


class FakeQuestion:
    """The child process that asks: ends with ``exit_code``, or stays open for None."""

    def __init__(self, exit_code: int | None) -> None:
        self.returncode = None
        self._exit_code = exit_code

    async def wait(self) -> int:
        if self._exit_code is None:
            await asyncio.Event().wait()
        self.returncode = self._exit_code
        return self._exit_code


class TestMacPermission:
    @pytest.fixture()
    def mac(self, monkeypatch):
        """macOS as told: ``answer`` is the permission now, ``child`` what asking leads to."""
        on_platform(monkeypatch, "darwin")
        mac = SimpleNamespace(answer=UNDECIDED, child=FakeQuestion(None), asked=0)
        monkeypatch.setitem(
            sys.modules,
            "CoreBluetooth",
            SimpleNamespace(
                CBManager=SimpleNamespace(authorization=lambda: mac.answer),
                CBManagerAuthorizationNotDetermined=UNDECIDED,
                CBManagerAuthorizationDenied=DENIED,
                CBManagerAuthorizationRestricted=RESTRICTED,
            ),
        )

        async def start_child(*command):
            assert command == (sys.executable, "-m", bluetooth_permission.__name__)
            mac.asked += 1
            return mac.child

        monkeypatch.setattr(bluetooth_permission.asyncio, "create_subprocess_exec", start_child)
        monkeypatch.setattr(bluetooth_permission, "_KILLED_WITHIN_S", 0.02)
        monkeypatch.setattr(bluetooth_permission, "_asking", None)
        return mac

    @pytest.mark.parametrize(
        ("answer", "refusal"), [(ALLOWED, None), (DENIED, PERMISSION_REFUSED), (RESTRICTED, PERMISSION_REFUSED)]
    )
    async def test_an_answer_already_given_is_not_asked_for_again(self, mac, answer, refusal):
        mac.answer = answer
        assert await bluetooth_refusal() == refusal
        assert mac.asked == 0

    async def test_one_question_stays_open_however_often_we_look(self, mac):
        assert await bluetooth_refusal() == PERMISSION_NEEDED
        assert await bluetooth_refusal() == PERMISSION_NEEDED
        assert mac.asked == 1

    async def test_a_child_macos_killed_means_it_will_not_ask(self, mac):
        mac.child = FakeQuestion(-6)
        assert await bluetooth_refusal() == CANNOT_ASK
        await bluetooth_refusal()
        assert mac.asked == 2  # The first question is over, so it is put again.

    async def test_a_child_that_failed_otherwise_is_not_blamed_on_macos(self, mac):
        mac.child = FakeQuestion(1)
        assert "could not ask" in await bluetooth_refusal()

    async def test_a_quick_answer_counts_at_once(self, mac, monkeypatch):
        mac.child = FakeQuestion(0)
        wait = mac.child.wait

        async def allow_then_exit() -> int:
            mac.answer = ALLOWED
            return await wait()

        monkeypatch.setattr(mac.child, "wait", allow_then_exit)
        assert await bluetooth_refusal() is None

    def test_the_child_asks_and_waits_for_the_answer(self, mac, monkeypatch):
        made = []

        def make_manager(delegate, queue):
            made.append((delegate, queue))
            return "manager"

        def run_a_while(_until):
            mac.answer = ALLOWED

        core_bluetooth = sys.modules["CoreBluetooth"]
        core_bluetooth.CBCentralManager = SimpleNamespace(
            alloc=lambda: SimpleNamespace(initWithDelegate_queue_=make_manager)
        )
        run_loop = SimpleNamespace(runUntilDate_=run_a_while)
        monkeypatch.setitem(
            sys.modules,
            "Foundation",
            SimpleNamespace(
                NSDate=SimpleNamespace(dateWithTimeIntervalSinceNow_=lambda seconds: seconds),
                NSRunLoop=SimpleNamespace(currentRunLoop=lambda: run_loop),
            ),
        )
        bluetooth_permission._ask()
        assert made == [(None, None)]
        assert mac.answer == ALLOWED


async def test_other_systems_need_no_permission(monkeypatch):
    on_platform(monkeypatch, "linux")
    assert await bluetooth_refusal() is None
