/**
 * Universal Transverse Mercator (UTM) on the WGS84 ellipsoid: the projection
 * under MGRS and USNG.
 *
 * The world between 80° S and 84° N is cut into 60 zones of 6° longitude, each
 * with its own flat grid in metres, and 20 latitude bands lettered C–X.
 */

import type { GridBounds } from '@sentinel/map-kit/utils/grids/gridSystem'
import { createTransverseMercator } from '@sentinel/map-kit/utils/grids/transverseMercator'

/** Easting of a zone's central meridian, metres. */
const FALSE_EASTING = 500000

/** Every zone's projection, from its own central meridian. */
const UTM_PROJECTION = createTransverseMercator({
  // The WGS84 ellipsoid.
  equatorialRadius: 6378137,
  flattening: 1 / 298.257223563,
  centralScale: 0.9996,
})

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
  const { east, north } = UTM_PROJECTION.project(longitude - centralMeridian(zone), latitude)
  return { easting: FALSE_EASTING + east, northing: north }
}

/** Turn a position on a zone's grid back into [longitude, latitude]. */
export function unprojectFromUtm(
  easting: number,
  northing: number,
  zone: number,
): [number, number] {
  const [longitudeOffset, latitude] = UTM_PROJECTION.unproject(easting - FALSE_EASTING, northing)
  return [centralMeridian(zone) + longitudeOffset, latitude]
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
