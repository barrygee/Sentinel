/**
 * Draws grids that are square in metres on a flat projection, as the British
 * National Grid is. A grid hands over its sheet, and this works out the lines, labels and cells.
 */

import { clipLineToBounds, clipRingToBounds } from '@sentinel/map-kit/utils/grids/clipToBounds'
import {
  densifyProjectedLine,
  type ProjectedPoint,
} from '@sentinel/map-kit/utils/grids/densifyProjectedLine'
import type {
  GridBounds,
  GridCell,
  GridCellProperties,
  GridLineProperties,
} from '@sentinel/map-kit/utils/grids/gridSystem'
import {
  boundsContain,
  intersectBounds,
  MAX_CELLS_IN_VIEW,
} from '@sentinel/map-kit/utils/grids/gridView'
import {
  digitsWithinSquare,
  SQUARE_SIZE,
  type SquareDigits,
} from '@sentinel/map-kit/utils/grids/squareDigits'

/** One line of a grid. */
export type LineFeature = GeoJSON.Feature<GeoJSON.LineString, GridLineProperties>
/** One label of a grid. */
export type LabelFeature = GeoJSON.Feature<GeoJSON.Point, GridCellProperties>

/** A flat grid and the part of the world it is used in. */
export interface GridSheet {
  /** Where the sheet is used; everything drawn is cut off at its edges. */
  readonly bounds: GridBounds
  /** Longitude of the projection's central meridian, degrees. */
  readonly centralMeridian: number
  /** Project a position to the sheet's metres. */
  project(longitude: number, latitude: number): { easting: number; northing: number }
  /** Turn a point in the sheet's metres back into [longitude, latitude]. */
  unproject(easting: number, northing: number): [number, number]
  /** Write the reference of a point on the sheet. */
  formatReference(easting: number, northing: number, digits: SquareDigits): string
  /** Whether the 100 km square holding a point is part of the grid. */
  coversSquare(easting: number, northing: number): boolean
}

/** A level that divides the sheet into square cells. */
export interface SquareLevel {
  /** The `level` the grid reports for it. */
  readonly level: number
  /** Lowest map zoom it is drawn from. */
  readonly minZoom: number
  /** Digits each for easting and northing that name one of its cells. */
  readonly digits: SquareDigits
  /** Side of a cell, metres. */
  readonly cellSize: number
}

/** What was drawn of a sheet. */
export interface DrawnSheet {
  readonly level: number
  readonly lines: LineFeature[]
  readonly labels: LabelFeature[]
}

/** Straight pieces a grid line is drawn in; its curve is then well under a pixel off. */
const LINE_SEGMENTS = 16
/** The same for one side of a cell. */
const CELL_SIDE_SEGMENTS = 8

/**
 * How far in from the west and south of the view the digits run, as a fraction
 * of it. Far enough to clear the sidebar, and to stay on screen when the map is
 * turned and the window is wider than what shows.
 */
const DIGITS_INSET = 0.2
/** How far up its visible part a block's reference sits: above centre, clear of the location marker. */
const BLOCK_LABEL_HEIGHT = 0.75

/** Part squares at a sheet's edge narrower than this fraction of a full one get no label. */
const MIN_LABELLED_SQUARE_FRACTION = 0.4
/** The same for a block's visible part, in cells: its reference needs about this much room. */
const MIN_LABELLED_BLOCK_CELLS = 1.5
/** Zoomed in so far that no block passes that, one filling this much of the view's height does. */
const MIN_LABELLED_VIEW_FRACTION = 0.3

/** Metres in a degree of latitude, near enough to judge a label's room. */
const METRES_PER_DEGREE = 111320

/** The part of a sheet in view, and the cells of a size that cover it. */
interface SheetView {
  readonly sheet: GridSheet
  /** The part of the sheet in view. */
  readonly bounds: GridBounds
  /** Cell indices, counted in cells from the sheet's grid origin; the last is one past the end. */
  readonly firstColumn: number
  readonly lastColumn: number
  readonly firstRow: number
  readonly lastRow: number
}

/** The cells of a size that cover part of a sheet. */
function sheetView(sheet: GridSheet, bounds: GridBounds, cellSize: number): SheetView {
  // A parallel is furthest from its pole on the central meridian, so that
  // meridian (or the longitude nearest it) can hold an extreme as well as the corners.
  const longitudes = [
    bounds.west,
    Math.min(Math.max(sheet.centralMeridian, bounds.west), bounds.east),
    bounds.east,
  ]
  const extremes = longitudes.flatMap((longitude) => [
    sheet.project(longitude, bounds.south),
    sheet.project(longitude, bounds.north),
  ])
  const eastings = extremes.map((point) => point.easting)
  const northings = extremes.map((point) => point.northing)
  return {
    sheet,
    bounds,
    firstColumn: Math.floor(Math.min(...eastings) / cellSize),
    lastColumn: Math.ceil(Math.max(...eastings) / cellSize),
    firstRow: Math.floor(Math.min(...northings) / cellSize),
    lastRow: Math.ceil(Math.max(...northings) / cellSize),
  }
}

/** How many cells a view of a sheet holds. */
function countCells(view: SheetView): number {
  return (view.lastColumn - view.firstColumn) * (view.lastRow - view.firstRow)
}

/** A line across the map, as features cut to a window. */
function lineFeatures(line: [number, number][], window: GridBounds, major: boolean): LineFeature[] {
  return clipLineToBounds(line, window).map((coordinates) => ({
    type: 'Feature',
    geometry: { type: 'LineString', coordinates },
    properties: { major },
  }))
}

/** A label on the map. */
function labelFeature(longitude: number, latitude: number, reference: string): LabelFeature {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [longitude, latitude] },
    properties: { reference },
  }
}

/** Whether the grid has the cell with these indices. */
function coversCell(sheet: GridSheet, column: number, row: number, cellSize: number): boolean {
  return sheet.coversSquare((column + 0.5) * cellSize, (row + 0.5) * cellSize)
}

/**
 * The stretches of a grid line that edge a cell the grid has, as cell indices
 * along it.
 *
 * @param isEdge whether the line edges a covered cell, at a cell index along it
 */
function coveredStretches(
  first: number,
  last: number,
  isEdge: (index: number) => boolean,
): [start: number, end: number][] {
  const stretches: [start: number, end: number][] = []
  let openStretch: [start: number, end: number] | null = null
  for (let index = first; index < last; index++) {
    if (!isEdge(index)) {
      openStretch = null
    } else if (openStretch === null) {
      openStretch = [index, index + 1]
      stretches.push(openStretch)
    } else {
      openStretch[1] = index + 1
    }
  }
  return stretches
}

/** The grid lines of the part of a sheet in view. */
function squareLines(view: SheetView, cellSize: number): LineFeature[] {
  const { sheet, firstColumn, lastColumn, firstRow, lastRow } = view
  const drawLine = (start: ProjectedPoint, end: ProjectedPoint, index: number) =>
    lineFeatures(
      densifyProjectedLine(start, end, LINE_SEGMENTS, (easting, northing) =>
        sheet.unproject(easting, northing),
      ),
      view.bounds,
      // Ten cells make one of the level above. The 100 km squares have none above, so are all heavy.
      cellSize === SQUARE_SIZE || index % 10 === 0,
    )
  const lines: LineFeature[] = []
  for (let column = firstColumn; column <= lastColumn; column++) {
    const stretches = coveredStretches(
      firstRow,
      lastRow,
      (row) =>
        coversCell(sheet, column - 1, row, cellSize) || coversCell(sheet, column, row, cellSize),
    )
    for (const [south, north] of stretches) {
      const easting = column * cellSize
      lines.push(...drawLine([easting, south * cellSize], [easting, north * cellSize], column))
    }
  }
  for (let row = firstRow; row <= lastRow; row++) {
    const stretches = coveredStretches(
      firstColumn,
      lastColumn,
      (column) =>
        coversCell(sheet, column, row - 1, cellSize) || coversCell(sheet, column, row, cellSize),
    )
    for (const [west, east] of stretches) {
      const northing = row * cellSize
      lines.push(...drawLine([west * cellSize, northing], [east * cellSize, northing], row))
    }
  }
  return lines
}

/** The corners of a cell, its sides curved as they are on the map, cut to a window. */
function cellRing(
  sheet: GridSheet,
  column: number,
  row: number,
  cellSize: number,
  window: GridBounds,
): [number, number][] {
  const west = column * cellSize
  const south = row * cellSize
  const corners: ProjectedPoint[] = [
    [west, south],
    [west + cellSize, south],
    [west + cellSize, south + cellSize],
    [west, south + cellSize],
  ]
  const ring = corners.flatMap((corner, index) =>
    densifyProjectedLine(
      corner,
      corners[(index + 1) % corners.length]!,
      CELL_SIDE_SEGMENTS,
      (easting, northing) => sheet.unproject(easting, northing),
    ).slice(0, -1),
  )
  return clipRingToBounds(ring, window)
}

/** The window round a set of positions. */
function boundsOfRing(ring: readonly [number, number][]): GridBounds {
  const longitudes = ring.map(([longitude]) => longitude)
  const latitudes = ring.map(([, latitude]) => latitude)
  return {
    west: Math.min(...longitudes),
    south: Math.min(...latitudes),
    east: Math.max(...longitudes),
    north: Math.max(...latitudes),
  }
}

/** Whether a window is at least so many metres wide and high. */
function hasRoom(bounds: GridBounds, minimumMetres: number): boolean {
  const middleLatitude = (bounds.south + bounds.north) / 2
  const metresPerLongitudeDegree = METRES_PER_DEGREE * Math.cos((middleLatitude * Math.PI) / 180)
  return (
    (bounds.north - bounds.south) * METRES_PER_DEGREE >= minimumMetres &&
    (bounds.east - bounds.west) * metresPerLongitudeDegree >= minimumMetres
  )
}

/**
 * Full references for the cells of a view, leaving out those cut too small.
 *
 * @param window what each cell is cut to before its label is placed
 * @param heightFraction how far up the cell's remaining part the label goes
 * @param minimumMetres least width and height of that part that gets a label
 */
function cellReferenceLabels(
  view: SheetView,
  cell: { readonly cellSize: number; readonly digits: SquareDigits },
  window: GridBounds,
  heightFraction: number,
  minimumMetres: number,
): LabelFeature[] {
  const { sheet } = view
  const labels: LabelFeature[] = []
  for (let column = view.firstColumn; column < view.lastColumn; column++) {
    for (let row = view.firstRow; row < view.lastRow; row++) {
      if (!coversCell(sheet, column, row, cell.cellSize)) continue
      const ring = cellRing(sheet, column, row, cell.cellSize, window)
      if (ring.length === 0) continue
      const part = boundsOfRing(ring)
      if (!hasRoom(part, minimumMetres)) continue
      labels.push(
        labelFeature(
          (part.west + part.east) / 2,
          part.south + (part.north - part.south) * heightFraction,
          sheet.formatReference(
            (column + 0.5) * cell.cellSize,
            (row + 0.5) * cell.cellSize,
            cell.digits,
          ),
        ),
      )
    }
  }
  return labels
}

/**
 * The digits of the columns along the view's south edge and of the rows along
 * its west edge, as on a map sheet's margin. Where the two meet, the cell gets
 * both, easting first.
 */
function marginDigits(view: SheetView, { cellSize, digits }: SquareLevel): LabelFeature[] {
  const { sheet, bounds } = view
  const digitsLongitude = bounds.west + (bounds.east - bounds.west) * DIGITS_INSET
  const digitsLatitude = bounds.south + (bounds.north - bounds.south) * DIGITS_INSET
  const middleLongitude = (bounds.west + bounds.east) / 2
  const middleLatitude = (bounds.south + bounds.north) / 2
  const digitsRow = Math.floor(sheet.project(middleLongitude, digitsLatitude).northing / cellSize)
  const digitsColumn = Math.floor(sheet.project(digitsLongitude, middleLatitude).easting / cellSize)

  const labels: LabelFeature[] = []
  const addLabel = (column: number, row: number, text: string) => {
    if (!coversCell(sheet, column, row, cellSize)) return
    const [longitude, latitude] = sheet.unproject((column + 0.5) * cellSize, (row + 0.5) * cellSize)
    if (boundsContain(bounds, longitude, latitude)) {
      labels.push(labelFeature(longitude, latitude, text))
    }
  }
  const columnDigits = (column: number) => digitsWithinSquare((column + 0.5) * cellSize, digits)
  const rowDigits = (row: number) => digitsWithinSquare((row + 0.5) * cellSize, digits)

  addLabel(digitsColumn, digitsRow, `${columnDigits(digitsColumn)} ${rowDigits(digitsRow)}`)
  for (let column = view.firstColumn; column < view.lastColumn; column++) {
    if (column !== digitsColumn) addLabel(column, digitsRow, columnDigits(column))
  }
  for (let row = view.firstRow; row < view.lastRow; row++) {
    if (row !== digitsRow) addLabel(digitsColumn, row, rowDigits(row))
  }
  return labels
}

/** The labels of the part of a sheet in view. */
function squareLabels(view: SheetView, level: SquareLevel): LabelFeature[] {
  if (level.digits === 0) {
    // Cut to the sheet, not the view, so the letters stay put while panning.
    return cellReferenceLabels(
      view,
      level,
      view.sheet.bounds,
      0.5,
      level.cellSize * MIN_LABELLED_SQUARE_FRACTION,
    )
  }
  // A cell's digits only mean something with the block of ten by ten they are
  // in, so each block in view says its own reference.
  const block = {
    cellSize: level.cellSize * 10,
    digits: (level.digits - 1) as SquareDigits,
  }
  return [
    ...cellReferenceLabels(
      sheetView(view.sheet, view.bounds, block.cellSize),
      block,
      view.bounds,
      BLOCK_LABEL_HEIGHT,
      Math.min(
        level.cellSize * MIN_LABELLED_BLOCK_CELLS,
        (view.bounds.north - view.bounds.south) * METRES_PER_DEGREE * MIN_LABELLED_VIEW_FRACTION,
      ),
    ),
    ...marginDigits(view, level),
  ]
}

/**
 * Draw a sheet in a window at the finest level the zoom allows that holds no
 * more than MAX_CELLS_IN_VIEW cells.
 *
 * @param levels the grid's square levels, finest first; the last must fit any view at any zoom
 * @param window the view, already clamped to the map
 */
export function drawSheet(
  sheet: GridSheet,
  levels: readonly SquareLevel[],
  window: GridBounds,
  zoom: number,
): DrawnSheet {
  const bounds = intersectBounds(sheet.bounds, window)
  const squareLevel = levels.find(
    ({ minZoom, cellSize }) =>
      zoom >= minZoom &&
      (bounds === null || countCells(sheetView(sheet, bounds, cellSize)) <= MAX_CELLS_IN_VIEW),
  )!
  if (bounds === null) return { level: squareLevel.level, lines: [], labels: [] }
  const view = sheetView(sheet, bounds, squareLevel.cellSize)
  return {
    level: squareLevel.level,
    lines: squareLines(view, squareLevel.cellSize),
    labels: squareLabels(view, squareLevel),
  }
}

/** A cell from its corners, which aren't repeated at the end. */
function cellFromRing(ring: [number, number][], reference: string): GridCell {
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]!]] },
    properties: { reference },
  }
}

/** The outline of the cell of a sheet holding a position, cut off at the sheet's edges. */
export function sheetCellForPosition(
  sheet: GridSheet,
  longitude: number,
  latitude: number,
  { cellSize, digits }: SquareLevel,
): GridCell {
  const { easting, northing } = sheet.project(longitude, latitude)
  return cellFromRing(
    cellRing(
      sheet,
      Math.floor(easting / cellSize),
      Math.floor(northing / cellSize),
      cellSize,
      sheet.bounds,
    ),
    sheet.formatReference(easting, northing, digits),
  )
}
