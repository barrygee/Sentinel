/**
 * What a coordinate grid has to provide to be drawn on a map and offered in the
 * GRID menu. Each grid (Maidenhead, MGRS, and later the others in `GridSystemId`) is
 * pure maths behind this interface: no tiles and no network, so it works the
 * same with no connection.
 */

/** The coordinate grids a map can show, by id. */
export type GridSystemId = 'maidenhead' | 'bng' | 'mgrs' | 'usng' | 'gars'

/** A geographic window: west, south, east, north, in degrees. */
export interface GridBounds {
  readonly west: number
  readonly south: number
  readonly east: number
  readonly north: number
}

/** Properties of a grid line. */
export interface GridLineProperties {
  /** The line is also a boundary of the level above, so it is drawn heavier. */
  major: boolean
}

/** Properties of a cell or of a label. */
export interface GridCellProperties {
  /** The text written on the map: a cell's reference, e.g. `IO91pm`, or part of one. */
  reference: string
}

/** One cell's outline. */
export type GridCell = GeoJSON.Feature<GeoJSON.Polygon, GridCellProperties>

/** The lines and labels of one view of a grid, ready for two GeoJSON sources. */
export interface CoordinateGrid {
  /**
   * The level drawn, counted up from the grid's coarsest. It can be coarser
   * than the zoom asks for, when the finer level would crowd the view.
   */
  readonly level: number
  /** Cell edges. */
  readonly lines: GeoJSON.FeatureCollection<GeoJSON.LineString, GridLineProperties>
  /** One point per label. */
  readonly labels: GeoJSON.FeatureCollection<GeoJSON.Point, GridCellProperties>
}

/** A coordinate grid the map can draw and the GRID menu can offer. */
export interface GridSystem {
  readonly id: GridSystemId
  /** Uppercase name for the hover tooltip. */
  readonly label: string
  /** The short text drawn on the grid's button, e.g. `MH`. */
  readonly glyph: string
  /** Name for assistive tech. Contains `glyph`, so voice control can use what is on screen. */
  readonly accessibleLabel: string
  /**
   * Where the grid can be used, e.g. `US only`, shown in place of a reference.
   * Left out for a grid that covers the whole world.
   */
  readonly coverageNote?: string
  /** The lines and labels for a window at a map zoom. */
  buildGrid(bounds: GridBounds, zoom: number): CoordinateGrid
  /** A position's reference in this grid, or null where the grid doesn't cover it. */
  referenceForPosition(longitude: number, latitude: number): string | null
  /**
   * The cell holding a position, or null where the grid doesn't cover it. Takes
   * the `level` that `buildGrid` returned, so it is always a cell on the map.
   */
  cellPolygonForPosition(longitude: number, latitude: number, level: number): GridCell | null
}
