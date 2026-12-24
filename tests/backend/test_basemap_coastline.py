"""
tests/backend/test_basemap_coastline.py

The coastline of the bundled basemap styles. It once grew so faint, in every
theme, that the land met the sea with no visible line.
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

_FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
_BASEMAPS = ("fiord", "osm-light", "night", "mint")

_spec = importlib.util.spec_from_file_location(
    "build_night_basemap", _FRONTEND / "scripts" / "build_night_basemap.py"
)
_night_script = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_night_script)
parse_colour = _night_script.parse_colour


def _layers(basemap: str) -> list[dict]:
    return json.loads((_FRONTEND / "assets" / f"{basemap}.json").read_text())["layers"]


def _paint(basemap: str, layer_id: str) -> dict:
    return next(layer["paint"] for layer in _layers(basemap) if layer["id"] == layer_id)


def _luminance(rgb: list[float]) -> float:
    """WCAG relative luminance of an sRGB colour in 0–1."""
    red, green, blue = (
        channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4
        for channel in rgb
    )
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def _contrast_over(line: str, ground: str) -> float:
    """WCAG contrast of a (translucent) line drawn on a solid ground, with that ground."""
    *line_rgb, alpha = parse_colour(line)
    *ground_rgb, _opaque = parse_colour(ground)
    drawn = [
        alpha * line_channel + (1 - alpha) * ground_channel
        for line_channel, ground_channel in zip(line_rgb, ground_rgb, strict=True)
    ]
    lighter, darker = sorted((_luminance(drawn), _luminance(ground_rgb)), reverse=True)
    return (lighter + 0.05) / (darker + 0.05)


@pytest.mark.parametrize("basemap", _BASEMAPS)
def test_the_coastline_stands_out_from_the_land(basemap):
    coast = _paint(basemap, "coastline")["line-color"]
    land = _paint(basemap, "earth")["fill-color"]
    assert _contrast_over(coast, land) >= 2


@pytest.mark.parametrize("basemap", _BASEMAPS)
def test_the_coastline_is_wide_enough_to_show_beside_the_sea(basemap):
    # The sea is drawn over the line and hides its outer half.
    layer_ids = [layer["id"] for layer in _layers(basemap)]
    assert layer_ids.index("coastline") < layer_ids.index("water")
    assert _paint(basemap, "coastline")["line-width"] >= 2
