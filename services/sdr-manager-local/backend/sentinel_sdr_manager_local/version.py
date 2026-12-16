"""The version SDR Manager reports over its API."""

from __future__ import annotations

from backend.modules.manifest import SENTINEL_VERSION

# One repository, one release (ADR 0007): SDR Manager reports Sentinel's version.
SDR_MANAGER_LOCAL_VERSION = SENTINEL_VERSION
