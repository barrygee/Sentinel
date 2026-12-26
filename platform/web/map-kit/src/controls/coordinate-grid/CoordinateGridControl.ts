import type * as maplibregl from 'maplibre-gl'
import { addMapDimLayer, setMapDimming } from '@sentinel/map-kit/map-dimming/mapDimming'
import { currentMapTheme, isBrightBasemap } from '@sentinel/map-kit/utils/mapTheme'
import type { MapTheme } from '@sentinel/shell-api/stores/theme'
import { SentinelControlBase } from '@sentinel/map-kit/sentinel-control-base/SentinelControlBase'
import type { GridSystem } from '@sentinel/map-kit/utils/grids/gridSystem'

/**
 * Grid lines: dotted rules as thin as the A2A refuelling tracks' (Air's
 * `aara-outline`), black on the DARK and LIGHT basemaps. On the near-black
 * NIGHT basemap black vanishes, so the lines are deep red there, staying
 * within the night-vision palette — and a little heavier, because 1px dots of
 * deep red on near-black are too faint to follow. That red is given as a grey:
 * NIGHT turns the canvas grey, then the page's red layer makes it red, so a red
 * given here would come out nearly black. MINT's land is nearly as
 * dark, so its lines are the theme's sage. The operator's square keeps
 * its black fill and outline in every mode. Edges of the parent level stay a
 * little stronger, so a fine grid still reads in blocks.
 */
export const GRID_LINE_STYLES: Record<
  MapTheme,
  { color: string; width: number; majorOpacity: number; minorOpacity: number }
> = {
  dark: { color: 'rgb(0, 0, 0)', width: 1, majorOpacity: 0.75, minorOpacity: 0.4 },
  light: { color: 'rgb(0, 0, 0)', width: 1, majorOpacity: 0.75, minorOpacity: 0.4 },
  night: { color: 'rgb(150, 150, 150)', width: 2, majorOpacity: 1, minorOpacity: 0.8 },
  mint: { color: 'rgb(141, 179, 156)', width: 1, majorOpacity: 0.9, minorOpacity: 0.5 },
}
/** Round dots one line-width wide, three line-widths apart (dash, gap). */
const GRID_LINE_DOT_PATTERN: [number, number] = [0, 3]

/**
 * Cell references in the A2A track labels' type (Air's zone labels: Barlow Condensed,
 * 11px, 0.08em tracking, no halo). The map draws glyph fonts only, so
 * Barlow Condensed ships as one (`frontend/assets/fonts/Barlow Condensed
 * Medium/`, built by `frontend/scripts/build_map_glyphs.py`). It is the medium
 * cut because map text renders lighter than the browser's: medium on the map
 * matches the A2A labels' regular weight as HTML.
 */
const GRID_LABEL_FONT = 'Barlow Condensed Medium'
const GRID_LABEL_SIZE_PX = 11
const GRID_LABEL_LETTER_SPACING_EM = 0.08
/**
 * White like the A2A labels, except on LIGHT: its land and sea are too pale to
 * read white text against, so the labels there are black, like the lines.
 */
export const GRID_LABEL_COLORS: Record<MapTheme, string> = {
  dark: '#ffffff',
  light: '#000000',
  night: '#ffffff',
  mint: '#ffffff',
}

/** The operator's square as an A2A track draws its zone (`aara-fill` /
 *  `aara-outline`): a semi-transparent black fill inside a black border. */
const OWN_CELL_FILL_COLOR = 'rgba(0, 0, 0, 0.22)'
const OWN_CELL_OUTLINE_COLOR = 'rgba(0, 0, 0, 0.75)'

/**
 * A coordinate grid (Maidenhead, for one) as a map overlay: its lines, and each
 * cell's reference as a label. The maths comes from the `GridSystem` it is
 * given, and it draws one at a time.
 *
 * The grid system picks the level for the zoom, and edges that are also a
 * boundary of the level above are drawn heavier, so a fine grid still shows
 * which larger cell it is in. Only the cells in view are built, again after
 * every move.
 *
 * The cell holding the operator's position is drawn like an A2A track's zone
 * (a black border round a semi-transparent black fill), so "my square" can be
 * read off the map at any zoom.
 *
 * Which grid shows is the owning map's state (map-kit `useMapGrid`), handed over
 * with `setGridSystem`; nothing is saved here.
 */
export class CoordinateGridControl extends SentinelControlBase {
  /** Edges of the cells in view. */
  private readonly linesLayerId: string
  /** The cells' reference labels. */
  private readonly labelsLayerId: string
  /** Outline of the cell holding the operator's position (also its source). */
  private readonly ownCellLayerId: string
  /** Fill of that cell, under the grid lines and labels so its label reads. */
  private readonly ownCellFillLayerId: string
  /**
   * Dims the basemap in place of the canvas filter (map-kit `mapDimming`), just
   * beneath the grid, so the labels are as white as the A2A labels, which
   * are DOM text outside the canvas.
   */
  private readonly dimLayerId: string

  /** The grid being drawn, or null while the grid is off. */
  private gridSystem: GridSystem | null = null

  /** The level last drawn, or null before anything is; "my square" is drawn to match it. */
  private drawnLevel: number | null = null

  /** The operator's position as [longitude, latitude], or null when unknown. */
  private userPosition: [number, number] | null = null

  /** Rebuilds the grid when the map stops moving (bound once, so it can be removed). */
  private readonly onMoveEnd = (): void => this.refreshGrid()

  /** Keeps the dim layer and the grid on top when a layer is added above them. */
  private readonly onStyleData = (): void => this.keepGridOnTop()

  /**
   * @param layerIdPrefix base id for this map's sources and layers (e.g. `comms-grid`)
   * @param undimmedLayerIds layers another owner draws on the canvas as the
   *   map's subject, bottom to top: kept between the dimming and the grid
   */
  constructor(
    layerIdPrefix: string,
    private readonly undimmedLayerIds: readonly string[] = [],
  ) {
    super()
    this.linesLayerId = `${layerIdPrefix}-lines`
    this.labelsLayerId = `${layerIdPrefix}-labels`
    this.ownCellLayerId = `${layerIdPrefix}-own-cell`
    this.ownCellFillLayerId = `${layerIdPrefix}-own-cell-fill`
    this.dimLayerId = `${layerIdPrefix}-dim`
  }

  get buttonLabel(): string {
    return '#'
  }
  get buttonTitle(): string {
    return 'Turn off the coordinate grid'
  }

  protected onInit(): void {
    this.setButtonActive(this.gridSystem !== null)
    if (this.map.isStyleLoaded()) this.initLayers()
    else this.map.once('style.load', () => this.initLayers())
    this.map.on('moveend', this.onMoveEnd)
    this.map.on('styledata', this.onStyleData)
  }

  override onRemove(): void {
    this.map?.off('moveend', this.onMoveEnd)
    this.map?.off('styledata', this.onStyleData)
    // Hand the dimming back to the canvas filter.
    if (this.map) setMapDimming(this.map, this.dimLayerId, false)
    super.onRemove()
  }

  /** The fallback button can only turn the grid off; choosing one is the GRID menu's job. */
  protected handleClick(): void {
    this.setGridSystem(null)
  }

  /** Draw a grid in place of the one showing, or none for null. */
  setGridSystem(gridSystem: GridSystem | null): void {
    this.gridSystem = gridSystem
    this.drawnLevel = null
    this.setButtonActive(gridSystem !== null)
    // Built before it is shown, so the previous grid's cells never flash up.
    this.refreshGrid()
    this.applyVisibility()
  }

  /** Move (or clear) the "my square" outline. */
  setUserPosition(position: [number, number] | null): void {
    this.userPosition = position
    this.refreshOwnCell()
  }

  /**
   * Build the sources and layers for the current style. Public because a
   * basemap swap (a theme change) drops them, and the map re-runs this
   * from its `style.load` handler.
   */
  initLayers(): void {
    if (!this.map) return
    // The fill layer goes first: it reads the own-cell source removed after it.
    if (this.map.getLayer(this.ownCellFillLayerId)) this.map.removeLayer(this.ownCellFillLayerId)
    for (const id of [this.ownCellLayerId, this.labelsLayerId, this.linesLayerId]) {
      if (this.map.getLayer(id)) this.map.removeLayer(id)
      if (this.map.getSource(id)) this.map.removeSource(id)
    }
    const empty: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

    // Dim with a layer beneath the grid (the dark basemap only), so everything
    // under it looks as the filter left it and the grid keeps its full white.
    addMapDimLayer(this.map, this.dimLayerId)
    setMapDimming(this.map, this.dimLayerId, !isBrightBasemap())

    // The operator's square is filled beneath the grid, then outlined above it.
    this.map.addSource(this.ownCellLayerId, { type: 'geojson', data: empty })
    this.map.addLayer({
      id: this.ownCellFillLayerId,
      type: 'fill',
      source: this.ownCellLayerId,
      layout: { visibility: 'none' },
      paint: { 'fill-color': OWN_CELL_FILL_COLOR, 'fill-outline-color': 'rgba(0, 0, 0, 0)' },
    })

    this.map.addSource(this.linesLayerId, { type: 'geojson', data: empty })
    const lineStyle = GRID_LINE_STYLES[currentMapTheme()]
    this.map.addLayer({
      id: this.linesLayerId,
      type: 'line',
      source: this.linesLayerId,
      layout: { visibility: 'none', 'line-cap': 'round' },
      paint: {
        'line-color': lineStyle.color,
        'line-width': lineStyle.width,
        'line-dasharray': GRID_LINE_DOT_PATTERN,
        'line-opacity': ['case', ['get', 'major'], lineStyle.majorOpacity, lineStyle.minorOpacity],
      },
    })

    this.map.addSource(this.labelsLayerId, { type: 'geojson', data: empty })
    this.map.addLayer({
      id: this.labelsLayerId,
      type: 'symbol',
      source: this.labelsLayerId,
      layout: {
        visibility: 'none',
        'text-field': ['get', 'reference'],
        'text-font': [GRID_LABEL_FONT],
        'text-size': GRID_LABEL_SIZE_PX,
        'text-letter-spacing': GRID_LABEL_LETTER_SPACING_EM,
        'text-rotation-alignment': 'viewport',
        'text-pitch-alignment': 'viewport',
        // Let crowded labels drop out rather than overprint; the lines stay.
        'text-allow-overlap': false,
        // Never knock out a basemap place name for a grid label.
        'text-ignore-placement': false,
        'symbol-sort-key': 1,
      },
      paint: {
        'text-color': GRID_LABEL_COLORS[currentMapTheme()],
      },
    })

    this.map.addLayer({
      id: this.ownCellLayerId,
      type: 'line',
      source: this.ownCellLayerId,
      layout: { visibility: 'none' },
      paint: { 'line-color': OWN_CELL_OUTLINE_COLOR, 'line-width': 1 },
    })

    this.refreshGrid()
    this.applyVisibility()
  }

  /** The grid's layers, bottom to top. */
  private gridLayerIds(): string[] {
    return [this.ownCellFillLayerId, this.linesLayerId, this.labelsLayerId, this.ownCellLayerId]
  }

  /**
   * Raise the dim layer and the grid back to the top after another control adds
   * a layer above them (re-drawn range rings, say), so that layer
   * is dimmed like the rest of the map and the grid stays readable over it. The
   * `undimmedLayerIds` come up with them, just above the dimming.
   */
  private keepGridOnTop(): void {
    if (!this.map) return
    const layers = this.map.getStyle()?.layers ?? []
    const topLayerId = layers[layers.length - 1]?.id
    // Already on top (moving them fires `styledata` again, which stops here).
    if (topLayerId === undefined || topLayerId === this.ownCellLayerId) return
    if (!this.map.getLayer(this.ownCellLayerId)) return
    for (const id of [this.dimLayerId, ...this.undimmedLayerIds, ...this.gridLayerIds()]) {
      if (this.map.getLayer(id)) this.map.moveLayer(id)
    }
  }

  /** Rebuild the lines and labels for the cells now in view. */
  private refreshGrid(): void {
    // Building cells nobody can see is wasted work on every pan.
    if (!this.map || !this.gridSystem) return
    const linesSource = this.map.getSource(this.linesLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    const labelsSource = this.map.getSource(this.labelsLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    if (!linesSource || !labelsSource) return
    const bounds = this.map.getBounds()
    const grid = this.gridSystem.buildGrid(
      {
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
      },
      this.map.getZoom(),
    )
    linesSource.setData(grid.lines)
    labelsSource.setData(grid.labels)
    this.drawnLevel = grid.level
    this.refreshOwnCell()
  }

  /**
   * Redraw the "my square" outline at the level drawn, so it always matches a
   * cell on the map. Before a grid is drawn there is nothing to match, and
   * drawing it calls this again.
   */
  private refreshOwnCell(): void {
    if (!this.gridSystem || this.drawnLevel === null) return
    const ownCellSource = this.map?.getSource(this.ownCellLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    if (!ownCellSource) return
    const ownCell =
      this.userPosition &&
      this.gridSystem.cellPolygonForPosition(
        this.userPosition[0],
        this.userPosition[1],
        this.drawnLevel,
      )
    ownCellSource.setData({ type: 'FeatureCollection', features: ownCell ? [ownCell] : [] })
  }

  /** Show or hide every grid layer together. */
  private applyVisibility(): void {
    if (!this.map) return
    const visibility = this.gridSystem ? 'visible' : 'none'
    for (const id of this.gridLayerIds()) {
      if (this.map.getLayer(id)) this.map.setLayoutProperty(id, 'visibility', visibility)
    }
  }
}
