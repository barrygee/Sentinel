"""Which parts of Sentinel the main app runs.

Core always runs. Every other part is a component, named by its service id
(the id its manifest registers). Two settings choose them:

- `SENTINEL_MODE` (`settings.sentinel_mode`) sets what is allowed. `full`
  allows every component; `sdr-manager-local-only` allows only the docs, as
  that mode's shell is just SDR Manager's Settings page (ADR 0007).
- `SENTINEL_COMPONENTS` (`settings.sentinel_components`) narrows that down: a
  comma-separated list of component ids. Empty means everything the mode
  allows. `core` may be listed, and alone it means core and nothing else.
  It is how a section is switched off in the field, and how CI reproduces the
  sections-absent and sdr-absent legs without separate containers.
"""

from __future__ import annotations

from collections.abc import Iterable

from backend.config import Settings

# Every component. Each id is the service id of the part's manifest, as the
# native-smoke legs name them.
ALL_COMPONENTS: frozenset[str] = frozenset(
    {"air", "space", "sea", "comms", "sdr", "radio", "docs", "sdr-manager-remote"}
)

# What each mode allows. SDR Manager-only mode serves just SDR Manager's
# Settings page, which needs core and the in-app docs but no section.
COMPONENTS_ALLOWED_BY_MODE: dict[str, frozenset[str]] = {
    "full": ALL_COMPONENTS,
    "sdr-manager-local-only": frozenset({"docs"}),
}

# Accepted in SENTINEL_COMPONENTS but never selected: core always runs, and
# naming it lets `SENTINEL_COMPONENTS=core` mean "no components".
CORE_COMPONENT_ID = "core"


# Old component ids still accepted in SENTINEL_COMPONENTS, so an existing
# sentinel.env keeps starting: (old id -> current id).
RENAMED_COMPONENT_IDS: dict[str, str] = {"land": "comms"}


class UnknownComponentError(ValueError):
    """SENTINEL_COMPONENTS names a component that does not exist."""


def parse_component_list(component_list: str) -> frozenset[str] | None:
    """Read a SENTINEL_COMPONENTS value into a set of component ids.

    Ids are trimmed and lower-cased; empty entries are skipped, so a trailing
    comma is harmless. A renamed component's old id counts as its current one
    (`RENAMED_COMPONENT_IDS`). Returns None for an empty value, meaning "no limit".

    Raises:
        UnknownComponentError: an id is neither a component nor `core`. Failing
            at startup beats silently running without a part someone meant to
            switch on.
    """
    requested_ids = {entry.strip().lower() for entry in component_list.split(",")} - {""}
    if not requested_ids:
        return None
    requested_ids = {RENAMED_COMPONENT_IDS.get(requested_id, requested_id) for requested_id in requested_ids}
    unknown_ids = requested_ids - ALL_COMPONENTS - {CORE_COMPONENT_ID}
    if unknown_ids:
        known_ids = ", ".join(sorted(ALL_COMPONENTS | {CORE_COMPONENT_ID}))
        raise UnknownComponentError(
            f"SENTINEL_COMPONENTS names unknown component(s) {', '.join(sorted(unknown_ids))}; known: {known_ids}"
        )
    return frozenset(requested_ids - {CORE_COMPONENT_ID})


def select_components(mode: str, component_list: str) -> frozenset[str]:
    """The components to run: those the mode allows, narrowed by SENTINEL_COMPONENTS.

    A component listed in SENTINEL_COMPONENTS but not allowed by the mode is
    left out, not an error: the mode is set by the deployment, the list by the
    operator, and the mode wins.
    """
    allowed_components = COMPONENTS_ALLOWED_BY_MODE[mode]
    requested_components = parse_component_list(component_list)
    if requested_components is None:
        return allowed_components
    return allowed_components & requested_components


def components_from_settings(app_settings: Settings) -> frozenset[str]:
    """The components this deployment runs, from its SENTINEL_MODE and SENTINEL_COMPONENTS."""
    return select_components(app_settings.sentinel_mode, app_settings.sentinel_components)


def keep_selected[PartType](
    tagged_parts: Iterable[tuple[str | None, PartType]], components: frozenset[str]
) -> list[PartType]:
    """The parts whose component is selected, in their original order.

    Each part is tagged with its component id, or None for core's own parts,
    which are always kept. Keeping the order is what keeps lifecycle order and
    route-matching order intact whatever is switched off.
    """
    return [part for component_id, part in tagged_parts if component_id is None or component_id in components]
