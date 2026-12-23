import type { GridBounds } from '@sentinel/map-kit/utils/grids/gridSystem'

/**
 * Most cells a single view may hold before a grid drops to a coarser level.
 * Keeps a wide, close-zoomed window (or a pitched map seeing to the horizon)
 * from building tens of thousands of cells.
 */
export const MAX_CELLS_IN_VIEW = 1500

/** Mercator's usable latitude; the poles themselves are never on screen. */
export const MAX_MAP_LATITUDE = 85.0511

/** Wrap a longitude into [-180, 180) and clamp a latitude into [-90, 90]. */
export function normalisePosition(longitude: number, latitude: number): [number, number] {
  const wrappedLongitude = ((((longitude + 180) % 360) + 360) % 360) - 180
  const clampedLatitude = Math.min(Math.max(latitude, -90), 90)
  return [wrappedLongitude, clampedLatitude]
}

/**
 * Clamp a window to the world (longitude ±180°, Mercator's ±85°), so a
 * zoomed-out view that wraps the antimeridian draws a grid once rather than
 * repeating it on the copies of the world either side.
 */
export function clampBoundsToMap(bounds: GridBounds): GridBounds {
  return {
    west: Math.max(bounds.west, -180),
    south: Math.max(bounds.south, -MAX_MAP_LATITUDE),
    east: Math.min(bounds.east, 180),
    north: Math.min(bounds.north, MAX_MAP_LATITUDE),
  }
}

/** The part two windows share, or null when they don't overlap. */
export function intersectBounds(first: GridBounds, second: GridBounds): GridBounds | null {
  const west = Math.max(first.west, second.west)
  const south = Math.max(first.south, second.south)
  const east = Math.min(first.east, second.east)
  const north = Math.min(first.north, second.north)
  return west < east && south < north ? { west, south, east, north } : null
}

/** Whether a position is inside a window: west and south edges in, east and north edges out. */
export function boundsContain(bounds: GridBounds, longitude: number, latitude: number): boolean {
  return (
    longitude >= bounds.west &&
    longitude < bounds.east &&
    latitude >= bounds.south &&
    latitude < bounds.north
  )
}
