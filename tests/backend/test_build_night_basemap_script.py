"""
tests/backend/test_build_night_basemap_script.py

Tests for frontend/scripts/build_night_basemap.py — the generator of the NIGHT
basemap (near-black, for the red night-vision map style) from the dark `fiord`
pair. It lives outside the backend package, so it is loaded by path.

Pinned here:
  * the committed `night{,-online}.json` are exactly what the script produces
    from the committed dark pair — a hand edit, or a dark-pair change without a
    re-run, fails;
  * the colour rules: every colour becomes a grey as far above the night land
    as it was above the dark land (so faint minor names stay faint and nothing
    lighter than the land sinks into it), anything no lighter than that land
    goes black, alpha is kept, and expressions are recoloured inside;
  * the ground is pinned: black sea, a dark grey land;
  * every colour notation the dark styles use is read, and a non-colour string
    is left alone.
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

_SCRIPT = (
    Path(__file__).resolve().parents[2]
    / "frontend"
    / "scripts"
    / "build_night_basemap.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("build_night_basemap", _SCRIPT)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


night = _load()


def _style(*layers: dict) -> dict:
    return {"version": 8, "sources": {}, "layers": list(layers)}


def _grey_percent(colour: str) -> float:
    """The lightness of an `hsla(0, 0%, L%, A)` grey the script wrote."""
    assert colour.startswith("hsla(0, 0%, "), colour
    return float(colour.split(",")[2].strip().rstrip("%"))


class TestCommittedFilesAreGenerated:
    @pytest.mark.parametrize(
        ("source", "target"),
        [("fiord", "night"), ("fiord-online", "night-online")],
    )
    def test_regenerating_reproduces_the_committed_style(
        self, tmp_path, monkeypatch, source, target
    ):
        assets = _SCRIPT.parents[1] / "assets"
        (tmp_path / "assets").mkdir()
        (tmp_path / "assets" / f"{source}.json").write_text(
            (assets / f"{source}.json").read_text()
        )
        monkeypatch.setattr(night, "ASSETS", tmp_path / "assets")
        night.build(source, target)
        assert (tmp_path / "assets" / f"{target}.json").read_text() == (
            assets / f"{target}.json"
        ).read_text()


class TestParseColour:
    @pytest.mark.parametrize(
        ("text", "expected"),
        [
            ("#fff", (1.0, 1.0, 1.0, 1.0)),
            ("#000000", (0.0, 0.0, 0.0, 1.0)),
            ("rgb(255, 0, 0)", (1.0, 0.0, 0.0, 1.0)),
            ("rgba(0, 0, 255, 0.5)", (0.0, 0.0, 1.0, 0.5)),
            ("hsl(0, 0%, 100%)", (1.0, 1.0, 1.0, 1.0)),
            ("hsla(0, 100%, 50%, 0.25)", (1.0, 0.0, 0.0, 0.25)),
        ],
    )
    def test_reads_every_notation_the_dark_styles_use(self, text, expected):
        assert night._parse_colour(text) == pytest.approx(expected)

    @pytest.mark.parametrize("text", ["zoom", "#12", "red", "Noto Sans Regular"])
    def test_returns_none_for_anything_that_is_not_a_colour(self, text):
        assert night._parse_colour(text) is None


class TestNightColour:
    def test_white_becomes_the_brightest_grey_the_contrast_allows(self):
        expected = round(
            night.LAND_PERCENT
            + (1 - night.GROUND_LIGHTNESS) * night.CONTRAST_SCALE * 100,
            1,
        )
        assert _grey_percent(night._night_colour("#ffffff")) == expected

    def test_a_colour_just_above_the_dark_land_stays_just_above_the_night_land(self):
        # A minor road a hair lighter than the dark land must not sink into the
        # night land, nor jump far above it.
        grey = _grey_percent(night._night_colour("hsl(222, 23%, 36%)"))
        assert night.LAND_PERCENT < grey < night.LAND_PERCENT + 3

    def test_land_percent_is_the_land_colour_s_lightness(self):
        assert night.LAND == "#1c1c1c"
        assert night.LAND_PERCENT == pytest.approx(0x1C / 255 * 100, abs=0.1)

    def test_the_dark_land_colour_itself_goes_black(self):
        assert _grey_percent(night._night_colour("#45516E")) == 0.0

    def test_anything_darker_than_the_land_goes_black_not_negative(self):
        # Text halos and building shadows sit below the land's lightness.
        assert _grey_percent(night._night_colour("hsla(228,60%,21%,0.7)")) == 0.0

    def test_keeps_the_order_of_brightness_so_faint_names_stay_faint(self):
        city = _grey_percent(night._night_colour("hsl(195,25%,76%)"))
        village = _grey_percent(night._night_colour("hsl(195,41%,49%)"))
        assert city > village > 0

    def test_keeps_alpha(self):
        assert night._night_colour("rgba(255, 255, 255, 0.3)").endswith(", 0.3)")

    def test_leaves_a_non_colour_string_alone(self):
        assert night._night_colour("zoom") == "zoom"


class TestRecolour:
    def test_pins_the_ground_and_stamps_provenance(self):
        style = night.recolour(
            _style(
                {"id": "earth", "paint": {"fill-color": "#45516E"}},
                {"id": "water", "paint": {"fill-color": "#38435C"}},
                {"id": "background", "paint": {"background-color": "#38435C"}},
            ),
            "fiord",
        )
        paints = [layer["paint"] for layer in style["layers"]]
        assert paints[0]["fill-color"] == night.LAND
        assert paints[1]["fill-color"] == night.WATER
        assert paints[2]["background-color"] == night.LAND
        assert night.WATER == "#000000"
        assert night.LAND != night.WATER
        provenance = style["metadata"]["sentinel:provenance"]
        assert "build_night_basemap.py" in provenance
        assert "fiord.json" in provenance

    def test_recolours_inside_expressions_and_leaves_their_operators(self):
        layer = {
            "id": "place_country_major",
            "paint": {
                "text-color": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    3,
                    "rgb(157,169,177)",
                    4,
                    "#999999",
                ]
            },
        }
        colour = night.recolour(_style(layer), "fiord")["layers"][0]["paint"][
            "text-color"
        ]
        assert colour[:4] == ["interpolate", ["linear"], ["zoom"], 3]
        assert colour[4].startswith("hsla(0, 0%, ")
        assert colour[6].startswith("hsla(0, 0%, ")

    def test_only_touches_colour_paints(self):
        layer = {
            "id": "place_city",
            "paint": {
                "text-color": "#ffffff",
                "text-opacity": 0.6,
                "text-halo-width": 1,
            },
            "layout": {"text-font": ["Noto Sans Regular"]},
        }
        recoloured = night.recolour(_style(layer), "fiord")["layers"][0]
        assert recoloured["paint"]["text-opacity"] == 0.6
        assert recoloured["paint"]["text-halo-width"] == 1
        assert recoloured["layout"] == {"text-font": ["Noto Sans Regular"]}

    def test_a_pinned_layer_s_line_colour_is_still_scaled_not_pinned(self):
        # Only a pinned layer's fill is pinned; any other colour paint it has
        # follows the contrast rule.
        layer = {
            "id": "road_pier",
            "paint": {"fill-color": "#45516E", "fill-outline-color": "#ffffff"},
        }
        paint = night.recolour(_style(layer), "fiord")["layers"][0]["paint"]
        assert paint["fill-color"] == night.LAND
        assert _grey_percent(paint["fill-outline-color"]) > 0

    def test_a_layer_without_paint_is_left_as_it_is(self):
        layer = {"id": "hidden", "layout": {"visibility": "none"}}
        assert night.recolour(_style(layer), "fiord")["layers"][0] == layer
