/**
 * The British National Grid as a grid the map can draw. The references and
 * the projection are in `osgb.ts`.
 */

import type { GridSystem } from '@sentinel/map-kit/utils/grids/gridSystem'
import { clampBoundsToMap, normalisePosition } from '@sentinel/map-kit/utils/grids/gridView'
import {
  BNG_BOUNDS,
  BNG_CENTRAL_MERIDIAN,
  bngPointForPosition,
  bngReferenceForPosition,
  formatBngReference,
  isInBritishSquare,
  projectToBng,
  unprojectFromBng,
} from '@sentinel/map-kit/utils/grids/osgb'
import {
  drawSheets,
  sheetCellForPosition,
  type GridSheet,
  type SquareLevel,
} from '@sentinel/map-kit/utils/grids/projectedGrid'
import { SQUARE_SIZE } from '@sentinel/map-kit/utils/grids/squareDigits'

/** The coarsest level, drawn at any zoom: the whole grid is few enough squares. */
const LETTERED_SQUARE_LEVEL: SquareLevel = {
  level: 1,
  minZoom: 0,
  digits: 0,
  cellSize: SQUARE_SIZE,
}

/** The grid's levels, finest first. */
const SQUARE_LEVELS: readonly SquareLevel[] = [
  { level: 4, minZoom: 13, digits: 3, cellSize: 100 },
  { level: 3, minZoom: 10, digits: 2, cellSize: 1000 },
  { level: 2, minZoom: 7, digits: 1, cellSize: 10000 },
  LETTERED_SQUARE_LEVEL,
]

/** Great Britain is one sheet. */
const NATIONAL_SHEET: GridSheet = {
  bounds: BNG_BOUNDS,
  area: BNG_BOUNDS,
  centralMeridian: BNG_CENTRAL_MERIDIAN,
  project: projectToBng,
  unproject: unprojectFromBng,
  formatReference: formatBngReference,
  coversSquare: isInBritishSquare,
  squaresAreCoarsest: true,
}

/** The British National Grid as a grid the map can draw. */
export const bngGridSystem: GridSystem = {
  id: 'bng',
  label: 'BNG',
  glyph: 'BNG',
  accessibleLabel: 'British National Grid (BNG)',
  coverageNote: 'GB only',
  buildGrid(bounds, zoom) {
    const { level, lines, labels } = drawSheets(
      [NATIONAL_SHEET],
      SQUARE_LEVELS,
      clampBoundsToMap(bounds),
      Math.max(zoom, LETTERED_SQUARE_LEVEL.minZoom),
    )!
    return {
      level,
      lines: { type: 'FeatureCollection', features: lines },
      labels: { type: 'FeatureCollection', features: labels },
    }
  },
  referenceForPosition: bngReferenceForPosition,
  cellPolygonForPosition(longitude, latitude, level) {
    if (bngPointForPosition(longitude, latitude) === null) return null
    const squareLevel =
      SQUARE_LEVELS.find((candidate) => candidate.level === level) ?? LETTERED_SQUARE_LEVEL
    return sheetCellForPosition(
      NATIONAL_SHEET,
      ...normalisePosition(longitude, latitude),
      squareLevel,
    )
  },
}
