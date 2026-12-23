/**
 * Military Grid Reference System (MGRS) references, e.g. `30U XC 1234 5678`.
 *
 * A reference is read in parts, each inside the one before it:
 *
 *   1. grid zone     — UTM zone number and latitude band letter, `30U`
 *   2. 100 km square — column and row letters, `XC`
 *   3. digits        — easting then northing inside the square, 1 digit each
 *                      for 10 km, up to 5 each for 1 m
 *
 * Beyond the UTM zones the poles have their own zones: A and B in the south,
 * Y and Z in the north. Only their letter is given here, not the polar grid.
 */

import type { GridBounds } from '@sentinel/map-kit/utils/grids/gridSystem'
import { boundsContain, normalisePosition } from '@sentinel/map-kit/utils/grids/gridView'
import {
  GRID_ZONES,
  projectToUtm,
  UTM_NORTH_LIMIT,
  UTM_SOUTH_LIMIT,
  type GridZone,
} from '@sentinel/map-kit/utils/grids/utm'

/** Side of a lettered square, metres. */
export const SQUARE_SIZE = 100000

/** Digits each for easting and northing: none is the 100 km square, 5 is 1 m. */
export type MgrsDigits = 0 | 1 | 2 | 3 | 4 | 5

/** Column letters, 8 to a zone; the three sets repeat every three zones. I and O are left out. */
const COLUMN_LETTER_SETS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'] as const
/** Row letters, repeating every 2,000 km northwards. */
const ROW_LETTERS = 'ABCDEFGHJKLMNPQRSTUV'
/**
 * Even zones start their rows 5 letters on, so squares either side of a zone
 * edge differ. This is the "AA" lettering, which WGS84 uses; the "AL" lettering
 * is only for older datums.
 */
const EVEN_ZONE_ROW_OFFSET = 5

/** A polar zone: half of the cap beyond the UTM zones. */
export interface PolarZone {
  readonly letter: string
  readonly bounds: GridBounds
}

/** The four polar zones, split at 0° and 180°. */
export const POLAR_ZONES: readonly PolarZone[] = [
  { letter: 'A', bounds: { west: -180, south: -90, east: 0, north: UTM_SOUTH_LIMIT } },
  { letter: 'B', bounds: { west: 0, south: -90, east: 180, north: UTM_SOUTH_LIMIT } },
  { letter: 'Y', bounds: { west: -180, south: UTM_NORTH_LIMIT, east: 0, north: 90 } },
  { letter: 'Z', bounds: { west: 0, south: UTM_NORTH_LIMIT, east: 180, north: 90 } },
]

/** The UTM grid zone holding a position, or null at the poles. Takes a normalised position. */
export function gridZoneForPosition(longitude: number, latitude: number): GridZone | null {
  return GRID_ZONES.find((gridZone) => boundsContain(gridZone.bounds, longitude, latitude)) ?? null
}

/** The remainder of a division, never negative. */
function positiveRemainder(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/** The two letters of the 100 km square holding a point on a zone's grid. */
export function squareLetters(zone: number, easting: number, northing: number): string {
  const columnLetters = COLUMN_LETTER_SETS[(zone - 1) % COLUMN_LETTER_SETS.length]!
  const columnIndex = Math.floor(easting / SQUARE_SIZE) - 1
  const rowOffset = zone % 2 === 0 ? EVEN_ZONE_ROW_OFFSET : 0
  const rowIndex = positiveRemainder(
    Math.floor(northing / SQUARE_SIZE) + rowOffset,
    ROW_LETTERS.length,
  )
  return columnLetters.charAt(columnIndex) + ROW_LETTERS.charAt(rowIndex)
}

/**
 * An easting's or northing's digits inside its 100 km square. Cut short rather
 * than rounded, so the reference names the cell the point is in.
 */
export function digitsWithinSquare(metres: number, digits: MgrsDigits): string {
  if (digits === 0) return ''
  const cellSize = SQUARE_SIZE / 10 ** digits
  const cellIndex = Math.floor(positiveRemainder(metres, SQUARE_SIZE) / cellSize)
  return String(cellIndex).padStart(digits, '0')
}

/** Write the reference of a point on a zone's grid, its parts separated by spaces. */
export function formatMgrsReference(
  gridZone: GridZone,
  easting: number,
  northing: number,
  digits: MgrsDigits,
): string {
  return [
    `${gridZone.zone}${gridZone.band}`,
    squareLetters(gridZone.zone, easting, northing),
    digitsWithinSquare(easting, digits),
    digitsWithinSquare(northing, digits),
  ]
    .filter((part) => part !== '')
    .join(' ')
}

/**
 * The MGRS reference for a position, to 10 m by default. At the poles it is
 * just the zone letter.
 *
 * @throws RangeError when either coordinate is not a finite number.
 */
export function mgrsReferenceForPosition(
  longitude: number,
  latitude: number,
  digits: MgrsDigits = 4,
): string {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    throw new RangeError('An MGRS reference needs a finite longitude and latitude')
  }
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  const gridZone = gridZoneForPosition(wrappedLongitude, clampedLatitude)
  if (gridZone === null) return polarZoneForPosition(wrappedLongitude, clampedLatitude).letter
  const { easting, northing } = projectToUtm(wrappedLongitude, clampedLatitude, gridZone.zone)
  return formatMgrsReference(gridZone, easting, northing, digits)
}

/** The polar zone holding a position beyond the UTM zones. Takes a normalised position. */
export function polarZoneForPosition(longitude: number, latitude: number): PolarZone {
  const isNorth = latitude >= UTM_NORTH_LIMIT
  const isEast = longitude >= 0
  return POLAR_ZONES[(isNorth ? 2 : 0) + (isEast ? 1 : 0)]!
}
