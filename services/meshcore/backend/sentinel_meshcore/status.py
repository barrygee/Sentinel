"""How each packet source is doing, in the words every host shows the operator."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

# The same states Sentinel's KISS TNC feed reports, so the COMMS screens read alike.
SourceState = Literal["disabled", "invalid-config", "connecting", "live", "reconnecting"]
SourceKind = Literal["companion", "mqtt"]


@dataclass(frozen=True)
class SourceStatus:
    """One source's state, as the status endpoint reports it."""

    source_id: str
    kind: SourceKind
    label: str
    state: SourceState
    error: str | None = None
