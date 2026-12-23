/**
 * MGRS as a grid the map can draw: which level a zoom gets, and that level's
 * lines and labels. The references themselves are in `mgrs.ts`.
 *
 * Every zone has its own flat grid, so a view is drawn zone by zone, each cut
 * off at the zone's edges, where its squares are often only part squares.
 */

import type {
  CoordinateGrid,
  GridBounds,
  GridCell,
  GridSystem,
} from '@sentinel/map-kit/utils/grids/gridSystem'
import {
  boundsContain,
  clampBoundsToMap,
  intersectBounds,
  MAX_MAP_LATITUDE,
  normalisePosition,
} from '@sentinel/map-kit/utils/grids/gridView'
import {
  formatMgrsReference,
  mgrsReferenceForPosition,
  POLAR_ZONES,
  polarZoneForPosition,
} from '@sentinel/map-kit/utils/grids/mgrs'
import {
  cellFromRing,
  drawSheets,
  labelFeature,
  lineFeatures,
  sheetCellForPosition,
  type GridSheet,
  type LabelFeature,
  type LineFeature,
  type SquareLevel,
} from '@sentinel/map-kit/utils/grids/projectedGrid'
import { SQUARE_SIZE } from '@sentinel/map-kit/utils/grids/squareDigits'
import {
  centralMeridian,
  GRID_ZONES,
  projectToUtm,
  unprojectFromUtm,
} from '@sentinel/map-kit/utils/grids/utm'

/** The level that draws only the grid zones. */
const ZONE_LEVEL = 1

/** The square levels, finest first. */
const SQUARE_LEVELS: readonly SquareLevel[] = [
  { level: 5, minZoom: 14, digits: 3, cellSize: 100 },
  { level: 4, minZoom: 11, digits: 2, cellSize: 1000 },
  { level: 3, minZoom: 8, digits: 1, cellSize: 10000 },
  { level: 2, minZoom: 5, digits: 0, cellSize: SQUARE_SIZE },
]

/** The part of a grid zone inside a covered area. */
interface ZoneSheet extends GridSheet {
  /** The zone's number and band letter, e.g. `30U`. */
  readonly zoneName: string
}

/** The MGRS grid drawn over part of the world, or all of it. */
export interface MgrsCoverage {
  /** The lines and labels for a window at a map zoom. */
  buildGrid(bounds: GridBounds, zoom: number): CoordinateGrid
  /**
   * The outline of the cell holding a position at a level that `buildGrid`
   * drew: a grid zone, or a square cut off at its zone's edges. Null outside
   * the covered areas and at the poles.
   */
  cellForPosition(longitude: number, latitude: number, level: number): GridCell | null
}

/** The zones of a set of areas, each cut to its area. */
function zoneSheets(areas: readonly GridBounds[]): ZoneSheet[] {
  return areas.flatMap((area) =>
    GRID_ZONES.flatMap((gridZone): ZoneSheet[] => {
      const bounds = intersectBounds(gridZone.bounds, area)
      if (bounds === null) return []
      return [
        {
          zoneName: `${gridZone.zone}${gridZone.band}`,
          bounds,
          area,
          centralMeridian: centralMeridian(gridZone.zone),
          project: (longitude, latitude) => projectToUtm(longitude, latitude, gridZone.zone),
          unproject: (easting, northing) => unprojectFromUtm(easting, northing, gridZone.zone),
          formatReference: (easting, northing, digits) =>
            formatMgrsReference(gridZone, easting, northing, digits),
          // The level above is the zones, whose edges are drawn on their own.
          squaresAreCoarsest: false,
        },
      ]
    }),
  )
}

/** The edges of every zone in a window, polar ones included. Neighbours share an edge, drawn once. */
function zoneEdges(window: GridBounds): LineFeature[] {
  const zones = [...GRID_ZONES, ...POLAR_ZONES]
  const westAndSouthEdges = zones.flatMap(({ bounds: { west, south, east, north } }) => [
    ...lineFeatures(
      [
        [west, south],
        [west, north],
      ],
      window,
      true,
    ),
    ...lineFeatures(
      [
        [west, south],
        [east, south],
      ],
      window,
      true,
    ),
  ])
  // Nothing lies east of 180°, so no zone's west edge draws it.
  const eastEndOfWorld: [number, number][] = [
    [180, -MAX_MAP_LATITUDE],
    [180, MAX_MAP_LATITUDE],
  ]
  return [...westAndSouthEdges, ...lineFeatures(eastEndOfWorld, window, true)]
}

/** The name of every UTM zone in a window, in the middle of the part that is covered. */
function zoneLabels(sheets: readonly ZoneSheet[], window: GridBounds): LabelFeature[] {
  return sheets
    .filter(({ bounds }) => intersectBounds(bounds, window) !== null)
    .map(({ zoneName, bounds }) =>
      labelFeature((bounds.west + bounds.east) / 2, (bounds.south + bounds.north) / 2, zoneName),
    )
}

/** The letter of every polar zone in a window, in the middle of the part in view. */
function polarLabels(window: GridBounds): LabelFeature[] {
  return POLAR_ZONES.flatMap(({ letter, bounds }) => {
    const visible = intersectBounds(bounds, window)
    if (visible === null) return []
    return [
      labelFeature((visible.west + visible.east) / 2, (visible.south + visible.north) / 2, letter),
    ]
  })
}

/** The corners of a whole zone, as far as the map reaches. */
function zoneRing(bounds: GridBounds): [number, number][] {
  const { west, south, east, north } = clampBoundsToMap(bounds)
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ]
}

/**
 * Set up the MGRS grid over a set of areas.
 *
 * @param areas where it is drawn; they must not overlap, or what they share is drawn twice
 */
export function createMgrsCoverage(areas: readonly GridBounds[]): MgrsCoverage {
  const sheets = zoneSheets(areas)
  return {
    buildGrid(bounds, zoom) {
      const window = clampBoundsToMap(bounds)
      const areasInView = areas.flatMap((area) => intersectBounds(area, window) ?? [])
      const drawnSquares = drawSheets(sheets, SQUARE_LEVELS, window, zoom)
      return {
        level: drawnSquares?.level ?? ZONE_LEVEL,
        lines: {
          type: 'FeatureCollection',
          features: [...areasInView.flatMap(zoneEdges), ...(drawnSquares?.lines ?? [])],
        },
        labels: {
          type: 'FeatureCollection',
          features: [
            ...areasInView.flatMap(polarLabels),
            ...(drawnSquares?.labels ?? zoneLabels(sheets, window)),
          ],
        },
      }
    },

    cellForPosition(longitude, latitude, level) {
      const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
      const sheet = sheets.find(({ bounds }) =>
        boundsContain(bounds, wrappedLongitude, clampedLatitude),
      )
      if (sheet === undefined) return null
      const squareLevel = SQUARE_LEVELS.find((candidate) => candidate.level === level)
      return squareLevel === undefined
        ? cellFromRing(zoneRing(sheet.bounds), sheet.zoneName)
        : sheetCellForPosition(sheet, wrappedLongitude, clampedLatitude, squareLevel)
    },
  }
}

const worldCoverage = createMgrsCoverage([{ west: -180, south: -90, east: 180, north: 90 }])

/** The whole polar zone holding a position beyond the UTM zones. */
function polarCellForPosition(longitude: number, latitude: number): GridCell {
  const { letter, bounds } = polarZoneForPosition(...normalisePosition(longitude, latitude))
  return cellFromRing(zoneRing(bounds), letter)
}

/** The Military Grid Reference System as a grid the map can draw. Covers the whole world. */
export const mgrsGridSystem: GridSystem = {
  id: 'mgrs',
  label: 'MGRS',
  glyph: 'MGRS',
  accessibleLabel: 'Military Grid Reference System (MGRS)',
  buildGrid: (bounds, zoom) => worldCoverage.buildGrid(bounds, zoom),
  referenceForPosition: (longitude, latitude) => mgrsReferenceForPosition(longitude, latitude),
  cellPolygonForPosition: (longitude, latitude, level) =>
    worldCoverage.cellForPosition(longitude, latitude, level) ??
    polarCellForPosition(longitude, latitude),
}
