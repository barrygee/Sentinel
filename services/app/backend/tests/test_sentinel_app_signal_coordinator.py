"""The one SIGTERM/SIGINT handler the native main app's listeners share (`sentinel_app.signal_coordinator`)."""

from __future__ import annotations

import os
import signal
import threading
from dataclasses import dataclass
from types import FrameType

import pytest

from sentinel_app.signal_coordinator import HANDLED_SIGNALS, SignalCoordinator


@dataclass
class FakeServer:
    should_exit: bool = False
    force_exit: bool = False


class TestStopRequests:
    def test_a_watched_server_keeps_running_until_asked(self) -> None:
        coordinator = SignalCoordinator()
        server = FakeServer()

        coordinator.watch(server)

        assert (server.should_exit, server.force_exit) == (False, False)

    def test_a_shutdown_request_stops_every_watched_server(self) -> None:
        coordinator = SignalCoordinator()
        servers = [FakeServer(), FakeServer(), FakeServer()]
        for server in servers:
            coordinator.watch(server)

        coordinator.request_shutdown()

        assert coordinator.shutdown_requested is True
        assert [(server.should_exit, server.force_exit) for server in servers] == [(True, False)] * 3

    def test_a_server_watched_after_the_request_is_stopped_at_once(self) -> None:
        coordinator = SignalCoordinator()
        coordinator.request_shutdown(force=True)
        late_server = FakeServer()

        coordinator.watch(late_server)

        assert (late_server.should_exit, late_server.force_exit) == (True, True)

    def test_a_forced_request_is_never_softened_by_a_later_one(self) -> None:
        coordinator = SignalCoordinator()
        server = FakeServer()
        coordinator.watch(server)

        coordinator.request_shutdown(force=True)
        coordinator.request_shutdown()

        assert coordinator.force_exit is True
        assert server.force_exit is True


class TestHandleSignal:
    def test_the_first_sigterm_stops_gracefully_and_is_remembered(self) -> None:
        coordinator = SignalCoordinator()
        server = FakeServer()
        coordinator.watch(server)

        coordinator.handle_signal(signal.SIGTERM, None)

        assert (server.should_exit, server.force_exit) == (True, False)
        assert coordinator.captured_signals == [signal.SIGTERM]

    def test_a_first_sigint_also_stops_gracefully(self) -> None:
        coordinator = SignalCoordinator()
        server = FakeServer()
        coordinator.watch(server)

        coordinator.handle_signal(signal.SIGINT, None)

        assert (server.should_exit, server.force_exit) == (True, False)

    def test_a_second_sigint_forces_the_exit(self) -> None:
        coordinator = SignalCoordinator()
        server = FakeServer()
        coordinator.watch(server)

        coordinator.handle_signal(signal.SIGTERM, None)
        coordinator.handle_signal(signal.SIGINT, None)

        assert server.force_exit is True
        assert coordinator.captured_signals == [signal.SIGTERM, signal.SIGINT]

    def test_a_second_sigterm_does_not_force_the_exit(self) -> None:
        coordinator = SignalCoordinator()
        server = FakeServer()
        coordinator.watch(server)

        coordinator.handle_signal(signal.SIGTERM, None)
        coordinator.handle_signal(signal.SIGTERM, None)

        assert server.force_exit is False


class TestInstalled:
    @pytest.fixture
    def recording_handlers(self) -> list[int]:
        """Install a recording handler for both signals, as the 'original' ones; restored afterwards."""
        received: list[int] = []

        def record(signal_number: int, frame: FrameType | None) -> None:
            received.append(signal_number)

        originals = {signal_number: signal.signal(signal_number, record) for signal_number in HANDLED_SIGNALS}
        yield received
        for signal_number, original in originals.items():
            signal.signal(signal_number, original)

    def test_handles_both_signals_inside_and_restores_the_originals_after(self, recording_handlers: list[int]) -> None:
        coordinator = SignalCoordinator()
        original_handler = signal.getsignal(signal.SIGTERM)

        with coordinator.installed():
            assert signal.getsignal(signal.SIGTERM) == coordinator.handle_signal
            assert signal.getsignal(signal.SIGINT) == coordinator.handle_signal

        assert signal.getsignal(signal.SIGTERM) is original_handler
        assert signal.getsignal(signal.SIGINT) is original_handler
        assert recording_handlers == []

    def test_a_real_sigterm_inside_stops_the_servers_and_is_raised_again_after(
        self, recording_handlers: list[int]
    ) -> None:
        coordinator = SignalCoordinator()
        server = FakeServer()
        coordinator.watch(server)

        with coordinator.installed():
            os.kill(os.getpid(), signal.SIGTERM)
            # The signal is handled by the coordinator, not the original handler.
            assert server.should_exit is True
            assert recording_handlers == []

        assert recording_handlers == [signal.SIGTERM]

    def test_captured_signals_are_raised_again_last_first(self, recording_handlers: list[int]) -> None:
        coordinator = SignalCoordinator()

        with coordinator.installed():
            coordinator.handle_signal(signal.SIGTERM, None)
            coordinator.handle_signal(signal.SIGINT, None)

        assert recording_handlers == [signal.SIGINT, signal.SIGTERM]

    def test_off_the_main_thread_it_installs_nothing(self, recording_handlers: list[int]) -> None:
        coordinator = SignalCoordinator()
        seen_inside: list[object] = []

        def run_in_worker() -> None:
            with coordinator.installed():
                seen_inside.append(signal.getsignal(signal.SIGTERM))
                coordinator.handle_signal(signal.SIGTERM, None)

        worker = threading.Thread(target=run_in_worker)
        worker.start()
        worker.join()

        assert seen_inside[0] is not coordinator.handle_signal
        # Nothing was installed, so nothing is raised again either.
        assert recording_handlers == []
