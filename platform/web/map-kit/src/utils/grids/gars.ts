/**
 * Global Area Reference System (GARS) helpers: the area references the US
 * military and its allies use to share out airspace and ground (e.g. `361NS47`).
 *
 * A reference is read from the largest area down:
 *
 *   1. cell     — 30′ × 30′: a longitude band `001`–`720`, then a latitude band
 *                 `AA`–`QZ` (24 letters, without I and O)
 *   2. quadrant — 15′ × 15′: `1`–`4`, left to right from the north-west
 *   3. keypad   — 5′ × 5′: `1`–`9`, laid out like a phone's keys, `1` in the
 *                 north-west
 *
 * Longitude bands count east from 180° W and latitude bands north from 90° S,
 * so `001AA` is the south-west corner of the world and `720QZ` the north-east.
 */

import type {
  CoordinateGrid,
  GridBounds,
  GridCell,
  GridCellProperties,
  GridLineProperties,
  GridSystem,
} from '@sentinel/map-kit/utils/grids/gridSystem'
import {
  clampBoundsToMap,
  MAX_CELLS_IN_VIEW,
  MAX_MAP_LATITUDE,
  normalisePosition,
} from '@sentinel/map-kit/utils/grids/gridView'

/** How much of a reference is written: the 30′ cell, its quadrant, its keypad. */
export type GarsPrecision = 1 | 2 | 3

/**
 * The levels drawn, coarsest first. Level 1 is not a GARS area: it is every
 * tenth band line, for views too wide to hold the 30′ cells. Each crossing is
 * labelled with the 30′ cell to its north-east, so with the bands that start there.
 */
export type GarsLevel = 1 | 2 | 3 | 4

/** The letters of a latitude band: the alphabet without I and O. */
const BAND_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
/** 30′ bands from 180° W round to 180° E. */
const LONGITUDE_BAND_COUNT = 720
/** 30′ bands from 90° S to 90° N. */
const LATITUDE_BAND_COUNT = 360

/**
 * Each level's cells per degree, on both axes. Whole numbers, so a line's
 * position is index ÷ cells per degree, with no thirds of a degree adding up.
 */
const CELLS_PER_DEGREE: Readonly<Record<GarsLevel, number>> = {
  // Ten 30′ bands: 5°.
  1: 0.2,
  2: 2,
  3: 4,
  4: 12,
}

/** Lowest map zoom each level is drawn from (see `levelForZoom`). */
const LEVEL_MIN_ZOOM: Readonly<Record<GarsLevel, number>> = {
  1: 0,
  // A 30′ cell is ~45 px across at zoom 6: room for "361NS".
  2: 6,
  // A 15′ quadrant is ~90 px at zoom 8, room for "361NS4".
  3: 8,
  // A 5′ keypad is ~120 px at zoom 10, room for "361NS47".
  4: 10,
}

/** The index of the cell holding an offset from the grid's edge, kept inside the grid. */
function cellIndex(offsetDegrees: number, cellsPerDegree: number, cellCount: number): number {
  // The far edge (90° N) lands one past the last cell, so it is kept in that cell.
  return Math.min(Math.floor(offsetDegrees * cellsPerDegree), cellCount - 1)
}

/**
 * The GARS reference for a position, to the given precision (default: the full
 * 5′ keypad, e.g. `361NS47`).
 *
 * @throws RangeError when either coordinate is not a finite number.
 */
export function garsReferenceForPosition(
  longitude: number,
  latitude: number,
  precision: GarsPrecision = 3,
): string {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    throw new RangeError('A GARS reference needs a finite longitude and latitude')
  }
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  // Everything follows from which 5′ keypad the position is in: six to a 30′
  // cell and three to a quadrant, along each axis.
  const keypadsPerDegree = CELLS_PER_DEGREE[4]
  const keypadColumn = cellIndex(wrappedLongitude + 180, keypadsPerDegree, LONGITUDE_BAND_COUNT * 6)
  const keypadRow = cellIndex(clampedLatitude + 90, keypadsPerDegree, LATITUDE_BAND_COUNT * 6)

  const longitudeBand = Math.floor(keypadColumn / 6)
  const latitudeBand = Math.floor(keypadRow / 6)
  const cell =
    String(longitudeBand + 1).padStart(3, '0') +
    BAND_LETTERS.charAt(Math.floor(latitudeBand / BAND_LETTERS.length)) +
    BAND_LETTERS.charAt(latitudeBand % BAND_LETTERS.length)
  if (precision === 1) return cell

  // Quadrants and keypads are numbered from the north, rows counted from the south.
  const quadrantColumn = Math.floor((keypadColumn % 6) / 3)
  const quadrantRowFromNorth = 1 - Math.floor((keypadRow % 6) / 3)
  const quadrant = quadrantRowFromNorth * 2 + quadrantColumn + 1
  if (precision === 2) return `${cell}${quadrant}`

  const keypadRowFromNorth = 2 - (keypadRow % 3)
  const keypad = keypadRowFromNorth * 3 + (keypadColumn % 3) + 1
  return `${cell}${quadrant}${keypad}`
}

/** The finest level worth drawing at a map zoom. */
export function levelForZoom(zoom: number): GarsLevel {
  if (zoom >= LEVEL_MIN_ZOOM[4]) return 4
  if (zoom >= LEVEL_MIN_ZOOM[3]) return 3
  if (zoom >= LEVEL_MIN_ZOOM[2]) return 2
  return 1
}

/** One view of the GARS grid. */
export interface GarsGrid extends CoordinateGrid {
  readonly level: GarsLevel
}

/** The precision a level's references are written to. */
function precisionForLevel(level: GarsLevel): GarsPrecision {
  return level === 1 ? 1 : ((level - 1) as GarsPrecision)
}

/**
 * Build the grid for a window at a level, stepping down to a coarser level if
 * the finer one would hold more than MAX_CELLS_IN_VIEW cells.
 *
 * Bounds are clamped to the world (see `clampBoundsToMap`).
 */
export function buildGarsGrid(bounds: GridBounds, requestedLevel: GarsLevel): GarsGrid {
  const { west, south, east, north } = clampBoundsToMap(bounds)

  // Cell indices are counted from the grid's origin (180° W, 90° S).
  const indexRange = (cellsPerDegree: number) => ({
    firstColumn: Math.floor((west + 180) * cellsPerDegree),
    lastColumn: Math.ceil((east + 180) * cellsPerDegree),
    firstRow: Math.floor((south + 90) * cellsPerDegree),
    lastRow: Math.ceil((north + 90) * cellsPerDegree),
  })
  let level = requestedLevel
  let range = indexRange(CELLS_PER_DEGREE[level])
  while (
    level > 1 &&
    (range.lastColumn - range.firstColumn) * (range.lastRow - range.firstRow) > MAX_CELLS_IN_VIEW
  ) {
    level = (level - 1) as GarsLevel
    range = indexRange(CELLS_PER_DEGREE[level])
  }

  const lineFeatures: GeoJSON.Feature<GeoJSON.LineString, GridLineProperties>[] = []
  const labelFeatures: GeoJSON.Feature<GeoJSON.Point, GridCellProperties>[] = []
  const grid: GarsGrid = {
    level,
    lines: { type: 'FeatureCollection', features: lineFeatures },
    labels: { type: 'FeatureCollection', features: labelFeatures },
  }
  if (west >= east || south >= north) return grid

  const cellsPerDegree = CELLS_PER_DEGREE[level]
  const longitudeOfColumn = (column: number) => column / cellsPerDegree - 180
  const latitudeOfRow = (row: number) => row / cellsPerDegree - 90
  // How many cells wide the level above's cells are; the coarsest has none above it.
  const cellsPerParent =
    level === 1 ? 1 : Math.round(cellsPerDegree / CELLS_PER_DEGREE[(level - 1) as GarsLevel])

  // Lines run only across the cells in view, and stop at the map's latitude limit.
  const lineSouth = Math.max(latitudeOfRow(range.firstRow), -MAX_MAP_LATITUDE)
  const lineNorth = Math.min(latitudeOfRow(range.lastRow), MAX_MAP_LATITUDE)
  const lineWest = longitudeOfColumn(range.firstColumn)
  const lineEast = longitudeOfColumn(range.lastColumn)

  for (let column = range.firstColumn; column <= range.lastColumn; column++) {
    const longitude = longitudeOfColumn(column)
    lineFeatures.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [longitude, lineSouth],
          [longitude, lineNorth],
        ],
      },
      properties: { major: column % cellsPerParent === 0 },
    })
  }
  for (let row = range.firstRow; row <= range.lastRow; row++) {
    const latitude = latitudeOfRow(row)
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
      properties: { major: row % cellsPerParent === 0 },
    })
  }

  for (let column = range.firstColumn; column < range.lastColumn; column++) {
    for (let row = range.firstRow; row < range.lastRow; row++) {
      // A crossing at the coarsest level, a cell's centre at the others.
      const offsetInCell = level === 1 ? 0 : 0.5
      const longitude = longitudeOfColumn(column + offsetInCell)
      const latitude = latitudeOfRow(row + offsetInCell)
      if (Math.abs(latitude) > MAX_MAP_LATITUDE) continue
      labelFeatures.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [longitude, latitude] },
        properties: {
          reference: garsReferenceForPosition(longitude, latitude, precisionForLevel(level)),
        },
      })
    }
  }
  return grid
}

/**
 * The outline of the square drawn round a position at a level, as a closed
 * polygon — used to mark "your square" on the map. At the coarsest level that
 * is the block of ten bands each way, which goes by its south-west 30′ cell.
 */
export function garsCellForPosition(
  longitude: number,
  latitude: number,
  level: GarsLevel,
): GridCell {
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  const cellsPerDegree = CELLS_PER_DEGREE[level]
  const column = Math.floor((wrappedLongitude + 180) * cellsPerDegree)
  const row = cellIndex(clampedLatitude + 90, cellsPerDegree, 180 * cellsPerDegree)
  const west = column / cellsPerDegree - 180
  const east = (column + 1) / cellsPerDegree - 180
  const south = row / cellsPerDegree - 90
  const north = (row + 1) / cellsPerDegree - 90
  const [referenceLongitude, referenceLatitude] =
    level === 1 ? [west, south] : [wrappedLongitude, clampedLatitude]
  const mapSouth = Math.max(south, -MAX_MAP_LATITUDE)
  const mapNorth = Math.min(north, MAX_MAP_LATITUDE)
  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [west, mapSouth],
          [east, mapSouth],
          [east, mapNorth],
          [west, mapNorth],
          [west, mapSouth],
        ],
      ],
    },
    properties: {
      reference: garsReferenceForPosition(
        referenceLongitude,
        referenceLatitude,
        precisionForLevel(level),
      ),
    },
  }
}

/** The Global Area Reference System as a grid the map can draw. Covers the whole world. */
export const garsGridSystem: GridSystem = {
  id: 'gars',
  label: 'GARS',
  glyph: 'GARS',
  accessibleLabel: 'Global Area Reference System (GARS)',
  buildGrid: (bounds, zoom) => buildGarsGrid(bounds, levelForZoom(zoom)),
  referenceForPosition: (longitude, latitude) => garsReferenceForPosition(longitude, latitude),
  cellPolygonForPosition: (longitude, latitude, level) =>
    garsCellForPosition(longitude, latitude, level as GarsLevel),
}
