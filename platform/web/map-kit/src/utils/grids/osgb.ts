/**
 * British National Grid references, e.g. `TQ 3003 8038`: Ordnance Survey's
 * (OS's) grid, on its OSGB36 datum.
 *
 * A GPS position is on the WGS84 datum, whose latitudes and longitudes are up
 * to about 100 m away from OSGB36's. It is moved across with OS's 7-parameter
 * Helmert transform, then projected. That is good to about 3–5 m, plenty for a
 * map; OS's exact transform needs a 15 MB table. The formulas and constants are in
 * OS's "A guide to coordinate systems in Great Britain", sections 6 and 7 and annexes A–C.
 */

import type { GridBounds } from '@sentinel/map-kit/utils/grids/gridSystem'
import { boundsContain, normalisePosition } from '@sentinel/map-kit/utils/grids/gridView'
import {
  digitsWithinSquare,
  SQUARE_SIZE,
  type SquareDigits,
} from '@sentinel/map-kit/utils/grids/squareDigits'
import { createTransverseMercator } from '@sentinel/map-kit/utils/grids/transverseMercator'

/** The size and shape of an ellipsoid. */
interface Ellipsoid {
  /** Semi-major axis, metres. */
  readonly equatorialRadius: number
  readonly flattening: number
}

/** A point in metres from the centre of the Earth: [x, y, z]. */
type CartesianPoint = readonly [number, number, number]

/** The ellipsoid GPS positions are on. */
const WGS84_ELLIPSOID: Ellipsoid = { equatorialRadius: 6378137, flattening: 1 / 298.257223563 }

const AIRY_EQUATORIAL_RADIUS = 6377563.396
const AIRY_POLAR_RADIUS = 6356256.909
/** The Airy 1830 ellipsoid, which OSGB36 is on. */
const AIRY_1830_ELLIPSOID: Ellipsoid = {
  equatorialRadius: AIRY_EQUATORIAL_RADIUS,
  flattening: 1 - AIRY_POLAR_RADIUS / AIRY_EQUATORIAL_RADIUS,
}

const RADIANS_PER_DEGREE = Math.PI / 180
const RADIANS_PER_ARCSECOND = RADIANS_PER_DEGREE / 3600

/** Helmert transform from WGS84 to OSGB36: shift in metres. */
const DATUM_SHIFT: CartesianPoint = [-446.448, 125.157, -542.06]
/** Its rotations about the x, y and z axes, radians. */
const DATUM_ROTATION: CartesianPoint = [
  -0.1502 * RADIANS_PER_ARCSECOND,
  -0.247 * RADIANS_PER_ARCSECOND,
  -0.8421 * RADIANS_PER_ARCSECOND,
]
/** Its change of scale: 20.4894 parts per million. */
const DATUM_SCALE = 1 + 20.4894e-6

/** Steps that take a latitude from a cartesian point to well under a millimetre. */
const LATITUDE_ITERATIONS = 5

/** Longitude of the grid's central meridian, degrees. */
export const BNG_CENTRAL_MERIDIAN = -2
/** Latitude of the true origin, degrees. */
const TRUE_ORIGIN_LATITUDE = 49
/** Easting and northing of the true origin, metres. */
const TRUE_ORIGIN_EASTING = 400000
const TRUE_ORIGIN_NORTHING = -100000

const NATIONAL_PROJECTION = createTransverseMercator({
  ...AIRY_1830_ELLIPSOID,
  centralScale: 0.9996012717,
})
const TRUE_ORIGIN_NORTH = NATIONAL_PROJECTION.project(0, TRUE_ORIGIN_LATITUDE).north

/** A window round every square of the grid. Outside it nothing needs projecting. */
export const BNG_BOUNDS: GridBounds = { west: -9.5, south: 49.5, east: 3.5, north: 61.8 }

/**
 * The 100 km squares with any of Great Britain or the Isle of Man in them, by
 * row northwards from northing 0: the first and last column of each, counted
 * from easting 0. The rest of the grid is open sea, Ireland or France, and OS
 * maps none of it.
 */
const SQUARE_ROWS: readonly (readonly [firstColumn: number, lastColumn: number])[] = [
  [0, 5], // SV–TV
  [1, 6], // SR–TR
  [1, 6], // SM–TM
  [2, 6], // SH–TG
  [2, 5], // SC–TA
  [1, 5], // NW–OV
  [1, 4], // NR–NU
  [0, 3], // NL–NO
  [0, 4], // NF–NK
  [0, 3], // NA–ND
  [1, 4], // HW–HZ
  [3, 4], // HT–HU
  [4, 4], // HP
]

/** The 25 letters of a five-by-five block of squares, by row southwards; I is left out. */
const BLOCK_LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ'
/** Squares along the side of a lettered block. */
const BLOCK_SIDE = 5
/** The lettering starts at A, two 500 km squares west and one south of the grid's origin. */
const LETTERING_WEST_BLOCKS = 2
const LETTERING_SOUTH_BLOCKS = 1

/** A position on the British National Grid, in metres. */
export interface BngPoint {
  readonly easting: number
  readonly northing: number
}

/** The square of an ellipsoid's eccentricity. */
function eccentricitySquared({ flattening }: Ellipsoid): number {
  return flattening * (2 - flattening)
}

/** A position on an ellipsoid's surface, in metres from the centre of the Earth. */
function toCartesian(longitude: number, latitude: number, ellipsoid: Ellipsoid): CartesianPoint {
  const longitudeRadians = longitude * RADIANS_PER_DEGREE
  const sinLatitude = Math.sin(latitude * RADIANS_PER_DEGREE)
  const cosLatitude = Math.cos(latitude * RADIANS_PER_DEGREE)
  const flatteningTerm = eccentricitySquared(ellipsoid)
  const normalRadius =
    ellipsoid.equatorialRadius / Math.sqrt(1 - flatteningTerm * sinLatitude * sinLatitude)
  return [
    normalRadius * cosLatitude * Math.cos(longitudeRadians),
    normalRadius * cosLatitude * Math.sin(longitudeRadians),
    normalRadius * (1 - flatteningTerm) * sinLatitude,
  ]
}

/** The [longitude, latitude] of a point near an ellipsoid's surface. Its height is dropped. */
function fromCartesian([x, y, z]: CartesianPoint, ellipsoid: Ellipsoid): [number, number] {
  const flatteningTerm = eccentricitySquared(ellipsoid)
  const axisDistance = Math.hypot(x, y)
  let latitudeRadians = Math.atan2(z, axisDistance * (1 - flatteningTerm))
  for (let iteration = 0; iteration < LATITUDE_ITERATIONS; iteration++) {
    const sinLatitude = Math.sin(latitudeRadians)
    const normalRadius =
      ellipsoid.equatorialRadius / Math.sqrt(1 - flatteningTerm * sinLatitude * sinLatitude)
    latitudeRadians = Math.atan2(z + flatteningTerm * normalRadius * sinLatitude, axisDistance)
  }
  return [Math.atan2(y, x) / RADIANS_PER_DEGREE, latitudeRadians / RADIANS_PER_DEGREE]
}

/** Turn a point by a set of small rotations about the three axes. */
function rotate([x, y, z]: CartesianPoint, [aboutX, aboutY, aboutZ]: CartesianPoint) {
  return [
    x - aboutZ * y + aboutY * z,
    aboutZ * x + y - aboutX * z,
    -aboutY * x + aboutX * y + z,
  ] as const
}

/** Move a WGS84 position to OSGB36, as [longitude, latitude]. */
export function wgs84ToOsgb36(longitude: number, latitude: number): [number, number] {
  const point = toCartesian(longitude, latitude, WGS84_ELLIPSOID)
  const [x, y, z] = rotate(point, DATUM_ROTATION)
  // The scale belongs to the point itself, not to the tiny turn it was given.
  const scaleChange = DATUM_SCALE - 1
  return fromCartesian(
    [
      DATUM_SHIFT[0] + x + scaleChange * point[0],
      DATUM_SHIFT[1] + y + scaleChange * point[1],
      DATUM_SHIFT[2] + z + scaleChange * point[2],
    ],
    AIRY_1830_ELLIPSOID,
  )
}

/** Move an OSGB36 position to WGS84, as [longitude, latitude]: the inverse, to about a millimetre. */
export function osgb36ToWgs84(longitude: number, latitude: number): [number, number] {
  const [x, y, z] = toCartesian(longitude, latitude, AIRY_1830_ELLIPSOID)
  const unshifted: CartesianPoint = [
    (x - DATUM_SHIFT[0]) / DATUM_SCALE,
    (y - DATUM_SHIFT[1]) / DATUM_SCALE,
    (z - DATUM_SHIFT[2]) / DATUM_SCALE,
  ]
  const [aboutX, aboutY, aboutZ] = DATUM_ROTATION
  return fromCartesian(rotate(unshifted, [-aboutX, -aboutY, -aboutZ]), WGS84_ELLIPSOID)
}

/** Project an OSGB36 position onto the grid. */
export function projectOsgb36(longitude: number, latitude: number): BngPoint {
  const { east, north } = NATIONAL_PROJECTION.project(longitude - BNG_CENTRAL_MERIDIAN, latitude)
  return {
    easting: TRUE_ORIGIN_EASTING + east,
    northing: TRUE_ORIGIN_NORTHING + north - TRUE_ORIGIN_NORTH,
  }
}

/** Project a WGS84 position (what a map or GPS gives) onto the grid. */
export function projectToBng(longitude: number, latitude: number): BngPoint {
  return projectOsgb36(...wgs84ToOsgb36(longitude, latitude))
}

/** Turn a position on the grid back into a WGS84 [longitude, latitude]. */
export function unprojectFromBng(easting: number, northing: number): [number, number] {
  const [longitudeOffset, latitude] = NATIONAL_PROJECTION.unproject(
    easting - TRUE_ORIGIN_EASTING,
    northing - TRUE_ORIGIN_NORTHING + TRUE_ORIGIN_NORTH,
  )
  return osgb36ToWgs84(BNG_CENTRAL_MERIDIAN + longitudeOffset, latitude)
}

/** Whether the 100 km square holding a point has any of Great Britain in it. */
export function isInBritishSquare(easting: number, northing: number): boolean {
  const row = SQUARE_ROWS[Math.floor(northing / SQUARE_SIZE)]
  if (row === undefined) return false
  const column = Math.floor(easting / SQUARE_SIZE)
  return column >= row[0] && column <= row[1]
}

/** The letter of a place in a five-by-five block, counted from its south-west corner. */
function blockLetter(column: number, row: number): string {
  return BLOCK_LETTERS.charAt((BLOCK_SIDE - 1 - row) * BLOCK_SIDE + column)
}

/** The two letters of the 100 km square holding a point: its 500 km block's, then its own. */
export function bngSquareLetters(easting: number, northing: number): string {
  const column = Math.floor(easting / SQUARE_SIZE)
  const row = Math.floor(northing / SQUARE_SIZE)
  return (
    blockLetter(
      Math.floor(column / BLOCK_SIDE) + LETTERING_WEST_BLOCKS,
      Math.floor(row / BLOCK_SIDE) + LETTERING_SOUTH_BLOCKS,
    ) + blockLetter(column % BLOCK_SIDE, row % BLOCK_SIDE)
  )
}

/** Write the reference of a point on the grid, its parts separated by spaces. */
export function formatBngReference(
  easting: number,
  northing: number,
  digits: SquareDigits,
): string {
  return [
    bngSquareLetters(easting, northing),
    digitsWithinSquare(easting, digits),
    digitsWithinSquare(northing, digits),
  ]
    .filter((part) => part !== '')
    .join(' ')
}

/** Where a WGS84 position is on the grid, or null outside Great Britain's squares. */
export function bngPointForPosition(longitude: number, latitude: number): BngPoint | null {
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  if (!boundsContain(BNG_BOUNDS, wrappedLongitude, clampedLatitude)) return null
  const point = projectToBng(wrappedLongitude, clampedLatitude)
  return isInBritishSquare(point.easting, point.northing) ? point : null
}

/** The grid reference for a WGS84 position, to 10 m, or null outside Great Britain's squares. */
export function bngReferenceForPosition(longitude: number, latitude: number): string | null {
  const point = bngPointForPosition(longitude, latitude)
  return point && formatBngReference(point.easting, point.northing, 4)
}
