"""The getting-started guides the docs service serves, read from the repo's markdown.

The in-app docs are two step-by-step guides, one per way of running Sentinel:
`docs/getting-started/full-sentinel.md` and
`docs/getting-started/sdr-manager-only.md`. The page in the app and the file
on GitHub are the same text.

Both are read on each request: they are small, and it means an edit shows on
the next load with no rebuild or restart, because the compose service
bind-mounts the checkout's guides folder.
"""

from __future__ import annotations

from pathlib import Path

from backend.config import settings

GUIDES_FOLDER = "docs/getting-started"

# The guides in tab order: the key the shell names a tab by, and its file.
GUIDE_FILES: tuple[tuple[str, str], ...] = (
    ("full-sentinel", "full-sentinel.md"),
    ("sdr-manager-only", "sdr-manager-only.md"),
)


class GuidesMissing(RuntimeError):
    """A guide is not where the service was told to find it."""


def docs_source_root() -> Path:
    """The folder holding `docs/`: `DOCS_SOURCE_DIRECTORY`, else the checkout's root."""
    if settings.docs_source_directory:
        return Path(settings.docs_source_directory).resolve()
    # services/docs/backend/sentinel_docs/library.py → the repo root (/app in the image).
    return Path(__file__).resolve().parents[4]


def read_guides(root: Path) -> dict[str, str]:
    """Every guide's markdown, keyed by guide, in tab order.

    Raises `GuidesMissing` when a guide cannot be read: the shell shows the
    "guide unavailable" page rather than half the tabs.
    """
    guides: dict[str, str] = {}
    for key, file_name in GUIDE_FILES:
        guide_file = root / GUIDES_FOLDER / file_name
        try:
            guides[key] = guide_file.read_text(encoding="utf-8")
        except OSError as error:
            raise GuidesMissing(f"cannot read {guide_file}: {error}") from error
    return guides
