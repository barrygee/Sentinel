#!/usr/bin/env python3
"""Generate the NIGHT basemap styles from the dark (`fiord`) pair: the same map, near-black.

NIGHT is the map style for use in the dark. The page draws it, and everything
else, in red only (the NIGHT palette and red layer in
`frontend/assets/template.css`), which keeps each pixel's brightness and drops
its hue — so what matters here is brightness, not colour. The sea goes black
and the land a dark grey, and every other paint keeps the CONTRAST it had
against the dark map's land: a road or name only a little lighter than the
dark land stays only a little lighter than the night land. So the night map shows the same names, at the
same strength, as the dark map does; scaling every colour by one factor
instead lifted the faint minor names clear of the black and crowded the map.


Like `build_light_basemap.py`, this does not author a style: it copies
`fiord{,-online}.json` and rewrites only colour paints, so all three palettes
share one geometry and every layer-id-driven control keeps working. Run it
after any change to the dark pair:

    python3 frontend/scripts/build_night_basemap.py

Colours are turned grey (hue is thrown away by the red layer anyway, and a
grey style is easier to judge by eye) at `LAND + (lightness -
GROUND_LIGHTNESS) * CONTRAST_SCALE`; anything no lighter than the dark land
(rivers, text halos, building shadows) goes black. Fills that make up the ground are pinned instead, by layer
id, so the sea is true black and the land only a hair lighter.
"""

from __future__ import annotations

import colorsys
import json
import re
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / "assets"

# The dark map's land (`earth`, #45516E): every colour is measured against it.
GROUND_LIGHTNESS = colorsys.rgb_to_hls(0x45 / 255, 0x51 / 255, 0x6E / 255)[1]
# How much of that contrast survives. The dark map is seen through a
# brightness(0.65) canvas filter (MapLibreMap.vue); the night map is not, so it
# takes about the same share here.
CONTRAST_SCALE = 0.7

# The ground, pinned rather than scaled: black sea and a dark grey land, so the
# coast shows by the change of ground as it does on the dark map (where the
# land is the lighter of the two too). #0b0b0b was too dark to tell land from
# sea in the dark.
LAND = "#1c1c1c"
LAND_PERCENT = round(
    colorsys.rgb_to_hls(0x1C / 255, 0x1C / 255, 0x1C / 255)[1] * 100, 1
)
WATER = "#000000"
PINNED_FILL_COLOURS = {
    # The land in the online build (it has no earth layer); the offline build
    # draws earth and water over it, so the land colour is right for both.
    "background": LAND,
    "surroundings_earth": LAND,
    "surroundings_water": WATER,
    "earth": LAND,
    "water": WATER,
    "road_area_pier": LAND,
    "road_pier": LAND,
}

_HEX = re.compile(r"^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")
_FUNCTIONAL = re.compile(r"^(rgba?|hsla?)\(\s*([^)]*)\)$")


def _parse_colour(text: str) -> tuple[float, float, float, float] | None:
    """An sRGB colour as (red, green, blue, alpha) in 0–1, or None if `text` is not one."""
    text = text.strip()
    hex_match = _HEX.match(text)
    if hex_match:
        digits = hex_match.group(1)
        if len(digits) == 3:
            digits = "".join(digit * 2 for digit in digits)
        red, green, blue = (
            int(digits[index : index + 2], 16) / 255 for index in (0, 2, 4)
        )
        return red, green, blue, 1.0
    functional = _FUNCTIONAL.match(text)
    if not functional:
        return None
    kind, arguments = functional.groups()
    parts = [part.strip() for part in arguments.split(",")]
    alpha = float(parts[3]) if len(parts) == 4 else 1.0
    if kind.startswith("rgb"):
        red, green, blue = (float(part) / 255 for part in parts[:3])
        return red, green, blue, alpha
    hue = float(parts[0]) / 360
    saturation = float(parts[1].rstrip("%")) / 100
    lightness = float(parts[2].rstrip("%")) / 100
    red, green, blue = colorsys.hls_to_rgb(hue, lightness, saturation)
    return red, green, blue, alpha


def _night_colour(text: str) -> str:
    """`text` as a grey as far above the night land as it was above the dark land, alpha kept.

    Anything no lighter than the dark land (rivers, text halos, building
    shadows) goes black instead, so it still reads as a dark line on the land.
    """
    parsed = _parse_colour(text)
    if parsed is None:
        return text
    red, green, blue, alpha = parsed
    _hue, lightness, _saturation = colorsys.rgb_to_hls(red, green, blue)
    if lightness <= GROUND_LIGHTNESS:
        return f"hsla(0, 0%, 0%, {alpha:g})"
    grey_percent = round(
        LAND_PERCENT + (lightness - GROUND_LIGHTNESS) * CONTRAST_SCALE * 100, 1
    )
    return f"hsla(0, 0%, {grey_percent}%, {alpha:g})"


def _rewrite(value: object) -> object:
    """Rewrite every colour string in a paint value, including inside expressions."""
    if isinstance(value, str):
        return _night_colour(value)
    if isinstance(value, list):
        return [_rewrite(item) for item in value]
    return value


PROVENANCE = (
    "Generated by frontend/scripts/build_night_basemap.py from {source}.json — "
    "identical geometry, every colour turned to a grey that keeps its contrast against "
    "the dark land, land and sea pinned near-black. Do not hand-edit: re-run the script "
    "instead, or the palettes drift apart."
)


def recolour(style: dict, source_name: str) -> dict:
    """Give `style` (a copy of the dark map) its night paints, in place, and return it."""
    for layer in style["layers"]:
        paint = layer.get("paint", {})
        for key in list(paint):
            if "color" not in key:
                continue
            pinned = PINNED_FILL_COLOURS.get(layer["id"])
            paint[key] = (
                pinned
                if pinned and key in ("fill-color", "background-color")
                else _rewrite(paint[key])
            )
    style.setdefault("metadata", {})["sentinel:provenance"] = PROVENANCE.format(
        source=source_name
    )
    return style


def build(source_name: str, target_name: str) -> None:
    """Write `<target_name>.json` from `<source_name>.json` with night paints."""
    style = json.loads((ASSETS / f"{source_name}.json").read_text(encoding="utf-8"))
    (ASSETS / f"{target_name}.json").write_text(
        json.dumps(recolour(style, source_name), indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    build("fiord", "night")
    build("fiord-online", "night-online")
