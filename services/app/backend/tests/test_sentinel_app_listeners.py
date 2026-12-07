"""The native main app's listeners (`sentinel_app.listeners`)."""

from __future__ import annotations

from pathlib import Path

import pytest
from backend.core.front_door import ListenerRole

from sentinel_app.listeners import Listener, TlsFiles, app_listeners

TLS = TlsFiles(Path("/c/certificate.pem"), Path("/c/private-key.pem"))


class TestListenerUrl:
    def test_plain_listener_is_http(self) -> None:
        assert Listener("web", ListenerRole.WEB, "0.0.0.0", 8080).url == "http://0.0.0.0:8080"

    def test_listener_with_tls_is_https(self) -> None:
        assert Listener("web-https", ListenerRole.WEB, "127.0.0.1", 8444, tls=TLS).url == "https://127.0.0.1:8444"

    def test_ipv6_address_is_bracketed(self) -> None:
        assert Listener("web", ListenerRole.WEB, "::", 8080).url == "http://[::]:8080"

    def test_listeners_are_required_unless_told_otherwise(self) -> None:
        assert Listener("web", ListenerRole.WEB, "0.0.0.0", 8080).required is True


class TestAppListeners:
    def test_http_https_and_the_loopback_service_listener(self) -> None:
        assert app_listeners("0.0.0.0", 8080, 8444, 8081, TLS) == [
            Listener("web", ListenerRole.WEB, "0.0.0.0", 8080),
            Listener("web-https", ListenerRole.WEB, "0.0.0.0", 8444, tls=TLS, required=False),
            Listener("service", ListenerRole.SERVICE, "127.0.0.1", 8081),
        ]

    @pytest.mark.parametrize(("https_port", "tls"), [(None, TLS), (8444, None), (None, None)])
    def test_no_https_listener_without_both_a_port_and_a_certificate(
        self, https_port: int | None, tls: TlsFiles | None
    ) -> None:
        listeners = app_listeners("0.0.0.0", 8080, https_port, 8081, tls)

        assert [listener.name for listener in listeners] == ["web", "service"]
        assert all(listener.tls is None for listener in listeners)

    def test_the_service_listener_stays_on_loopback_whatever_the_host(self) -> None:
        service = app_listeners("192.168.1.20", 9000, None, 9081, None)[-1]

        assert (service.role, service.host, service.port, service.required) == (
            ListenerRole.SERVICE,
            "127.0.0.1",
            9081,
            True,
        )
