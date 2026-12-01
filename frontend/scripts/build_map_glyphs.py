"""Build a MapLibre glyph range (signed distance fields in `.pbf`) from a font.

The map draws text from glyph files under ``frontend/assets/fonts/<fontstack>/``.
Only Noto Sans shipped there, so map-drawn labels could not use the app's own
Barlow Condensed. This script renders a font file into the same format, so a
symbol layer can name it in ``text-font``.

It follows the conventions of the glyphs MapLibre's styles already use (and
that ``node-fontnik`` produces): 24px glyphs, a 3px border round each bitmap,
signed distances scaled with radius 8 and cutoff 0.25, and each glyph's
``top`` measured from the font's ascender. Distances come from the rendered
coverage (as Mapbox's tiny-sdf computes them), which is plenty for labels.

Usage (from the repo root; the dependencies are only needed while it runs)::

    uv run --with freetype-py --with fonttools --with brotli \\
        python frontend/scripts/build_map_glyphs.py \\
        frontend/vue/public/fonts/BarlowCondensed-500.woff2 \\
        "Barlow Condensed Medium"

writes ``frontend/assets/fonts/Barlow Condensed Medium/0-255.pbf``.
"""

from __future__ import annotations

import argparse
import io
import math
from pathlib import Path

# The glyph size, border and distance scaling MapLibre's glyph files use.
GLYPH_SIZE_PX = 24
BORDER_PX = 3
SDF_RADIUS = 8
SDF_CUTOFF = 0.25

INFINITY = 1e20
FONTS_DIRECTORY = Path(__file__).resolve().parents[1] / "assets" / "fonts"


def load_font_bytes(font_path: Path) -> bytes:
    """Return the font as TrueType/OpenType bytes, unpacking WOFF/WOFF2."""
    from fontTools.ttLib import TTFont

    font = TTFont(str(font_path))
    font.flavor = None  # write plain sfnt, which FreeType reads directly
    buffer = io.BytesIO()
    font.save(buffer)
    return buffer.getvalue()


def distance_transform_1d(
    grid: list[float], offset: int, stride: int, length: int, scratch: dict
) -> None:
    """Felzenszwalb's squared-distance transform of one row or column, in place."""
    values = scratch["values"]
    parabolas = scratch["parabolas"]
    boundaries = scratch["boundaries"]
    parabolas[0] = 0
    boundaries[0] = -INFINITY
    boundaries[1] = INFINITY
    for index in range(length):
        values[index] = grid[offset + index * stride]

    rightmost = 0
    for query in range(1, length):
        while True:
            vertex = parabolas[rightmost]
            intersection = (
                (values[query] - values[vertex] + query * query - vertex * vertex)
                / (query - vertex)
                / 2
            )
            if intersection <= boundaries[rightmost] and rightmost > 0:
                rightmost -= 1
                continue
            break
        if intersection <= boundaries[rightmost]:
            # The first parabola is always kept; replace it outright.
            parabolas[0] = query
            boundaries[0] = -INFINITY
            boundaries[1] = INFINITY
            rightmost = 0
            continue
        rightmost += 1
        parabolas[rightmost] = query
        boundaries[rightmost] = intersection
        boundaries[rightmost + 1] = INFINITY

    rightmost = 0
    for query in range(length):
        while boundaries[rightmost + 1] < query:
            rightmost += 1
        vertex = parabolas[rightmost]
        delta = query - vertex
        grid[offset + query * stride] = values[vertex] + delta * delta


def distance_transform_2d(grid: list[float], width: int, height: int) -> None:
    """Squared distance transform of a whole grid: columns, then rows."""
    longest = max(width, height)
    scratch = {
        "values": [0.0] * longest,
        "parabolas": [0] * longest,
        "boundaries": [0.0] * (longest + 1),
    }
    for column in range(width):
        distance_transform_1d(grid, column, width, height, scratch)
    for row in range(height):
        distance_transform_1d(grid, row * width, 1, width, scratch)


def signed_distance_field(coverage: list[int], width: int, height: int) -> bytes:
    """Turn a glyph's coverage bitmap into a bordered signed distance field.

    Partly covered pixels place the edge inside the pixel (tiny-sdf's method),
    so the field keeps the anti-aliased outline rather than a stair-step.
    """
    padded_width = width + 2 * BORDER_PX
    padded_height = height + 2 * BORDER_PX
    size = padded_width * padded_height
    outside = [INFINITY] * size
    inside = [0.0] * size
    for row in range(height):
        for column in range(width):
            alpha = coverage[row * width + column] / 255
            if alpha == 0:
                continue
            index = (row + BORDER_PX) * padded_width + column + BORDER_PX
            if alpha == 1:
                outside[index] = 0.0
                inside[index] = INFINITY
            else:
                edge = 0.5 - alpha
                outside[index] = edge * edge if edge > 0 else 0.0
                inside[index] = edge * edge if edge < 0 else 0.0

    distance_transform_2d(outside, padded_width, padded_height)
    distance_transform_2d(inside, padded_width, padded_height)

    field = bytearray(size)
    for index in range(size):
        distance = math.sqrt(outside[index]) - math.sqrt(inside[index])
        value = round(255 - 255 * (distance / SDF_RADIUS + SDF_CUTOFF))
        field[index] = min(255, max(0, value))
    return bytes(field)


def encode_varint(value: int) -> bytes:
    """A protobuf base-128 varint."""
    encoded = bytearray()
    while True:
        byte = value & 0x7F
        value >>= 7
        if value:
            encoded.append(byte | 0x80)
        else:
            encoded.append(byte)
            return bytes(encoded)


def encode_zigzag(value: int) -> int:
    """A protobuf `sint32` value."""
    return (value << 1) ^ (value >> 31)


def varint_field(number: int, value: int) -> bytes:
    return encode_varint(number << 3) + encode_varint(value)


def bytes_field(number: int, payload: bytes) -> bytes:
    return encode_varint((number << 3) | 2) + encode_varint(len(payload)) + payload


def encode_glyph(
    code_point: int,
    bitmap: bytes,
    width: int,
    height: int,
    left: int,
    top: int,
    advance: int,
) -> bytes:
    """One `glyph` message of MapLibre's glyphs.proto."""
    message = varint_field(1, code_point)
    if bitmap:
        message += bytes_field(2, bitmap)
    message += varint_field(3, width)
    message += varint_field(4, height)
    message += varint_field(5, encode_zigzag(left))
    message += varint_field(6, encode_zigzag(top))
    message += varint_field(7, advance)
    return message


def build_range(font_bytes: bytes, fontstack: str, first: int, last: int) -> bytes:
    """Render code points first..last into one glyph range file."""
    import freetype

    face = freetype.Face(io.BytesIO(font_bytes))
    face.set_pixel_sizes(0, GLYPH_SIZE_PX)
    ascender = round(face.size.ascender / 64)

    glyph_messages = []
    for code_point in range(first, last + 1):
        if face.get_char_index(code_point) == 0:
            continue  # not in the font; MapLibre draws nothing for it
        face.load_char(code_point, freetype.FT_LOAD_RENDER)
        slot = face.glyph
        bitmap = slot.bitmap
        width, height = bitmap.width, bitmap.rows
        # Rows can be padded past the glyph's width; keep only its pixels.
        coverage = [
            bitmap.buffer[row * bitmap.pitch + column]
            for row in range(height)
            for column in range(width)
        ]
        field = (
            signed_distance_field(coverage, width, height) if width and height else b""
        )
        glyph_messages.append(
            encode_glyph(
                code_point,
                field,
                width,
                height,
                slot.bitmap_left,
                slot.bitmap_top - ascender,
                round(slot.advance.x / 64),
            )
        )

    stack = bytes_field(1, fontstack.encode())
    stack += bytes_field(2, f"{first}-{last}".encode())
    for message in glyph_messages:
        stack += bytes_field(3, message)
    return bytes_field(1, stack)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("font", type=Path, help="TTF, OTF, WOFF or WOFF2 file")
    parser.add_argument(
        "fontstack", help='name the style uses, e.g. "Barlow Condensed Medium"'
    )
    parser.add_argument(
        "--ranges",
        type=int,
        default=1,
        help="how many 256-glyph ranges to build from 0 (1 covers Latin-1)",
    )
    arguments = parser.parse_args()

    font_bytes = load_font_bytes(arguments.font)
    output_directory = FONTS_DIRECTORY / arguments.fontstack
    output_directory.mkdir(parents=True, exist_ok=True)
    for range_index in range(arguments.ranges):
        first = range_index * 256
        last = first + 255
        output_path = output_directory / f"{first}-{last}.pbf"
        output_path.write_bytes(
            build_range(font_bytes, arguments.fontstack, first, last)
        )
        print(f"wrote {output_path}")


if __name__ == "__main__":
    main()
