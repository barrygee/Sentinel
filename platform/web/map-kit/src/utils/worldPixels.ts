/**
 * Web Mercator positions in whole-world pixels: the size a point would sit at
 * if the entire world were drawn at one zoom, measured from its top-left corner.
 *
 * Unlike `map.project`, which answers relative to the visible canvas, these
 * depend only on the place and the zoom. Panning, rotating or resizing the map
 * leaves them alone, while the distance between two points still matches the
 * distance between them on screen.
 */

/** Width of the whole world at zoom 0, in CSS pixels — MapLibre's tile size. */
const WORLD_SIZE_AT_ZOOM_ZERO_PX = 512

function worldSizePx(zoom: number): number {
  return WORLD_SIZE_AT_ZOOM_ZERO_PX * 2 ** zoom
}

/** Where a longitude/latitude falls on the whole world drawn at `zoom`. */
export function lngLatToWorldPixels(
  [longitude, latitude]: [number, number],
  zoom: number,
): { x: number; y: number } {
  const worldSize = worldSizePx(zoom)
  const latitudeRadians = (latitude * Math.PI) / 180
  return {
    x: ((longitude + 180) / 360) * worldSize,
    y: (0.5 - Math.asinh(Math.tan(latitudeRadians)) / (2 * Math.PI)) * worldSize,
  }
}

/** The longitude/latitude at a whole-world pixel position, the inverse of `lngLatToWorldPixels`. */
export function worldPixelsToLngLat(
  { x, y }: { x: number; y: number },
  zoom: number,
): [number, number] {
  const worldSize = worldSizePx(zoom)
  const latitudeRadians = Math.atan(Math.sinh((0.5 - y / worldSize) * 2 * Math.PI))
  return [(x / worldSize) * 360 - 180, (latitudeRadians * 180) / Math.PI]
}
