/**
 * Universal Transverse Mercator (UTM) on the WGS84 ellipsoid: the projection
 * under MGRS and USNG.
 *
 * The world between 80° S and 84° N is cut into 60 zones of 6° longitude, each
 * with its own flat grid in metres, and 20 latitude bands lettered C–X. The
 * projection is the Krüger series to 6th order in the third flattening, as in
 * C. F. F. Karney, "Transverse Mercator with an accuracy of a few nanometers"
 * (2011), equations 7–11, 35 and 36.
 */

import type { GridBounds } from '@sentinel/map-kit/utils/grids/gridSystem'

/** WGS84 semi-major axis, metres. */
const EQUATORIAL_RADIUS = 6378137
/** WGS84 flattening. */
const FLATTENING = 1 / 298.257223563
/** Scale on a zone's central meridian. */
const CENTRAL_SCALE = 0.9996
/** Easting of a zone's central meridian, metres. */
const FALSE_EASTING = 500000

const ECCENTRICITY = Math.sqrt(FLATTENING * (2 - FLATTENING))
/** The third flattening, which the series are written in. */
const THIRD_FLATTENING = FLATTENING / (2 - FLATTENING)

/** A polynomial in the third flattening; `coefficients[0]` belongs to `firstPower`. */
function flatteningSeries(firstPower: number, coefficients: readonly number[]): number {
  return coefficients.reduce(
    (sum, coefficient, index) => sum + coefficient * THIRD_FLATTENING ** (firstPower + index),
    0,
  )
}

/** Metres on the grid per radian of the conformal sphere. */
const GRID_RADIUS =
  ((CENTRAL_SCALE * EQUATORIAL_RADIUS) / (1 + THIRD_FLATTENING)) *
  (1 + flatteningSeries(2, [1 / 4, 0, 1 / 64, 0, 1 / 256]))

/** Series from the conformal sphere to the grid (Karney's alpha 1–6). */
const TO_GRID_SERIES = [
  flatteningSeries(1, [1 / 2, -2 / 3, 5 / 16, 41 / 180, -127 / 288, 7891 / 37800]),
  flatteningSeries(2, [13 / 48, -3 / 5, 557 / 1440, 281 / 630, -1983433 / 1935360]),
  flatteningSeries(3, [61 / 240, -103 / 140, 15061 / 26880, 167603 / 181440]),
  flatteningSeries(4, [49561 / 161280, -179 / 168, 6601661 / 7257600]),
  flatteningSeries(5, [34729 / 80640, -3418889 / 1995840]),
  flatteningSeries(6, [212378941 / 319334400]),
]

/** Series from the grid back to the conformal sphere (Karney's beta 1–6). */
const FROM_GRID_SERIES = [
  flatteningSeries(1, [1 / 2, -2 / 3, 37 / 96, -1 / 360, -81 / 512, 96199 / 604800]),
  flatteningSeries(2, [1 / 48, 1 / 15, -437 / 1440, 46 / 105, -1118711 / 3870720]),
  flatteningSeries(3, [17 / 480, -37 / 840, -209 / 4480, 5569 / 90720]),
  flatteningSeries(4, [4397 / 161280, -11 / 504, -830251 / 7257600]),
  flatteningSeries(5, [4583 / 161280, -108847 / 3991680]),
  flatteningSeries(6, [20648693 / 638668800]),
]

/** Newton steps that take the inverse's latitude to full double precision. */
const LATITUDE_ITERATIONS = 4

const RADIANS_PER_DEGREE = Math.PI / 180

/** Southern edge of the zones; UPS covers the pole beyond it. */
export const UTM_SOUTH_LIMIT = -80
/** Northern edge of the zones; UPS covers the pole beyond it. */
export const UTM_NORTH_LIMIT = 84

/** How many zones there are, numbered 1–60 eastwards from 180°. */
const ZONE_COUNT = 60
/** Width of an ordinary zone, degrees. */
const ZONE_WIDTH = 6
/** Height of a latitude band, degrees; the last, X, is 12°. */
const BAND_HEIGHT = 8
/** Latitude band letters from 80° S; I and O are left out. */
const BAND_LETTERS = 'CDEFGHJKLMNPQRSTUVWX'

/** A position on a zone's grid, in metres. */
export interface UtmPoint {
  readonly easting: number
  /**
   * Distance north of the equator, negative south of it. Written UTM adds a
   * false 10,000,000 m in the south; that is a whole number of MGRS letter
   * cycles, so leaving it out changes no reference and keeps the grid
   * continuous over the equator.
   */
  readonly northing: number
}

/** One zone in one latitude band, e.g. 30U: a rectangle of longitude and latitude. */
export interface GridZone {
  readonly zone: number
  readonly band: string
  readonly bounds: GridBounds
}

/** Longitude of a zone's central meridian, degrees. */
export function centralMeridian(zone: number): number {
  return zone * ZONE_WIDTH - 183
}

/** Project a position onto a zone's grid. It may lie a few degrees outside the zone. */
export function projectToUtm(longitude: number, latitude: number, zone: number): UtmPoint {
  const longitudeOffset = (longitude - centralMeridian(zone)) * RADIANS_PER_DEGREE
  const sinLatitude = Math.sin(latitude * RADIANS_PER_DEGREE)
  // Tangent of the conformal latitude.
  const conformalTangent = Math.sinh(
    Math.atanh(sinLatitude) - ECCENTRICITY * Math.atanh(ECCENTRICITY * sinLatitude),
  )
  const sphereNorth = Math.atan2(conformalTangent, Math.cos(longitudeOffset))
  const sphereEast = Math.asinh(
    Math.sin(longitudeOffset) / Math.hypot(conformalTangent, Math.cos(longitudeOffset)),
  )
  let gridNorth = sphereNorth
  let gridEast = sphereEast
  TO_GRID_SERIES.forEach((coefficient, index) => {
    const multiple = 2 * (index + 1)
    gridNorth += coefficient * Math.sin(multiple * sphereNorth) * Math.cosh(multiple * sphereEast)
    gridEast += coefficient * Math.cos(multiple * sphereNorth) * Math.sinh(multiple * sphereEast)
  })
  return { easting: FALSE_EASTING + GRID_RADIUS * gridEast, northing: GRID_RADIUS * gridNorth }
}

/** Turn a position on a zone's grid back into [longitude, latitude]. */
export function unprojectFromUtm(
  easting: number,
  northing: number,
  zone: number,
): [number, number] {
  const gridNorth = northing / GRID_RADIUS
  const gridEast = (easting - FALSE_EASTING) / GRID_RADIUS
  let sphereNorth = gridNorth
  let sphereEast = gridEast
  FROM_GRID_SERIES.forEach((coefficient, index) => {
    const multiple = 2 * (index + 1)
    sphereNorth -= coefficient * Math.sin(multiple * gridNorth) * Math.cosh(multiple * gridEast)
    sphereEast -= coefficient * Math.cos(multiple * gridNorth) * Math.sinh(multiple * gridEast)
  })
  const conformalTangent =
    Math.sin(sphereNorth) / Math.hypot(Math.sinh(sphereEast), Math.cos(sphereNorth))
  const longitudeOffset = Math.atan2(Math.sinh(sphereEast), Math.cos(sphereNorth))

  // Conformal latitude back to geographic latitude, by Newton's method on its tangent.
  const eccentricitySquared = ECCENTRICITY ** 2
  let latitudeTangent = conformalTangent
  for (let iteration = 0; iteration < LATITUDE_ITERATIONS; iteration++) {
    const latitudeSecant = Math.hypot(1, latitudeTangent)
    const correction = Math.sinh(
      ECCENTRICITY * Math.atanh((ECCENTRICITY * latitudeTangent) / latitudeSecant),
    )
    const estimate = latitudeTangent * Math.hypot(1, correction) - correction * latitudeSecant
    latitudeTangent +=
      ((conformalTangent - estimate) / Math.hypot(1, estimate)) *
      ((1 + (1 - eccentricitySquared) * latitudeTangent ** 2) /
        ((1 - eccentricitySquared) * latitudeSecant))
  }
  return [
    centralMeridian(zone) + longitudeOffset / RADIANS_PER_DEGREE,
    Math.atan(latitudeTangent) / RADIANS_PER_DEGREE,
  ]
}

/**
 * Zones that aren't 6° wide, as [west, east], or null where the zone doesn't
 * exist: 32V is widened to take in south-west Norway, and band X has only the odd
 * zones around Svalbard.
 */
const ZONE_EXCEPTIONS: Readonly<Record<string, readonly [number, number] | null>> = {
  '31V': [0, 3],
  '32V': [3, 12],
  '31X': [0, 9],
  '32X': null,
  '33X': [9, 21],
  '34X': null,
  '35X': [21, 33],
  '36X': null,
  '37X': [33, 42],
}

/** Every zone and band, 80° S to 84° N. Together they cover it with no gap or overlap. */
export const GRID_ZONES: readonly GridZone[] = [...BAND_LETTERS].flatMap((band, bandIndex) => {
  const south = UTM_SOUTH_LIMIT + bandIndex * BAND_HEIGHT
  const north = band === 'X' ? UTM_NORTH_LIMIT : south + BAND_HEIGHT
  return Array.from({ length: ZONE_COUNT }, (_unused, zoneIndex) => zoneIndex + 1).flatMap(
    (zone): GridZone[] => {
      const ordinaryWest = (zone - 1) * ZONE_WIDTH - 180
      const exception = ZONE_EXCEPTIONS[`${zone}${band}`]
      if (exception === null) return []
      const [west, east] = exception ?? [ordinaryWest, ordinaryWest + ZONE_WIDTH]
      return [{ zone, band, bounds: { west, south, east, north } }]
    },
  )
})
