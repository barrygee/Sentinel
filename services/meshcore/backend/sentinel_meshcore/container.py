"""Wires the MeshCore live map's parts together for one host.

A host makes one :class:`MeshcoreContainer`, hands it the current
:class:`~sentinel_meshcore.config.MeshcoreConfig`, and calls :meth:`apply_config`
whenever the operator changes it. The router reads everything it serves from
here, so the same container works under Sentinel or standalone.
"""

from __future__ import annotations

from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.status import SourceStatus


class MeshcoreContainer:
    """The live map's state for one host: its configuration and its sources."""

    def __init__(self, config: MeshcoreConfig | None = None) -> None:
        self._config = config or MeshcoreConfig()
        self._config_error: str | None = None

    @property
    def config(self) -> MeshcoreConfig:
        """The configuration in force."""
        return self._config

    @property
    def config_error(self) -> str | None:
        """Why the host's last configuration was refused, or None when it was accepted."""
        return self._config_error

    def apply_config(self, config: MeshcoreConfig) -> None:
        """Adopt a new configuration (sources follow it once they exist)."""
        self._config = config
        self._config_error = None

    def refuse_config(self, error: str) -> None:
        """Record that the host's configuration was invalid; nothing listens until it is fixed."""
        self._config = MeshcoreConfig()
        self._config_error = error

    def source_statuses(self) -> list[SourceStatus]:
        """Every configured source and its state, the companion first.

        No source connects yet: the radio and MQTT adapters arrive in later
        changes, so a configured source reads ``disabled`` until then.
        """
        statuses: list[SourceStatus] = []
        companion = self._config.companion
        if companion is not None:
            where = companion.serial_device if companion.transport == "serial" else companion.tcp_host
            statuses.append(
                SourceStatus(source_id="companion", kind="companion", label=f"Companion ({where})", state="disabled")
            )
        for broker in self._config.brokers:
            statuses.append(
                SourceStatus(
                    source_id=f"mqtt:{broker.id}",
                    kind="mqtt",
                    label=broker.label or broker.host,
                    state="disabled",
                )
            )
        return statuses
