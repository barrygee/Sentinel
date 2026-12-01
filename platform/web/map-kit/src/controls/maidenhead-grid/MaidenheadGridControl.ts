import type * as maplibregl from 'maplibre-gl'
import { addMapDimLayer, setMapDimming } from '@sentinel/map-kit/map-dimming/mapDimming'
import { isBrightBasemap } from '@sentinel/map-kit/utils/mapTheme'
import { SentinelControlBase } from '@sentinel/map-kit/sentinel-control-base/SentinelControlBase'
import {
  buildMaidenheadGrid,
  cellPolygonForPosition,
  precisionForZoom,
  type MaidenheadPrecision,
} from '@sentinel/map-kit/utils/maidenhead'

/**
 * Grid lines: dotted near-black rules, as thin as the A2A refuelling tracks'
 * (Air's `aara-outline`), the same on either basemap. Edges of the parent level
 * stay a little stronger, so a fine grid still reads in blocks.
 */
const GRID_LINE_COLOR = 'rgb(0, 0, 0)'
const GRID_MAJOR_LINE_OPACITY = 0.75
const GRID_MINOR_LINE_OPACITY = 0.4
/** Round dots one line-width wide, three line-widths apart (dash, gap). */
const GRID_LINE_DOT_PATTERN: [number, number] = [0, 3]

/**
 * Locators in the A2A track labels' type (Air's zone labels: Barlow Condensed,
 * 11px, white, 0.08em tracking, no halo). The map draws glyph fonts only, so
 * Barlow Condensed ships as one (`frontend/assets/fonts/Barlow Condensed
 * Medium/`, built by `frontend/scripts/build_map_glyphs.py`). It is the medium
 * cut because map text renders lighter than the browser's: medium on the map
 * matches the A2A labels' regular weight as HTML.
 */
const GRID_LABEL_FONT = 'Barlow Condensed Medium'
const GRID_LABEL_SIZE_PX = 11
const GRID_LABEL_LETTER_SPACING_EM = 0.08
const GRID_LABEL_COLOR = '#ffffff'

/** The operator's square as an A2A track draws its zone (`aara-fill` /
 *  `aara-outline`): a semi-transparent black fill inside a black border. */
const OWN_CELL_FILL_COLOR = 'rgba(0, 0, 0, 0.22)'
const OWN_CELL_OUTLINE_COLOR = 'rgba(0, 0, 0, 0.75)'

/**
 * The Maidenhead locator grid as a map overlay: the grid squares radio
 * amateurs quote (`IO91pm`), labelled at each cell's centre.
 *
 * The level follows the zoom — fields when the whole world is in view,
 * squares from a country view, subsquares from a county view, extended
 * squares close in — and edges that are also a boundary of the level above
 * are drawn heavier, so a subsquare grid still shows which square it is in.
 * Only the cells in view are built, again after every move.
 *
 * The cell holding the operator's position is drawn like an A2A track's zone
 * (a black border round a semi-transparent black fill), so "my square" can be
 * read off the map at any zoom.
 *
 * The on/off switch persists to localStorage under the key the owning map
 * passes, like the Land range rings.
 */
export class MaidenheadGridControl extends SentinelControlBase {
  /** Edges of the cells in view. */
  private readonly linesLayerId: string
  /** One locator label per cell. */
  private readonly labelsLayerId: string
  /** Outline of the cell holding the operator's position (also its source). */
  private readonly ownCellLayerId: string
  /** Fill of that cell, under the grid lines and labels so its locator reads. */
  private readonly ownCellFillLayerId: string
  /**
   * Dims the basemap in place of the canvas filter (map-kit `mapDimming`), just
   * beneath the grid, so the locators are as white as the A2A labels, which
   * are DOM text outside the canvas.
   */
  private readonly dimLayerId: string

  /** Whether the operator has the grid switched on for this map. */
  private gridVisible: boolean

  /** The operator's position as [longitude, latitude], or null when unknown. */
  private userPosition: [number, number] | null = null

  /** Rebuilds the grid when the map stops moving (bound once, so it can be removed). */
  private readonly onMoveEnd = (): void => this.refreshGrid()

  /** Keeps the dim layer and the grid on top when a layer is added above them. */
  private readonly onStyleData = (): void => this.keepGridOnTop()

  /**
   * @param layerIdPrefix base id for this map's sources and layers (e.g. `land-maidenhead`)
   * @param storageKey localStorage key the on/off switch is kept under
   */
  constructor(
    layerIdPrefix: string,
    private readonly storageKey: string,
  ) {
    super()
    this.linesLayerId = `${layerIdPrefix}-lines`
    this.labelsLayerId = `${layerIdPrefix}-labels`
    this.ownCellLayerId = `${layerIdPrefix}-own-cell`
    this.ownCellFillLayerId = `${layerIdPrefix}-own-cell-fill`
    this.dimLayerId = `${layerIdPrefix}-dim`
    this.gridVisible = this.readPersisted()
  }

  /** Current switch state. */
  get visible(): boolean {
    return this.gridVisible
  }

  get buttonLabel(): string {
    return '#'
  }
  get buttonTitle(): string {
    return 'Toggle Maidenhead grid locator'
  }

  protected onInit(): void {
    this.setButtonActive(this.gridVisible)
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

  protected handleClick(): void {
    this.gridVisible = !this.gridVisible
    this.setButtonActive(this.gridVisible)
    this.persistVisible(this.gridVisible)
    this.applyVisibility()
    // A grid switched on after the map moved would otherwise show stale cells.
    if (this.gridVisible) this.refreshGrid()
  }

  /** Move (or clear) the "my square" outline. */
  setUserPosition(position: [number, number] | null): void {
    this.userPosition = position
    this.refreshOwnCell()
  }

  /**
   * Build the sources and layers for the current style. Public because a
   * basemap swap (theme, connectivity) drops them, and the map re-runs this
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
    this.map.addLayer({
      id: this.linesLayerId,
      type: 'line',
      source: this.linesLayerId,
      layout: { visibility: 'none', 'line-cap': 'round' },
      paint: {
        'line-color': GRID_LINE_COLOR,
        'line-width': 1,
        'line-dasharray': GRID_LINE_DOT_PATTERN,
        'line-opacity': [
          'case',
          ['get', 'major'],
          GRID_MAJOR_LINE_OPACITY,
          GRID_MINOR_LINE_OPACITY,
        ],
      },
    })

    this.map.addSource(this.labelsLayerId, { type: 'geojson', data: empty })
    this.map.addLayer({
      id: this.labelsLayerId,
      type: 'symbol',
      source: this.labelsLayerId,
      layout: {
        visibility: 'none',
        'text-field': ['get', 'locator'],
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
        'text-color': GRID_LABEL_COLOR,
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
   * a layer above them (terrain contours, re-drawn range rings), so that layer
   * is dimmed like the rest of the map and the grid stays readable over it.
   */
  private keepGridOnTop(): void {
    if (!this.map) return
    const layers = this.map.getStyle()?.layers ?? []
    const topLayerId = layers[layers.length - 1]?.id
    // Already on top (moving them fires `styledata` again, which stops here).
    if (topLayerId === undefined || topLayerId === this.ownCellLayerId) return
    if (!this.map.getLayer(this.ownCellLayerId)) return
    for (const id of [this.dimLayerId, ...this.gridLayerIds()]) {
      if (this.map.getLayer(id)) this.map.moveLayer(id)
    }
  }

  /** The precision the current zoom calls for. */
  private currentPrecision(): MaidenheadPrecision {
    return precisionForZoom(this.map.getZoom())
  }

  /** Rebuild the lines and labels for the cells now in view. */
  private refreshGrid(): void {
    // Building cells nobody can see is wasted work on every pan.
    if (!this.map || !this.gridVisible) return
    const linesSource = this.map.getSource(this.linesLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    const labelsSource = this.map.getSource(this.labelsLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    if (!linesSource || !labelsSource) return
    const bounds = this.map.getBounds()
    const grid = buildMaidenheadGrid(
      {
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
      },
      this.currentPrecision(),
    )
    linesSource.setData(grid.lines)
    labelsSource.setData(grid.labels)
    this.refreshOwnCell(grid.precision)
  }

  /**
   * Redraw the "my square" outline at the grid's precision, so it always
   * matches a cell that is actually drawn.
   */
  private refreshOwnCell(
    precision: MaidenheadPrecision = this.map ? this.currentPrecision() : 3,
  ): void {
    const ownCellSource = this.map?.getSource(this.ownCellLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    if (!ownCellSource) return
    ownCellSource.setData({
      type: 'FeatureCollection',
      features: this.userPosition
        ? [cellPolygonForPosition(this.userPosition[0], this.userPosition[1], precision)]
        : [],
    })
  }

  /** Show or hide every grid layer together. */
  private applyVisibility(): void {
    if (!this.map) return
    const visibility = this.gridVisible ? 'visible' : 'none'
    for (const id of this.gridLayerIds()) {
      if (this.map.getLayer(id)) this.map.setLayoutProperty(id, 'visibility', visibility)
    }
  }

  private readPersisted(): boolean {
    try {
      return localStorage.getItem(this.storageKey) === '1'
    } catch {
      return false
    }
  }

  private persistVisible(visible: boolean): void {
    try {
      localStorage.setItem(this.storageKey, visible ? '1' : '0')
    } catch {
      /* private-mode storage failure — keep the in-memory switch */
    }
  }
}
