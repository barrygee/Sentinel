/**
 * Maidenhead Locator System helpers: the grid square references radio amateurs
 * use worldwide (e.g. `IO91pm`).
 *
 * A locator is read in pairs, each pair dividing the cell before it:
 *
 *   1. field     — 2 letters A–R, 18 × 18 cells of 20° longitude × 10° latitude
 *   2. square    — 2 digits 0–9,  10 × 10 cells of 2° × 1°
 *   3. subsquare — 2 letters a–x, 24 × 24 cells of 5′ × 2.5′
 *   4. extended  — 2 digits 0–9,  10 × 10 cells of 30″ × 15″
 *
 * Longitude is counted from 180° W and latitude from 90° S, so `AA` is the
 * south-west corner of the world and `RR` the north-east.
 */

import type {
  CoordinateGrid,
  GridBounds,
  GridCell,
  GridCellProperties,
  GridLineProperties,
  GridSystem,
} from '@sentinel/map-kit/utils/grids/gridSystem'

/** How many characters pairs a locator has: field, square, subsquare, extended. */
export type MaidenheadPrecision = 1 | 2 | 3 | 4

/** One level of the grid: its cell size in degrees and how a pair is spelt. */
interface MaidenheadLevel {
  /** Cell width, degrees of longitude. */
  readonly lonStep: number
  /** Cell height, degrees of latitude. */
  readonly latStep: number
  /** How many cells the parent cell splits into along each axis. */
  readonly divisions: number
  /** Spell the pair as letters (`A`/`a`) or digits. */
  readonly spelling: 'upper' | 'lower' | 'digit'
}

/** The four levels, coarsest first; index = precision − 1. */
const LEVELS: readonly MaidenheadLevel[] = [
  { lonStep: 20, latStep: 10, divisions: 18, spelling: 'upper' },
  { lonStep: 2, latStep: 1, divisions: 10, spelling: 'digit' },
  { lonStep: 2 / 24, latStep: 1 / 24, divisions: 24, spelling: 'lower' },
  { lonStep: 2 / 240, latStep: 1 / 240, divisions: 10, spelling: 'digit' },
]

/**
 * Most cells a single view may hold before the grid drops to a coarser level.
 * Keeps a wide, close-zoomed window (or a pitched map seeing to the horizon)
 * from building tens of thousands of labels.
 */
const MAX_CELLS_IN_VIEW = 1500

/** Mercator's usable latitude; the poles themselves are never on screen. */
const MAX_MAP_LATITUDE = 85.0511

/** Lowest map zoom each precision is drawn from (see `precisionForZoom`). */
const PRECISION_MIN_ZOOM: Readonly<Record<MaidenheadPrecision, number>> = {
  1: 0,
  // A 2° square is ~45 px across at zoom 5: just room for "IO91".
  2: 5,
  // A 5′ subsquare is ~60 px at zoom 10, room for "IO91pm".
  3: 10,
  // A 30″ extended square is ~100 px at zoom 14, room for "IO91pm23".
  4: 14,
}

/** Wrap a longitude into [-180, 180) and clamp a latitude into [-90, 90]. */
function normalisePosition(longitude: number, latitude: number): [number, number] {
  const wrappedLongitude = ((((longitude + 180) % 360) + 360) % 360) - 180
  // 90° N itself lands one cell past the top row; the per-level min() in
  // locatorForPosition keeps it in row R rather than spelling an 'S'.
  const clampedLatitude = Math.min(Math.max(latitude, -90), 90)
  return [wrappedLongitude, clampedLatitude]
}

/** The character for cell `index` (0-based) of a level. */
function spellPair(index: number, spelling: MaidenheadLevel['spelling']): string {
  if (spelling === 'digit') return String(index)
  const base = spelling === 'upper' ? 'A' : 'a'
  return String.fromCharCode(base.charCodeAt(0) + index)
}

/**
 * The locator for a position, to the given precision (default: subsquare,
 * the six characters hams usually quote, e.g. `IO91pm`).
 *
 * @throws RangeError when either coordinate is not a finite number.
 */
export function locatorForPosition(
  longitude: number,
  latitude: number,
  precision: MaidenheadPrecision = 3,
): string {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    throw new RangeError('A Maidenhead locator needs a finite longitude and latitude')
  }
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  // Work in offsets from the grid's south-west corner, peeling one level off
  // at a time, so each pair is the cell index within its parent.
  let lonRemainder = wrappedLongitude + 180
  let latRemainder = clampedLatitude + 90
  let locator = ''
  for (const level of LEVELS.slice(0, precision)) {
    // min() guards against float error rounding a remainder up to a full cell.
    const lonIndex = Math.min(Math.floor(lonRemainder / level.lonStep), level.divisions - 1)
    const latIndex = Math.min(Math.floor(latRemainder / level.latStep), level.divisions - 1)
    locator += spellPair(lonIndex, level.spelling) + spellPair(latIndex, level.spelling)
    lonRemainder -= lonIndex * level.lonStep
    latRemainder -= latIndex * level.latStep
  }
  return locator
}

/** The finest precision worth drawing at a map zoom level. */
export function precisionForZoom(zoom: number): MaidenheadPrecision {
  if (zoom >= PRECISION_MIN_ZOOM[4]) return 4
  if (zoom >= PRECISION_MIN_ZOOM[3]) return 3
  if (zoom >= PRECISION_MIN_ZOOM[2]) return 2
  return 1
}

/** One view of the Maidenhead grid; its level is the precision drawn. */
export interface MaidenheadGrid extends CoordinateGrid {
  readonly level: MaidenheadPrecision
}

/** Whether `value` falls on a multiple of `step`, allowing for float error. */
function isMultipleOf(value: number, step: number): boolean {
  const ratio = value / step
  return Math.abs(ratio - Math.round(ratio)) < 1e-6
}

/**
 * Build the grid for a window at a precision, stepping down to a coarser
 * level if the finer one would hold more than MAX_CELLS_IN_VIEW cells.
 *
 * Bounds are clamped to the world (longitude ±180°, Mercator's ±85°), so a
 * zoomed-out view that wraps the antimeridian draws the grid once rather
 * than repeating it on the copies of the world either side.
 */
export function buildMaidenheadGrid(
  bounds: GridBounds,
  requestedPrecision: MaidenheadPrecision,
): MaidenheadGrid {
  const west = Math.max(bounds.west, -180)
  const east = Math.min(bounds.east, 180)
  const south = Math.max(bounds.south, -MAX_MAP_LATITUDE)
  const north = Math.min(bounds.north, MAX_MAP_LATITUDE)

  let precision = requestedPrecision
  let level = LEVELS[precision - 1]!
  // Cell indices are counted from the grid origin (180° W, 90° S), so a
  // line's position is index × step: no running sum to accumulate error.
  const indexRange = (activeLevel: MaidenheadLevel) => ({
    firstLon: Math.floor((west + 180) / activeLevel.lonStep),
    lastLon: Math.ceil((east + 180) / activeLevel.lonStep),
    firstLat: Math.floor((south + 90) / activeLevel.latStep),
    lastLat: Math.ceil((north + 90) / activeLevel.latStep),
  })
  let range = indexRange(level)
  while (
    precision > 1 &&
    (range.lastLon - range.firstLon) * (range.lastLat - range.firstLat) > MAX_CELLS_IN_VIEW
  ) {
    precision = (precision - 1) as MaidenheadPrecision
    level = LEVELS[precision - 1]!
    range = indexRange(level)
  }

  const emptyGrid: MaidenheadGrid = {
    level: precision,
    lines: { type: 'FeatureCollection', features: [] },
    labels: { type: 'FeatureCollection', features: [] },
  }
  if (west >= east || south >= north) return emptyGrid

  const parentLevel = precision > 1 ? LEVELS[precision - 2]! : null
  const lineFeatures: GeoJSON.Feature<GeoJSON.LineString, GridLineProperties>[] = []
  // Lines run only across the cells in view, clamped to the map's latitude
  // limit so a meridian never heads off to an unprojectable pole.
  const lineSouth = Math.max(range.firstLat * level.latStep - 90, -MAX_MAP_LATITUDE)
  const lineNorth = Math.min(range.lastLat * level.latStep - 90, MAX_MAP_LATITUDE)
  const lineWest = range.firstLon * level.lonStep - 180
  const lineEast = range.lastLon * level.lonStep - 180

  for (let lonIndex = range.firstLon; lonIndex <= range.lastLon; lonIndex++) {
    const longitude = lonIndex * level.lonStep - 180
    lineFeatures.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [longitude, lineSouth],
          [longitude, lineNorth],
        ],
      },
      properties: {
        major: parentLevel === null || isMultipleOf(longitude + 180, parentLevel.lonStep),
      },
    })
  }
  for (let latIndex = range.firstLat; latIndex <= range.lastLat; latIndex++) {
    const latitude = latIndex * level.latStep - 90
    if (Math.abs(latitude) > MAX_MAP_LATITUDE) continue
    lineFeatures.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [lineWest, latitude],
          [lineEast, latitude],
        ],
      },
      properties: {
        major: parentLevel === null || isMultipleOf(latitude + 90, parentLevel.latStep),
      },
    })
  }

  const labelFeatures: GeoJSON.Feature<GeoJSON.Point, GridCellProperties>[] = []
  for (let lonIndex = range.firstLon; lonIndex < range.lastLon; lonIndex++) {
    for (let latIndex = range.firstLat; latIndex < range.lastLat; latIndex++) {
      const centreLongitude = (lonIndex + 0.5) * level.lonStep - 180
      const centreLatitude = (latIndex + 0.5) * level.latStep - 90
      if (Math.abs(centreLatitude) > MAX_MAP_LATITUDE) continue
      labelFeatures.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [centreLongitude, centreLatitude] },
        properties: { reference: locatorForPosition(centreLongitude, centreLatitude, precision) },
      })
    }
  }

  return {
    level: precision,
    lines: { type: 'FeatureCollection', features: lineFeatures },
    labels: { type: 'FeatureCollection', features: labelFeatures },
  }
}

/**
 * The outline of the cell holding a position, as a closed polygon — used to
 * mark "your square" on the map.
 */
export function cellPolygonForPosition(
  longitude: number,
  latitude: number,
  precision: MaidenheadPrecision,
): GridCell {
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  const level = LEVELS[precision - 1]!
  const westEdge = Math.floor((wrappedLongitude + 180) / level.lonStep) * level.lonStep - 180
  const southEdge = Math.floor((clampedLatitude + 90) / level.latStep) * level.latStep - 90
  const eastEdge = westEdge + level.lonStep
  const northEdge = Math.min(southEdge + level.latStep, MAX_MAP_LATITUDE)
  const boundedSouth = Math.max(southEdge, -MAX_MAP_LATITUDE)
  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [westEdge, boundedSouth],
          [eastEdge, boundedSouth],
          [eastEdge, northEdge],
          [westEdge, northEdge],
          [westEdge, boundedSouth],
        ],
      ],
    },
    properties: { reference: locatorForPosition(longitude, latitude, precision) },
  }
}

/** The Maidenhead Locator System as a grid the map can draw. Covers the whole world. */
export const maidenheadGridSystem: GridSystem = {
  id: 'maidenhead',
  label: 'MAIDENHEAD LOCATOR',
  glyph: 'MH',
  accessibleLabel: 'Maidenhead Locator (MH)',
  buildGrid: (bounds, zoom) => buildMaidenheadGrid(bounds, precisionForZoom(zoom)),
  referenceForPosition: (longitude, latitude) => locatorForPosition(longitude, latitude),
  cellPolygonForPosition: (longitude, latitude, level) =>
    cellPolygonForPosition(longitude, latitude, level as MaidenheadPrecision),
}
