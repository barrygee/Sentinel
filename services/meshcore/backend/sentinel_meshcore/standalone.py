"""The MeshCore live map as an app of its own, with no Sentinel around it.

``python -m sentinel_meshcore`` serves the API under ``/api/mesh``. Settings
come from ``MESHCORE_*`` environment variables or a ``meshcore.env`` file
beside where it runs; the sources (companion, brokers, channel keys) come from
the JSON file ``MESHCORE_CONFIG_FILE`` names, in the same shape Sentinel keeps
them, so a configuration moves between the two unchanged. The built frontend is
served from here in a later change.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path

from fastapi import FastAPI
from pydantic import ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict

from sentinel_meshcore.api.router import create_meshcore_router
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer

logger = logging.getLogger(__name__)

API_PREFIX = "/api/mesh"


class StandaloneSettings(BaseSettings):
    """The standalone app's own settings (``MESHCORE_*``)."""

    model_config = SettingsConfigDict(env_prefix="MESHCORE_", env_file="meshcore.env", extra="ignore")

    # Loopback by default: put it on the network only on purpose.
    host: str = "127.0.0.1"
    port: int = 8000
    # Sources, channel keys and retention, as JSON (see MeshcoreConfig). Unset = no sources.
    config_file: Path | None = None


def load_meshcore_config(config_file: Path | None) -> MeshcoreConfig:
    """Read the sources file, or return an empty configuration when none is named.

    Raises:
        ValueError: when the file can't be read or doesn't describe a valid configuration.
    """
    if config_file is None:
        return MeshcoreConfig()
    try:
        document = json.loads(config_file.read_text(encoding="utf-8"))
        return MeshcoreConfig.model_validate(document)
    except (OSError, json.JSONDecodeError, ValidationError) as exc:
        raise ValueError(f"can't use {config_file}: {exc}") from exc


def create_standalone_app(config: MeshcoreConfig | None = None) -> FastAPI:
    """Build the standalone app around one container holding ``config``."""
    container = MeshcoreContainer(config)
    app = FastAPI(title="MeshCore live map")
    app.state.meshcore = container
    app.include_router(create_meshcore_router(container), prefix=API_PREFIX)
    return app
