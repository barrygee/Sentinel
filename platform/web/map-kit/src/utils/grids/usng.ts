/**
 * The United States National Grid (USNG). On WGS84 it is MGRS, square for
 * square and digit for digit, written with spaces: `18S UJ 2348 0647`. The
 * MGRS grid here is written that way too, so the two differ only in that this
 * one is drawn over the US alone.
 */

import type { GridBounds, GridSystem } from '@sentinel/map-kit/utils/grids/gridSystem'
import { boundsContain, normalisePosition } from '@sentinel/map-kit/utils/grids/gridView'
import { mgrsReferenceForPosition } from '@sentinel/map-kit/utils/grids/mgrs'
import { createMgrsCoverage } from '@sentinel/map-kit/utils/grids/mgrsGridSystem'

/**
 * Where Alaska's mainland meets the panhandle's window. The border, 141° W, is
 * itself a grid line, so the split sits just east of it, where the line is drawn once.
 */
const ALASKA_SPLIT = -140.999

/**
 * The US states and territories, as plain windows: neighbouring parts of
 * Canada and Mexico fall inside them. They must not overlap.
 */
export const US_COVERAGE: readonly GridBounds[] = [
  // The 48 adjoining states and Washington, D.C.
  { west: -124.9, south: 24.4, east: -66.88, north: 49.4 },
  // Alaska: the mainland and most of the Aleutians, the panhandle, and the
  // Aleutians beyond 180°.
  { west: -180, south: 51.2, east: ALASKA_SPLIT, north: 71.5 },
  { west: ALASKA_SPLIT, south: 54.6, east: -129.9, north: 60.5 },
  { west: 172.4, south: 51.2, east: 180, north: 53.1 },
  // Hawaii, out to Kure Atoll.
  { west: -178.5, south: 18.8, east: -154.7, north: 28.6 },
  // Puerto Rico and the US Virgin Islands.
  { west: -68, south: 17.6, east: -64.4, north: 18.6 },
  // Guam and the Northern Mariana Islands.
  { west: 144.6, south: 13.2, east: 146.1, north: 20.6 },
  // American Samoa.
  { west: -171.2, south: -14.6, east: -168.1, north: -11 },
]

const usCoverage = createMgrsCoverage(US_COVERAGE)

/** The USNG reference for a position, to 10 m, or null outside the US. */
export function usngReferenceForPosition(longitude: number, latitude: number): string | null {
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  const isCovered = US_COVERAGE.some((area) =>
    boundsContain(area, wrappedLongitude, clampedLatitude),
  )
  return isCovered ? mgrsReferenceForPosition(wrappedLongitude, clampedLatitude) : null
}

/** The United States National Grid as a grid the map can draw. */
export const usngGridSystem: GridSystem = {
  id: 'usng',
  label: 'USNG',
  glyph: 'USNG',
  accessibleLabel: 'United States National Grid (USNG)',
  coverageNote: 'US only',
  buildGrid: (bounds, zoom) => usCoverage.buildGrid(bounds, zoom),
  referenceForPosition: usngReferenceForPosition,
  cellPolygonForPosition: (longitude, latitude, level) =>
    usCoverage.cellForPosition(longitude, latitude, level),
}
