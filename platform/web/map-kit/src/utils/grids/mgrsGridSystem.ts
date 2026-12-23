/**
 * MGRS as a grid the map can draw: which level a zoom gets, and that level's
 * lines and labels. The references themselves are in `mgrs.ts`.
 *
 * Every zone has its own flat grid, so a view is drawn zone by zone, each cut
 * off at the zone's edges, where its squares are often only part squares.
 */

import { clipLineToBounds, clipRingToBounds } from '@sentinel/map-kit/utils/grids/clipToBounds'
import {
  densifyProjectedLine,
  type ProjectedPoint,
} from '@sentinel/map-kit/utils/grids/densifyProjectedLine'
import type {
  CoordinateGrid,
  GridBounds,
  GridCell,
  GridCellProperties,
  GridLineProperties,
  GridSystem,
} from '@sentinel/map-kit/utils/grids/gridSystem'
import {
  boundsContain,
  clampBoundsToMap,
  intersectBounds,
  MAX_CELLS_IN_VIEW,
  MAX_MAP_LATITUDE,
  normalisePosition,
} from '@sentinel/map-kit/utils/grids/gridView'
import {
  digitsWithinSquare,
  formatMgrsReference,
  gridZoneForPosition,
  mgrsReferenceForPosition,
  POLAR_ZONES,
  polarZoneForPosition,
  SQUARE_SIZE,
  type MgrsDigits,
} from '@sentinel/map-kit/utils/grids/mgrs'
import {
  centralMeridian,
  GRID_ZONES,
  projectToUtm,
  unprojectFromUtm,
  type GridZone,
} from '@sentinel/map-kit/utils/grids/utm'

type LineFeature = GeoJSON.Feature<GeoJSON.LineString, GridLineProperties>
type LabelFeature = GeoJSON.Feature<GeoJSON.Point, GridCellProperties>

/** The level that draws only the grid zones. */
const ZONE_LEVEL = 1

/** A level that divides the zones into square cells. */
interface SquareLevel {
  /** Counted up from the zones, which are level 1. */
  readonly level: number
  /** Lowest map zoom it is drawn from. */
  readonly minZoom: number
  /** Digits each for easting and northing that name one of its cells. */
  readonly digits: MgrsDigits
  /** Side of a cell, metres. */
  readonly cellSize: number
}

/** The square levels, finest first. */
const SQUARE_LEVELS: readonly SquareLevel[] = [
  { level: 5, minZoom: 14, digits: 3, cellSize: 100 },
  { level: 4, minZoom: 11, digits: 2, cellSize: 1000 },
  { level: 3, minZoom: 8, digits: 1, cellSize: 10000 },
  { level: 2, minZoom: 5, digits: 0, cellSize: SQUARE_SIZE },
]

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

/** Part squares at a zone edge narrower than this fraction of a full one get no label. */
const MIN_LABELLED_SQUARE_FRACTION = 0.4
/** The same for a block's visible part, in cells: its reference needs about this much room. */
const MIN_LABELLED_BLOCK_CELLS = 1.5
/** Zoomed in so far that no block passes that, one filling this much of the view's height does. */
const MIN_LABELLED_VIEW_FRACTION = 0.3

/** Metres in a degree of latitude, near enough to judge a label's room. */
const METRES_PER_DEGREE = 111320

/** The part of a zone in view, and the cells of a square level that cover it. */
interface ZoneView {
  readonly gridZone: GridZone
  /** The part of the zone in view. */
  readonly bounds: GridBounds
  /** Cell indices, counted in cells from the zone's grid origin; the last is one past the end. */
  readonly firstColumn: number
  readonly lastColumn: number
  readonly firstRow: number
  readonly lastRow: number
}

/** The cells of a size that cover part of a zone. */
function zoneView(gridZone: GridZone, bounds: GridBounds, cellSize: number): ZoneView {
  // A parallel is furthest from its pole on the central meridian, so that
  // meridian (or the longitude nearest it) can hold an extreme as well as the corners.
  const middleLongitude = centralMeridian(gridZone.zone)
  const longitudes = [
    bounds.west,
    Math.min(Math.max(middleLongitude, bounds.west), bounds.east),
    bounds.east,
  ]
  const extremes = longitudes.flatMap((longitude) => [
    projectToUtm(longitude, bounds.south, gridZone.zone),
    projectToUtm(longitude, bounds.north, gridZone.zone),
  ])
  const eastings = extremes.map((point) => point.easting)
  const northings = extremes.map((point) => point.northing)
  return {
    gridZone,
    bounds,
    firstColumn: Math.floor(Math.min(...eastings) / cellSize),
    lastColumn: Math.ceil(Math.max(...eastings) / cellSize),
    firstRow: Math.floor(Math.min(...northings) / cellSize),
    lastRow: Math.ceil(Math.max(...northings) / cellSize),
  }
}

/** The zones in a window, with the cells of a size that cover each. */
function zoneViewsIn(window: GridBounds, cellSize: number): ZoneView[] {
  return GRID_ZONES.flatMap((gridZone) => {
    const bounds = intersectBounds(gridZone.bounds, window)
    return bounds === null ? [] : [zoneView(gridZone, bounds, cellSize)]
  })
}

/** How many cells a set of zone views holds. */
function countCells(zoneViews: readonly ZoneView[]): number {
  return zoneViews.reduce(
    (count, view) => count + (view.lastColumn - view.firstColumn) * (view.lastRow - view.firstRow),
    0,
  )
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

/** The name of every UTM zone in a window, in the middle of the zone. */
function zoneLabels(window: GridBounds): LabelFeature[] {
  return GRID_ZONES.filter(({ bounds }) => intersectBounds(bounds, window) !== null).map(
    ({ zone, band, bounds }) =>
      labelFeature(
        (bounds.west + bounds.east) / 2,
        (bounds.south + bounds.north) / 2,
        `${zone}${band}`,
      ),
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

/** The grid lines of one zone's part of the view. */
function squareLines(view: ZoneView, cellSize: number): LineFeature[] {
  const toLongitudeLatitude = (easting: number, northing: number) =>
    unprojectFromUtm(easting, northing, view.gridZone.zone)
  const drawLine = (start: ProjectedPoint, end: ProjectedPoint, index: number) =>
    lineFeatures(
      densifyProjectedLine(start, end, LINE_SEGMENTS, toLongitudeLatitude),
      view.bounds,
      // Ten cells make one of the level above. The 100 km squares have none:
      // the level above them is the zones, whose edges are drawn on their own.
      cellSize < SQUARE_SIZE && index % 10 === 0,
    )
  const west = view.firstColumn * cellSize
  const east = view.lastColumn * cellSize
  const south = view.firstRow * cellSize
  const north = view.lastRow * cellSize
  const lines: LineFeature[] = []
  for (let column = view.firstColumn; column <= view.lastColumn; column++) {
    lines.push(...drawLine([column * cellSize, south], [column * cellSize, north], column))
  }
  for (let row = view.firstRow; row <= view.lastRow; row++) {
    lines.push(...drawLine([west, row * cellSize], [east, row * cellSize], row))
  }
  return lines
}

/** The corners of a cell, its sides curved as they are on the map, cut to a window. */
function cellRing(
  zone: number,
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
      (easting, northing) => unprojectFromUtm(easting, northing, zone),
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
  view: ZoneView,
  cell: { readonly cellSize: number; readonly digits: MgrsDigits },
  window: GridBounds,
  heightFraction: number,
  minimumMetres: number,
): LabelFeature[] {
  const labels: LabelFeature[] = []
  for (let column = view.firstColumn; column < view.lastColumn; column++) {
    for (let row = view.firstRow; row < view.lastRow; row++) {
      const ring = cellRing(view.gridZone.zone, column, row, cell.cellSize, window)
      if (ring.length === 0) continue
      const part = boundsOfRing(ring)
      if (!hasRoom(part, minimumMetres)) continue
      labels.push(
        labelFeature(
          (part.west + part.east) / 2,
          part.south + (part.north - part.south) * heightFraction,
          formatMgrsReference(
            view.gridZone,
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
function marginDigits(
  view: ZoneView,
  { cellSize, digits }: SquareLevel,
  window: GridBounds,
): LabelFeature[] {
  const { zone, bounds } = view.gridZone
  const digitsLongitude = window.west + (window.east - window.west) * DIGITS_INSET
  const digitsLatitude = window.south + (window.north - window.south) * DIGITS_INSET
  const middleLongitude = (view.bounds.west + view.bounds.east) / 2
  const middleLatitude = (view.bounds.south + view.bounds.north) / 2
  // Another zone holds the margin when this one doesn't reach it.
  const digitsRow =
    digitsLatitude >= bounds.south && digitsLatitude < bounds.north
      ? Math.floor(projectToUtm(middleLongitude, digitsLatitude, zone).northing / cellSize)
      : null
  const digitsColumn =
    digitsLongitude >= bounds.west && digitsLongitude < bounds.east
      ? Math.floor(projectToUtm(digitsLongitude, middleLatitude, zone).easting / cellSize)
      : null

  const labels: LabelFeature[] = []
  const addLabel = (column: number, row: number, text: string) => {
    const [longitude, latitude] = unprojectFromUtm(
      (column + 0.5) * cellSize,
      (row + 0.5) * cellSize,
      zone,
    )
    if (boundsContain(view.bounds, longitude, latitude)) {
      labels.push(labelFeature(longitude, latitude, text))
    }
  }
  const columnDigits = (column: number) => digitsWithinSquare((column + 0.5) * cellSize, digits)
  const rowDigits = (row: number) => digitsWithinSquare((row + 0.5) * cellSize, digits)

  if (digitsRow !== null && digitsColumn !== null) {
    addLabel(digitsColumn, digitsRow, `${columnDigits(digitsColumn)} ${rowDigits(digitsRow)}`)
  }
  if (digitsRow !== null) {
    for (let column = view.firstColumn; column < view.lastColumn; column++) {
      if (column !== digitsColumn) addLabel(column, digitsRow, columnDigits(column))
    }
  }
  if (digitsColumn !== null) {
    for (let row = view.firstRow; row < view.lastRow; row++) {
      if (row !== digitsRow) addLabel(digitsColumn, row, rowDigits(row))
    }
  }
  return labels
}

/** The labels of one zone's part of the view. */
function squareLabels(view: ZoneView, level: SquareLevel, window: GridBounds): LabelFeature[] {
  if (level.digits === 0) {
    // Cut to the zone, not the view, so the letters stay put while panning.
    return cellReferenceLabels(
      view,
      level,
      view.gridZone.bounds,
      0.5,
      level.cellSize * MIN_LABELLED_SQUARE_FRACTION,
    )
  }
  // A cell's digits only mean something with the block of ten by ten they are
  // in, so each block in view says its own reference.
  const block = {
    cellSize: level.cellSize * 10,
    digits: (level.digits - 1) as MgrsDigits,
  }
  return [
    ...cellReferenceLabels(
      zoneView(view.gridZone, view.bounds, block.cellSize),
      block,
      view.bounds,
      BLOCK_LABEL_HEIGHT,
      Math.min(
        level.cellSize * MIN_LABELLED_BLOCK_CELLS,
        (window.north - window.south) * METRES_PER_DEGREE * MIN_LABELLED_VIEW_FRACTION,
      ),
    ),
    ...marginDigits(view, level, window),
  ]
}

/**
 * Build the grid for a window at a map zoom, stepping down to a coarser level
 * if the finer one would hold more than MAX_CELLS_IN_VIEW cells.
 */
export function buildMgrsGrid(bounds: GridBounds, zoom: number): CoordinateGrid {
  const window = clampBoundsToMap(bounds)
  const lines = zoneEdges(window)
  const labels = polarLabels(window)
  let drawnLevel = ZONE_LEVEL
  for (const squareLevel of SQUARE_LEVELS) {
    if (zoom < squareLevel.minZoom) continue
    const zoneViews = zoneViewsIn(window, squareLevel.cellSize)
    if (countCells(zoneViews) > MAX_CELLS_IN_VIEW) continue
    drawnLevel = squareLevel.level
    lines.push(...zoneViews.flatMap((view) => squareLines(view, squareLevel.cellSize)))
    labels.push(...zoneViews.flatMap((view) => squareLabels(view, squareLevel, window)))
    break
  }
  if (drawnLevel === ZONE_LEVEL) labels.push(...zoneLabels(window))
  return {
    level: drawnLevel,
    lines: { type: 'FeatureCollection', features: lines },
    labels: { type: 'FeatureCollection', features: labels },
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
 * The outline of the cell holding a position at a level that `buildMgrsGrid`
 * drew: a grid zone, or a square cut off at its zone's edges. At the poles it
 * is always the zone.
 */
export function mgrsCellForPosition(longitude: number, latitude: number, level: number): GridCell {
  const [wrappedLongitude, clampedLatitude] = normalisePosition(longitude, latitude)
  const gridZone = gridZoneForPosition(wrappedLongitude, clampedLatitude)
  if (gridZone === null) {
    const { letter, bounds } = polarZoneForPosition(wrappedLongitude, clampedLatitude)
    return cellFromRing(zoneRing(bounds), letter)
  }
  const squareLevel = SQUARE_LEVELS.find((candidate) => candidate.level === level)
  if (squareLevel === undefined) {
    return cellFromRing(zoneRing(gridZone.bounds), `${gridZone.zone}${gridZone.band}`)
  }
  const { easting, northing } = projectToUtm(wrappedLongitude, clampedLatitude, gridZone.zone)
  return cellFromRing(
    cellRing(
      gridZone.zone,
      Math.floor(easting / squareLevel.cellSize),
      Math.floor(northing / squareLevel.cellSize),
      squareLevel.cellSize,
      gridZone.bounds,
    ),
    formatMgrsReference(gridZone, easting, northing, squareLevel.digits),
  )
}

/** The Military Grid Reference System as a grid the map can draw. Covers the whole world. */
export const mgrsGridSystem: GridSystem = {
  id: 'mgrs',
  label: 'MGRS',
  glyph: 'MGRS',
  accessibleLabel: 'Military Grid Reference System (MGRS)',
  buildGrid: buildMgrsGrid,
  referenceForPosition: (longitude, latitude) => mgrsReferenceForPosition(longitude, latitude),
  cellPolygonForPosition: mgrsCellForPosition,
}
