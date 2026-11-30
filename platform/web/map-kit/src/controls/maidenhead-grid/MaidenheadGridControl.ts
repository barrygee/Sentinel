import type * as maplibregl from 'maplibre-gl'
import { SentinelControlBase } from '@sentinel/map-kit/sentinel-control-base/SentinelControlBase'
import {
  buildMaidenheadGrid,
  cellPolygonForPosition,
  precisionForZoom,
  type MaidenheadPrecision,
} from '@sentinel/map-kit/utils/maidenhead'
import { isBrightBasemap, overlayAccentColor } from '@sentinel/map-kit/utils/mapTheme'

/** Grid line and label ink on the dark basemap: a soft white, so the grid
 *  sits behind the data layers rather than competing with the lime accents. */
const DARK_MAP_GRID_INK = 'rgba(255,255,255,0.55)'

/** The same on the bright basemap, where white would vanish. */
const LIGHT_MAP_GRID_INK = 'rgba(27,29,34,0.6)'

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
 * The cell holding the operator's position is outlined in the accent colour,
 * so "my square" can be read off the map at any zoom.
 *
 * The on/off switch persists to localStorage under the key the owning map
 * passes, like the Land range rings.
 */
export class MaidenheadGridControl extends SentinelControlBase {
  /** Edges of the cells in view. */
  private readonly linesLayerId: string
  /** One locator label per cell. */
  private readonly labelsLayerId: string
  /** Outline of the cell holding the operator's position. */
  private readonly ownCellLayerId: string

  /** Whether the operator has the grid switched on for this map. */
  private gridVisible: boolean

  /** The operator's position as [longitude, latitude], or null when unknown. */
  private userPosition: [number, number] | null = null

  /** Rebuilds the grid when the map stops moving (bound once, so it can be removed). */
  private readonly onMoveEnd = (): void => this.refreshGrid()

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
  }

  override onRemove(): void {
    this.map?.off('moveend', this.onMoveEnd)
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
   * from its `style.load` handler — which is also when the ink is re-read.
   */
  initLayers(): void {
    if (!this.map) return
    for (const id of [this.ownCellLayerId, this.labelsLayerId, this.linesLayerId]) {
      if (this.map.getLayer(id)) this.map.removeLayer(id)
      if (this.map.getSource(id)) this.map.removeSource(id)
    }
    const brightBasemap = isBrightBasemap()
    const gridInk = brightBasemap ? LIGHT_MAP_GRID_INK : DARK_MAP_GRID_INK
    const empty: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

    this.map.addSource(this.linesLayerId, { type: 'geojson', data: empty })
    this.map.addLayer({
      id: this.linesLayerId,
      type: 'line',
      source: this.linesLayerId,
      layout: { visibility: 'none' },
      paint: {
        'line-color': gridInk,
        // Parent-level edges heavier, so a fine grid still reads in blocks.
        'line-width': ['case', ['get', 'major'], 1.2, 0.6],
        'line-opacity': ['case', ['get', 'major'], 0.9, 0.5],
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
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
        'text-letter-spacing': 0.08,
        'text-rotation-alignment': 'viewport',
        'text-pitch-alignment': 'viewport',
        // Let crowded labels drop out rather than overprint; the lines stay.
        'text-allow-overlap': false,
        // Never knock out a basemap place name for a grid label.
        'text-ignore-placement': false,
        'symbol-sort-key': 1,
      },
      paint: {
        'text-color': gridInk,
        'text-halo-color': brightBasemap ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.6)',
        'text-halo-width': 1,
      },
    })

    this.map.addSource(this.ownCellLayerId, { type: 'geojson', data: empty })
    this.map.addLayer({
      id: this.ownCellLayerId,
      type: 'line',
      source: this.ownCellLayerId,
      layout: { visibility: 'none' },
      paint: { 'line-color': overlayAccentColor(), 'line-width': 2 },
    })

    this.refreshGrid()
    this.applyVisibility()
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
    for (const id of [this.linesLayerId, this.labelsLayerId, this.ownCellLayerId]) {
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
