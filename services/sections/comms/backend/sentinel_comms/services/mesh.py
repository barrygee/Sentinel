"""COMMS's host for the MeshCore live map (ADR 0012).

The MeshCore code is the self-contained `sentinel_meshcore` package; this module
is the Sentinel side of it. It turns the ``comms.mesh*`` settings into a
:class:`~sentinel_meshcore.config.MeshcoreConfig`, keeps the one container COMMS
runs, and re-reads the settings when they change. Its ``mesh_*`` tables live in the
same database as COMMS's own. The router is mounted under
``/api/comms/mesh`` by :mod:`sentinel_comms.router`.
"""

from __future__ import annotations

import logging
from typing import Any

from backend.database import AsyncSessionLocal, engine
from backend.platform.bus import bus
from backend.utils import domain_settings_map
from pydantic import ValidationError
from sentinel_meshcore.api.router import create_meshcore_router
from sentinel_meshcore.config import MeshcoreConfig
from sentinel_meshcore.container import MeshcoreContainer

logger = logging.getLogger(__name__)

# The COMMS settings that make up the MeshCore configuration, and the field each fills.
_SETTING_FIELDS: dict[str, str] = {
    "meshCompanion": "companion",
    "meshBrokers": "brokers",
    "meshChannelKeys": "channelKeys",
    "meshRetentionMinutes": "retentionMinutes",
}

container = MeshcoreContainer(engine)
router = create_meshcore_router(container)


def config_document(settings_map: dict[str, Any]) -> dict[str, Any]:
    """The MeshCore configuration document the ``comms.mesh*`` settings describe (unset keys left out)."""
    document: dict[str, Any] = {}
    for setting_key, field_name in _SETTING_FIELDS.items():
        value = settings_map.get(f"comms.{setting_key}")
        if value is not None:
            document[field_name] = value
    return document


def apply_settings(settings_map: dict[str, Any]) -> None:
    """Give the container the configuration the settings describe, or record why it can't be used.

    COMMS switched off means nothing listens, whatever the mesh settings say; how long to
    keep what was already heard still applies.
    """
    try:
        config = MeshcoreConfig.model_validate(config_document(settings_map))
        container.apply_config(config, listening=bool(settings_map.get("comms.enabled", True)))
    except ValidationError as exc:
        error = "; ".join(f"{'.'.join(str(part) for part in issue['loc'])}: {issue['msg']}" for issue in exc.errors())
        logger.warning("COMMS: the MeshCore settings can't be used: %s", error)
        container.refuse_config(error)


async def reload_settings() -> None:
    """Re-read the ``comms.mesh*`` settings (through core) and apply them."""
    async with AsyncSessionLocal() as db:
        apply_settings(await domain_settings_map("comms", db))
    await container.forget_removed_sources()


async def _on_settings_changed(payload: dict) -> None:
    if {"enabled", *_SETTING_FIELDS} & set(payload.get("keys", ())):
        try:
            await reload_settings()
        except Exception:  # core unreachable: keep the configuration in force
            logger.warning("COMMS: could not re-read the MeshCore settings", exc_info=True)


# Registered at import time, like every other subscriber (tests skip lifespan).
bus.subscribe("settings.changed.comms", _on_settings_changed)
