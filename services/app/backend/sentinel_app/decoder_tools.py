"""The programs each decoder runs, and finding them where the services look (`doctor`, `decoders enable`).

Kept apart from `doctor` so `decoders enable` can warn about a missing program
without importing SDR Manager's checks.
"""

from __future__ import annotations

import os
import shutil
from collections.abc import Callable, Mapping, Sequence

from sentinel_app.service_units.layout import ServiceLayout

ProgramFinder = Callable[[str], str | None]

DECODER_TOOLS: Mapping[str, tuple[str, ...]] = {
    "voice": ("dsd-fme",),
    "aprs": ("direwolf",),
    "ais": ("direwolf",),
    "adsb": ("readsb", "socat"),
    "stub": (),
}
"""The programs each decoder kind runs (`decoder/<kind>/entrypoint.py`)."""

TOOL_FIXES: Mapping[str, str] = {
    "dsd-fme": "scripts/install/decoders/build-dsd-fme.sh",
    "direwolf": "scripts/install/decoders/build-direwolf.sh",
    "readsb": "scripts/install/decoders/build-readsb.sh",
    "socat": "install socat (apt install socat, or brew install socat)",
}
"""How to get each program: the checkout's build script, or the system package."""


def service_search_path(layout: ServiceLayout, environment: Mapping[str, str] = os.environ) -> str:
    """Where the services look for programs: the checkout's own decoder builds first (as the units set PATH)."""
    return os.pathsep.join(filter(None, [str(layout.native_binaries), environment.get("PATH", "")]))


def program_finder(layout: ServiceLayout, environment: Mapping[str, str] = os.environ) -> ProgramFinder:
    """Looks a program up on the services' search path."""
    search_path = service_search_path(layout, environment)
    return lambda name: shutil.which(name, path=search_path)


def missing_decoder_tools(kinds: Sequence[str], find_program: ProgramFinder) -> dict[str, list[str]]:
    """For each of `kinds` missing a program, which ones; empty when everything is there."""
    missing: dict[str, list[str]] = {}
    for kind in kinds:
        absent = [tool for tool in DECODER_TOOLS.get(kind, ()) if find_program(tool) is None]
        if absent:
            missing[kind] = absent
    return missing
