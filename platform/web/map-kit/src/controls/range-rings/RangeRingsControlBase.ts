import * as maplibregl from 'maplibre-gl'
import { SentinelControlBase } from '@sentinel/map-kit/sentinel-control-base/SentinelControlBase'
import {
  buildRingsGeoJSON,
  buildRingTopsGeoJSON,
  RING_DISTANCES_NM,
} from '@sentinel/map-kit/utils/rangeRings'
import type { ResolvedRingOrigin } from '@sentinel/map-kit/composables/useRangeRingOrigin'
import {
  currentMapTheme,
  isBrightBasemap,
  overlayAccentColor,
} from '@sentinel/map-kit/utils/mapTheme'
import { GRID_LABEL_COLORS } from '@sentinel/map-kit/controls/coordinate-grid/CoordinateGridControl'

/**
 * The shared behaviour of every domain's range-rings control: concentric
 * distance rings drawn around the **ring origin** (see `useRangeRingOrigin`),
 * plus the map furniture that says *which* point they are centred on.
 *
 * Extracted from the byte-for-byte twins the Air and Comms controls had become —
 * both built the same source, the same dotted ring layer and the same
 * "hide unless there is a centre" rule, and both would otherwise have grown the
 * same origin crosshair and label. Subclasses supply only what genuinely
 * differs: the layer id prefix, and where the on/off toggle is persisted.
 *
 * Rings are only ever shown when the operator's toggle is on **and** an origin
 * resolves. Toggling on without one does nothing: rings pinned to the map
 * centre would be a measurement of nothing.
 */
export abstract class RangeRingsControlBase extends SentinelControlBase {
  /** Stroke of the rings and origin crosshair on the DARK basemap. */
  private static readonly DARK_STROKE = '#000000'

  /**
   * Ring distance labels: --map-overlay-ink at slightly reduced strength (light
   * on the dark map, dark on the light one), regular weight and no halo — any
   * halo read as a drop shadow.
   */
  private static readonly DARK_MAP_DISTANCE_INK = '#000000'
  private static readonly LIGHT_MAP_DISTANCE_INK = 'rgba(27,29,34,0.85)'

  /**
   * Ring dots and centre mark on the NIGHT basemap: the grid lines' deep red
   * (`GRID_LINE_STYLES.night`), a step brighter, so the rings stand a little
   * above the grid instead of sinking into it.
   */
  private static readonly NIGHT_STROKE = 'rgb(200, 0, 0)'

  /** Screen distance from one ring dot to the next: three dot widths. */
  private static readonly DOT_SPACING_PX = 7

  /** Diameter of a ring dot, in screen pixels. */
  private static readonly DOT_DIAMETER_PX = 2.25

  /** Re-places the dots when the map stops moving (bound once, so it can be removed). */
  private readonly _onMoveEnd = (): void => this._placeDots()

  /** Whether the operator has the rings switched on for this map. */
  ringsVisible: boolean

  /** Where the rings are centred, or null when nothing can be drawn. */
  protected origin: ResolvedRingOrigin | null = null

  /**
   * The base id for this map's ring layers — also the source id, so the
   * existing per-domain ids (`range-rings-lines`, `comms-range-rings`) survive
   * this extraction unchanged.
   */
  protected abstract get layerId(): string

  /** Record the toggle wherever this domain keeps it (a store, localStorage). */
  protected abstract persistVisible(visible: boolean): void

  constructor(initiallyVisible: boolean, initialOrigin: ResolvedRingOrigin | null) {
    super()
    this.ringsVisible = initiallyVisible
    this.origin = initialOrigin
  }

  private get originLayerId(): string {
    return `${this.layerId}-origin`
  }
  private get originDotLayerId(): string {
    return `${this.layerId}-origin-dot`
  }
  private get labelLayerId(): string {
    return `${this.layerId}-label`
  }
  /** The dots the rings are drawn with, placed on screen (`_placeDots`). */
  private get dotsSourceId(): string {
    return `${this.layerId}-dots`
  }
  /** Each ring's distance, at the top of the ring (layer and its point source). */
  private get distanceLayerId(): string {
    return `${this.layerId}-distances`
  }

  get buttonLabel(): string {
    return '◎'
  }
  get buttonTitle(): string {
    return 'Toggle range rings'
  }

  protected onInit(): void {
    this.setButtonActive(this.ringsVisible)
    if (this.map.isStyleLoaded()) this._initRings()
    else this.map.once('style.load', () => this._initRings())
    this.map.on('moveend', this._onMoveEnd)
  }

  override onRemove(): void {
    this.map?.off('moveend', this._onMoveEnd)
    super.onRemove()
  }

  protected handleClick(): void {
    this.ringsVisible = !this.ringsVisible
    this.setButtonActive(this.ringsVisible)
    this.persistVisible(this.ringsVisible)
    // Honour the toggle, but rings still only show if an origin resolves.
    this._applyVisibility()
  }

  /**
   * Re-centre (or clear) the rings.
   *
   * The one entry point for everything about where the rings are: the geometry,
   * the crosshair marking a centre that is not the ⊙ marker, the ring label,
   * and whether any of it is shown at all.
   */
  setOrigin(origin: ResolvedRingOrigin | null): void {
    // The origin is recomputed on every SDR Manager poll, so most calls carry the
    // same point as the last: rebuilding 5 × 721-point rings every 15 seconds
    // for no visible change is work the map does not need.
    if (this._sameOrigin(origin)) return
    this.origin = origin
    if (!this.map) return
    const ringsSource = this.map.getSource(this.layerId) as maplibregl.GeoJSONSource | undefined
    if (ringsSource) ringsSource.setData(this._buildRings())
    this._placeDots()
    const originSource = this.map.getSource(this.originLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    if (originSource) originSource.setData(this._buildOriginPoint())
    const distanceSource = this.map.getSource(this.distanceLayerId) as
      | maplibregl.GeoJSONSource
      | undefined
    if (distanceSource) distanceSource.setData(this._buildRingTops())
    this._applyLabel()
    this._applyVisibility()
  }

  /** Build the source data + layers for this map's style. Re-run on style reload. */
  _initRings(): void {
    // Faint white disappears on the light and colour basemaps, so there the
    // rings take the same black as the satellite ground track. Read here
    // because a palette change reloads the style and re-runs this method.
    const brightBasemap = isBrightBasemap()
    // Black vanishes on the near-black NIGHT basemap, so there the rings and
    // their centre mark turn red like the coordinate grid's lines, a step
    // brighter (NIGHT_STROKE), and dotted like the grid. Their labels take the
    // grid labels' ink, which the NIGHT layer turns bright red.
    // Black is as hard to see on MINT, so there everything takes its green.
    const theme = currentMapTheme()
    const mintInk = theme === 'mint' ? overlayAccentColor() : null
    const themeStroke = theme === 'night' ? RangeRingsControlBase.NIGHT_STROKE : mintInk
    const themeLabelInk = theme === 'night' ? GRID_LABEL_COLORS.night : mintInk
    const stroke =
      themeStroke ?? (brightBasemap ? overlayAccentColor() : RangeRingsControlBase.DARK_STROKE)
    for (const id of [
      this.distanceLayerId,
      this.labelLayerId,
      this.originDotLayerId,
      this.originLayerId,
      this.layerId,
    ]) {
      if (this.map.getLayer(id)) this.map.removeLayer(id)
    }
    for (const id of [this.distanceLayerId, this.originLayerId, this.dotsSourceId, this.layerId]) {
      if (this.map.getSource(id)) this.map.removeSource(id)
    }

    this.map.addSource(this.layerId, { type: 'geojson', data: this._buildRings() })
    // The rings' own lines are not drawn: they carry the origin's name (the
    // label layer below). The dots are points this control places itself,
    // DOT_SPACING_PX apart on screen. MapLibre's own dotting could not keep an
    // even gap: a dashed line blended two zoom levels' patterns when zoomed out
    // (dots overlapped), and icons along the line restarted their spacing in
    // every tile (gaps and doubled dots at tile edges).
    this.map.addSource(this.dotsSourceId, { type: 'geojson', data: this._buildDots() })
    this.map.addLayer({
      id: this.layerId,
      type: 'circle',
      source: this.dotsSourceId,
      layout: { visibility: 'none' },
      paint: {
        'circle-radius': RangeRingsControlBase.DOT_DIAMETER_PX / 2,
        'circle-color': stroke,
        'circle-pitch-alignment': 'viewport',
      },
    })

    this.map.addSource(this.originLayerId, { type: 'geojson', data: this._buildOriginPoint() })
    // A centre that is not your own ⊙ needs a mark of its own, or the rings
    // read as floating: the crosshair is what gives them a middle.
    this.map.addLayer({
      id: this.originLayerId,
      type: 'circle',
      source: this.originLayerId,
      layout: { visibility: 'none' },
      paint: {
        'circle-radius': 5,
        'circle-color': 'rgba(0,0,0,0)',
        'circle-stroke-color': stroke,
        'circle-stroke-width': 1.2,
      },
    })
    this.map.addLayer({
      id: this.originDotLayerId,
      type: 'circle',
      source: this.originLayerId,
      layout: { visibility: 'none' },
      paint: { 'circle-radius': 1.6, 'circle-color': stroke },
    })

    // The origin's name rides the outermost ring only — on every ring it would
    // repeat the same fact five times. `symbol-spacing` is screen distance between
    // placements along that ring, and it has to stay well under the ring's
    // on-screen circumference or the single placement lands off-view and the
    // label is invisible — which is exactly what a large spacing did here.
    this.map.addLayer({
      id: this.labelLayerId,
      type: 'symbol',
      source: this.layerId,
      filter: ['==', ['get', 'dist'], RING_DISTANCES_NM[RING_DISTANCES_NM.length - 1]],
      layout: {
        visibility: 'none',
        'symbol-placement': 'line',
        'text-font': ['Noto Sans Regular'],
        'text-field': '',
        'text-size': 10,
        'text-letter-spacing': 0.16,
        'text-max-angle': 45,
        'symbol-spacing': 500,
        'text-offset': [0, -0.9],
      },
      paint: {
        'text-color':
          themeLabelInk ??
          (brightBasemap ? '#000000' : RangeRingsControlBase.DARK_MAP_DISTANCE_INK),
        'text-halo-color': brightBasemap ? '#ffffff' : '#000000',
        // No halo on the dark map: a black halo round black text only smudges it.
        'text-halo-width': brightBasemap ? 1 : 0,
      },
    })

    // Each ring's distance ("50 NM") once, just above the top of the ring.
    // Point labels sit in the viewport plane, so the text is always upright
    // and level whatever the zoom, pitch or bearing; labels placed along the
    // ring line flipped over as the ring's direction swung past vertical.
    // Allowed to overlap and kept out of collision detection so a label is
    // never dropped near the edge of view and never knocks out a basemap name.
    const distanceInk =
      themeLabelInk ??
      (brightBasemap
        ? RangeRingsControlBase.LIGHT_MAP_DISTANCE_INK
        : RangeRingsControlBase.DARK_MAP_DISTANCE_INK)
    this.map.addSource(this.distanceLayerId, { type: 'geojson', data: this._buildRingTops() })
    this.map.addLayer({
      id: this.distanceLayerId,
      type: 'symbol',
      source: this.distanceLayerId,
      layout: {
        visibility: 'none',
        'symbol-placement': 'point',
        'text-field': ['concat', ['to-string', ['get', 'dist']], ' NM'],
        // Regular: Bold read too heavy beside the dotted rings.
        'text-font': ['Noto Sans Regular'],
        'text-size': 9,
        'text-letter-spacing': 0.1,
        'text-anchor': 'bottom',
        'text-offset': [0, -0.5],
        'text-rotation-alignment': 'viewport',
        'text-pitch-alignment': 'viewport',
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: {
        'text-color': distanceInk,
      },
    })

    this._applyLabel()
    this._applyVisibility()
  }

  private _sameOrigin(next: ResolvedRingOrigin | null): boolean {
    const current = this.origin
    if (current === null || next === null) return current === next
    return (
      current.longitude === next.longitude &&
      current.latitude === next.latitude &&
      current.label === next.label &&
      current.kind === next.kind &&
      current.degraded === next.degraded
    )
  }

  private _buildRings(): GeoJSON.FeatureCollection {
    if (!this.origin) return { type: 'FeatureCollection', features: [] }
    return buildRingsGeoJSON(this.origin.longitude, this.origin.latitude)
  }

  /** Re-place the dots for the current view (after a move, or a new origin). */
  private _placeDots(): void {
    const dotsSource = this.map?.getSource(this.dotsSourceId) as
      | maplibregl.GeoJSONSource
      | undefined
    if (dotsSource) dotsSource.setData(this._buildDots())
  }

  /**
   * The ring dots for the current view: each ring walked on screen, a dot every
   * DOT_SPACING_PX, carried across vertices so the gap never restarts. Only the
   * stretches within a margin of the view are kept, so a ring thousands of
   * pixels round at a close zoom costs only what is on screen.
   */
  private _buildDots(): GeoJSON.FeatureCollection {
    const features: GeoJSON.Feature[] = []
    if (!this.origin) return { type: 'FeatureCollection', features }
    const canvas = this.map.getCanvas()
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const margin = Math.max(width, height) / 2
    const spacing = RangeRingsControlBase.DOT_SPACING_PX
    for (const ring of this._buildRings().features) {
      const coordinates = (ring.geometry as GeoJSON.LineString).coordinates
      const points = coordinates.map(([longitude, latitude]) =>
        this.map.project([longitude!, latitude!]),
      )
      // Distance still to travel before the next dot; carried between segments.
      let untilNextDot = 0
      for (let index = 1; index < points.length; index++) {
        const start = points[index - 1]!
        const end = points[index]!
        const segmentLength = Math.hypot(end.x - start.x, end.y - start.y)
        const visible =
          Math.max(start.x, end.x) >= -margin &&
          Math.min(start.x, end.x) <= width + margin &&
          Math.max(start.y, end.y) >= -margin &&
          Math.min(start.y, end.y) <= height + margin
        let travelled = untilNextDot
        while (travelled <= segmentLength) {
          if (visible) {
            const fraction = segmentLength === 0 ? 0 : travelled / segmentLength
            const dot = this.map.unproject([
              start.x + (end.x - start.x) * fraction,
              start.y + (end.y - start.y) * fraction,
            ])
            features.push({
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [dot.lng, dot.lat] },
              properties: {},
            })
          }
          travelled += spacing
        }
        untilNextDot = travelled - segmentLength
      }
    }
    return { type: 'FeatureCollection', features }
  }

  private _buildRingTops(): GeoJSON.FeatureCollection {
    if (!this.origin) return { type: 'FeatureCollection', features: [] }
    return buildRingTopsGeoJSON(this.origin.longitude, this.origin.latitude)
  }

  private _buildOriginPoint(): GeoJSON.FeatureCollection {
    if (!this.origin) return { type: 'FeatureCollection', features: [] }
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [this.origin.longitude, this.origin.latitude] },
          properties: {},
        },
      ],
    }
  }

  /**
   * Name the origin along the outer ring, flagging a position that has gone
   * stale. The distance is not repeated here: every ring carries its own.
   */
  private _applyLabel(): void {
    if (!this.map?.getLayer(this.labelLayerId)) return
    const origin = this.origin
    const text = origin ? `${origin.label}${origin.degraded ? ' · OFFLINE' : ''}` : ''
    this.map.setLayoutProperty(this.labelLayerId, 'text-field', text)
  }

  /** Single source of truth for what is shown. */
  private _applyVisibility(): void {
    if (!this.map?.getLayer(this.layerId)) return
    const ringsOn = this.ringsVisible && this.origin !== null
    this.map.setLayoutProperty(this.layerId, 'visibility', ringsOn ? 'visible' : 'none')
    // Distances go with the rings themselves, your own position included.
    if (this.map.getLayer(this.distanceLayerId)) {
      this.map.setLayoutProperty(this.distanceLayerId, 'visibility', ringsOn ? 'visible' : 'none')
    }
    // The ⊙ marker already marks your own position, so the crosshair and the
    // label are for the cases where the centre is somewhere else — showing them
    // on top of ⊙ would be noise, and its own name written twice.
    const originMarksOn = ringsOn && this.origin?.kind !== 'user'
    for (const id of [this.originLayerId, this.originDotLayerId, this.labelLayerId]) {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', originMarksOn ? 'visible' : 'none')
      }
    }
  }
}
