"""
tests/backend/test_build_green_camo_basemap_script.py

Tests for frontend/scripts/build_green_camo_basemap.py, the generator of the
GREEN CAMO basemap from the dark one (`fiord`). It lives outside the backend
package, so it is loaded by path.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

import pytest

_SCRIPT = (
    Path(__file__).resolve().parents[2]
    / "frontend"
    / "scripts"
    / "build_green_camo_basemap.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("build_green_camo_basemap", _SCRIPT)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


camo = _load()


def _lightness(colour: str) -> float:
    """The lightness of an `hsla(228, 5%, L%, A)` colour the script wrote."""
    assert colour.startswith("hsla(228, 5%, "), colour
    return float(colour.split(",")[2].strip().rstrip("%"))


def test_regenerating_reproduces_the_committed_style(tmp_path, monkeypatch):
    assets = camo.ASSETS
    (tmp_path / "fiord.json").write_text((assets / "fiord.json").read_text())
    monkeypatch.setattr(camo, "ASSETS", tmp_path)
    camo.build("fiord", "green-camo")
    generated = (tmp_path / "green-camo.json").read_text()
    assert generated == (assets / "green-camo.json").read_text()


def test_the_geometry_is_the_dark_maps():
    def without_paint(name: str) -> list[dict]:
        style = json.loads((camo.ASSETS / f"{name}.json").read_text())
        return [
            {key: value for key, value in layer.items() if key != "paint"}
            for layer in style["layers"]
        ]

    assert without_paint("green-camo") == without_paint("fiord")


def test_every_pinned_colour_is_on_a_layer_of_the_committed_style():
    # A renamed layer would silently lose its pinned colour.
    style = json.loads((camo.ASSETS / "green-camo.json").read_text())
    paints = {layer["id"]: layer.get("paint", {}) for layer in style["layers"]}
    for layer_id, pinned in camo.PINNED_COLOURS.items():
        for key, colour in pinned.items():
            assert paints[layer_id][key] == colour, layer_id


@pytest.mark.parametrize(
    ("dark_lightness", "expected"),
    [(0.0, 0.0), (camo.GROUND_LIGHTNESS, camo.LAND_LIGHTNESS), (1.0, 1.0)],
)
def test_black_land_and_white_keep_their_places(dark_lightness, expected):
    assert camo.camo_lightness(dark_lightness) == pytest.approx(expected)


def test_colours_keep_their_order_of_lightness():
    ordered = [
        _lightness(camo.camo_colour(text))
        for text in ("#111", "#45516e", "#99a", "#fff")
    ]
    assert ordered == sorted(ordered)
    assert len(set(ordered)) == 4


def test_alpha_is_kept():
    assert camo.camo_colour("rgba(255, 255, 255, 0.4)").endswith(", 0.4)")


def test_expressions_are_recoloured_inside_and_other_values_left_alone():
    expression = ["interpolate", ["linear"], ["zoom"], 5, "#ffffff", 9, "#000000"]
    assert camo.rewrite(expression) == [
        "interpolate",
        ["linear"],
        ["zoom"],
        5,
        "hsla(228, 5%, 100.0%, 1)",
        9,
        "hsla(228, 5%, 0.0%, 1)",
    ]


def test_recolour_touches_only_colour_paints():
    style = {
        "layers": [
            {"id": "water", "paint": {"fill-color": "#123456", "fill-opacity": 0.5}},
            {"id": "no-paint"},
        ]
    }
    camo.recolour(style, "fiord")
    assert style["layers"][0]["paint"] == {
        "fill-color": camo.WATER,
        "fill-opacity": 0.5,
    }
    assert "paint" not in style["layers"][1]
    assert "build_green_camo_basemap.py" in style["metadata"]["sentinel:provenance"]
