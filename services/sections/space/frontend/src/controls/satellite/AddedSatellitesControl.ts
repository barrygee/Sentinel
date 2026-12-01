import { FADING_ORBITS, trackFadeGradient } from './trackFade'
import type * as maplibregl from 'maplibre-gl'
import { SentinelControlBase } from '@sentinel/map-kit/sentinel-control-base/SentinelControlBase'
import { isBrightBasemap } from '@sentinel/map-kit/utils/mapTheme'
import type { MapSatellite } from '../../composables/useMapSatellites'
import { SatelliteLabel } from './SatelliteLabel'
import { buildFootprintFeatures, createSatBracket, createSatelliteIcon } from './satelliteSprites'

/** Callbacks the flat map hands the control. */
export interface AddedSatellitesCallbacks {
  /** The pointer moved onto an added satellite (its NORAD id) or off every one (null). */
  onHover: (noradId: string | null) => void
  /** An added satellite was clicked: make it the selected one. */
  onSelect: (noradId: string, name: string) => void
}

export const ADDED_SATELLITES_SOURCE = 'space-added-satellites'
export const ADDED_TRACK_SOURCE = 'space-added-track'
export const ADDED_FOOTPRINT_SOURCE = 'space-added-footprint'
export const ADDED_ICON_LAYER = 'space-added-satellite-icon'
export const ADDED_BRACKET_LAYER = 'space-added-satellite-bracket'
export const ADDED_FOOTPRINT_FILL_LAYER = 'space-added-footprint-fill'
export const ADDED_FOOTPRINT_LINE_LAYER = 'space-added-footprint-line'
const ADDED_ICON_SPRITE = 'space-added-satellite-sprite'
const ADDED_BRACKET_SPRITE = 'space-added-bracket-sprite'
const ADDED_BRACKET_HOVER_SPRITE = 'space-added-bracket-hover-sprite'

/**
 * The bracket's ink: black at rest, white under the pointer. The selected
 * satellite's (SatelliteControl's) is the accent green, so the three read apart.
 */
const BRACKET_COLOUR = '#000000'
const BRACKET_HOVER_COLOUR = '#ffffff'

/**
 * The added satellite's orbits, styled like the selected one's
 * (SatelliteControl's `iss-track-orbit*`): the previous orbit dotted and
 * quiet, then the orbits ahead fading smoothly to nothing (trackFade.ts).
 */
const FLOWN_TRACK_LAYER = { id: 'space-added-track-orbit0', orbit: 'orbit0', opacity: 0.35 }
const FADING_TRACK_LAYERS = FADING_ORBITS.map((orbit) => ({
  id: `space-added-track-orbit${orbit}`,
  orbit,
}))
/** Every track layer's id, to show, hide or remove them together. */
const TRACK_LAYER_IDS = [FLOWN_TRACK_LAYER.id, ...FADING_TRACK_LAYERS.map((layer) => layer.id)]

/** Drawn under the selected satellite's track, so it always sits on top. */
const SELECTED_TRACK_LAYER = 'iss-track-orbit0'

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/**
 * The satellites added to the flat map besides the selected one (which
 * SatelliteControl draws), each in the selected one's design: the same icon,
 * corner-bracket box, `.iss-label` name pill and footprint. Only the box
 * differs: black, or white while the satellite owns the track (the pointer is
 * over it, on the map or in a list). The track owner's ground track shows too.
 *
 * The flat map's view pushes the satellites and the switches in with
 * {@link update}; this control only draws them and reports pointer hovers and
 * clicks. It has no button: Space's side rail replaces the map's controls.
 */
export class AddedSatellitesControl extends SentinelControlBase {
  private satellites: readonly MapSatellite[] = []
  private trackOwnerNoradId: string | null = null
  private trackVisible = true
  private footprintVisible = true
  private hoveredNoradId: string | null = null
  /** One name pill per drawn satellite, keyed by NORAD id. */
  private readonly labels = new Map<string, SatelliteLabel>()

  constructor(private readonly callbacks: AddedSatellitesCallbacks) {
    super()
  }

  get buttonLabel(): string {
    return ''
  }
  get buttonTitle(): string {
    return 'Added satellites'
  }

  protected handleClick(): void {
    // No button to click: the side rail drives this map.
  }

  protected onInit(): void {
    // The container would hold an empty button; the rail hides the map's own controls.
    this.container.hidden = true
    if (this.map.isStyleLoaded()) this.initLayers()
    else this.map.once('style.load', () => this.initLayers())
    // Layer-scoped listeners stay registered across a basemap reload, so they
    // are added once here rather than every time the layers are rebuilt. The
    // bracket is the larger target, and it covers the icon.
    this.map.on('mousemove', ADDED_BRACKET_LAYER, this.onPointerMove)
    this.map.on('mouseleave', ADDED_BRACKET_LAYER, this.onPointerLeave)
    this.map.on('click', ADDED_BRACKET_LAYER, this.onClick)
  }

  onRemove(): void {
    this.map.off('mousemove', ADDED_BRACKET_LAYER, this.onPointerMove)
    this.map.off('mouseleave', ADDED_BRACKET_LAYER, this.onPointerLeave)
    this.map.off('click', ADDED_BRACKET_LAYER, this.onClick)
    if (this.hoveredNoradId) this.callbacks.onHover(null)
    this.hoveredNoradId = null
    for (const label of this.labels.values()) label.hide()
    this.labels.clear()
    super.onRemove()
  }

  /**
   * Draws these satellites and the track owner's ground track.
   *
   * @param satellites every satellite drawn; the selected one (`active`) is
   *   SatelliteControl's to draw, so it is skipped here.
   * @param trackOwnerNoradId the one satellite whose track shows (hovered, else selected).
   * @param trackVisible the Space rail's GROUND TRACK switch.
   * @param footprintVisible the Space rail's FOOTPRINT switch.
   */
  update(
    satellites: readonly MapSatellite[],
    trackOwnerNoradId: string | null,
    trackVisible: boolean,
    footprintVisible: boolean,
  ): void {
    this.satellites = satellites.filter((satellite) => !satellite.active)
    this.trackOwnerNoradId = trackOwnerNoradId
    this.trackVisible = trackVisible
    this.footprintVisible = footprintVisible
    this.render()
  }

  /** Builds (or, after a basemap reload, rebuilds) the sources and layers. */
  initLayers(): void {
    const map = this.map
    for (const id of [
      ADDED_ICON_LAYER,
      ADDED_BRACKET_LAYER,
      ...TRACK_LAYER_IDS,
      ADDED_FOOTPRINT_LINE_LAYER,
      ADDED_FOOTPRINT_FILL_LAYER,
    ]) {
      if (map.getLayer(id)) map.removeLayer(id)
    }
    for (const id of [ADDED_SATELLITES_SOURCE, ADDED_TRACK_SOURCE, ADDED_FOOTPRINT_SOURCE]) {
      if (map.getSource(id)) map.removeSource(id)
    }
    const sprites: ReadonlyArray<[string, ImageData]> = [
      [ADDED_ICON_SPRITE, createSatelliteIcon()],
      [ADDED_BRACKET_SPRITE, createSatBracket(BRACKET_COLOUR)],
      [ADDED_BRACKET_HOVER_SPRITE, createSatBracket(BRACKET_HOVER_COLOUR)],
    ]
    for (const [name, image] of sprites) {
      if (map.hasImage(name)) map.removeImage(name)
      map.addImage(name, image, { pixelRatio: 2, sdf: false })
    }

    map.addSource(ADDED_SATELLITES_SOURCE, { type: 'geojson', data: EMPTY })
    // lineMetrics: the orbits ahead fade along their length (line-gradient).
    map.addSource(ADDED_TRACK_SOURCE, { type: 'geojson', data: EMPTY, lineMetrics: true })
    map.addSource(ADDED_FOOTPRINT_SOURCE, { type: 'geojson', data: EMPTY })

    // Ink that reads on the basemap: white on the dark map, near-black on the light one.
    const ink = isBrightBasemap() ? '#10131d' : '#ffffff'
    const beforeId = map.getLayer(SELECTED_TRACK_LAYER) ? SELECTED_TRACK_LAYER : undefined

    // The footprint in SatelliteControl's style (`iss-footprint-fill` / `iss-footprint`).
    map.addLayer(
      {
        id: ADDED_FOOTPRINT_FILL_LAYER,
        type: 'fill',
        source: ADDED_FOOTPRINT_SOURCE,
        filter: ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]],
        layout: { visibility: 'none' },
        paint: {
          'fill-color': 'rgba(0,0,0,0.22)',
          'fill-outline-color': 'rgba(0,0,0,0)',
          'fill-antialias': false,
        },
      },
      beforeId,
    )
    map.addLayer(
      {
        id: ADDED_FOOTPRINT_LINE_LAYER,
        type: 'line',
        source: ADDED_FOOTPRINT_SOURCE,
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { visibility: 'none' },
        paint: { 'line-color': '#000000', 'line-width': 1.2 },
      },
      beforeId,
    )
    map.addLayer(
      {
        id: FLOWN_TRACK_LAYER.id,
        type: 'line',
        source: ADDED_TRACK_SOURCE,
        filter: ['==', ['get', 'track'], FLOWN_TRACK_LAYER.orbit],
        layout: { visibility: 'none' },
        paint: {
          'line-color': ink,
          'line-width': 1.5,
          'line-opacity': FLOWN_TRACK_LAYER.opacity,
          'line-dasharray': [1, 2],
        },
      },
      beforeId,
    )
    for (const layer of FADING_TRACK_LAYERS) {
      map.addLayer(
        {
          id: layer.id,
          type: 'line',
          source: ADDED_TRACK_SOURCE,
          filter: ['==', ['get', 'track'], `orbit${layer.orbit}`],
          layout: { visibility: 'none' },
          paint: { 'line-width': 1.5, 'line-gradient': trackFadeGradient(ink, layer.orbit) },
        },
        beforeId,
      )
    }
    // The bracket and icon match SatelliteControl's `iss-bracket` / `iss-icon`.
    map.addLayer(
      {
        id: ADDED_BRACKET_LAYER,
        type: 'symbol',
        source: ADDED_SATELLITES_SOURCE,
        layout: {
          'icon-image': [
            'case',
            ['get', 'hovered'],
            ADDED_BRACKET_HOVER_SPRITE,
            ADDED_BRACKET_SPRITE,
          ],
          'icon-size': 0.75,
          'icon-rotation-alignment': 'viewport',
          'icon-pitch-alignment': 'viewport',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      beforeId,
    )
    map.addLayer(
      {
        id: ADDED_ICON_LAYER,
        type: 'symbol',
        source: ADDED_SATELLITES_SOURCE,
        layout: {
          'icon-image': ADDED_ICON_SPRITE,
          'icon-size': 0.75,
          'icon-rotate': ['get', 'trackDeg'],
          'icon-rotation-alignment': 'map',
          'icon-pitch-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      beforeId,
    )
    this.render()
  }

  /** Pushes the current satellites and track into the map's sources. */
  private render(): void {
    const map = this.map
    if (!map) return
    const points = map.getSource(ADDED_SATELLITES_SOURCE) as maplibregl.GeoJSONSource | undefined
    const track = map.getSource(ADDED_TRACK_SOURCE) as maplibregl.GeoJSONSource | undefined
    const footprints = map.getSource(ADDED_FOOTPRINT_SOURCE) as maplibregl.GeoJSONSource | undefined
    if (!points || !track || !footprints) return

    points.setData({
      type: 'FeatureCollection',
      features: this.satellites.map((satellite) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [satellite.lon, satellite.lat] },
        properties: {
          noradId: satellite.noradId,
          name: satellite.name,
          trackDeg: satellite.trackDeg ?? 0,
          // The track owner is the satellite under the pointer (the selected
          // one never reaches this control), so its box turns white.
          hovered: satellite.noradId === this.trackOwnerNoradId,
        },
      })),
    })

    footprints.setData({
      type: 'FeatureCollection',
      features: this.satellites.flatMap((satellite) =>
        satellite.footprint ? buildFootprintFeatures(satellite.footprint).features : [],
      ),
    })
    const footprintVisibility = this.footprintVisible ? 'visible' : 'none'
    map.setLayoutProperty(ADDED_FOOTPRINT_FILL_LAYER, 'visibility', footprintVisibility)
    map.setLayoutProperty(ADDED_FOOTPRINT_LINE_LAYER, 'visibility', footprintVisibility)

    this.renderLabels()

    // The selected satellite's track is SatelliteControl's; this one only
    // draws an added satellite's, while it owns the track.
    const owner = this.satellites.find((satellite) => satellite.noradId === this.trackOwnerNoradId)
    track.setData(owner ? owner.groundTrack : EMPTY)
    const visibility = owner && this.trackVisible ? 'visible' : 'none'
    for (const id of TRACK_LAYER_IDS) map.setLayoutProperty(id, 'visibility', visibility)
  }

  /** Puts a name pill beside each satellite and drops the pills of those gone. */
  private renderLabels(): void {
    const drawnIds = new Set(this.satellites.map((satellite) => satellite.noradId))
    for (const [noradId, label] of this.labels) {
      if (drawnIds.has(noradId)) continue
      label.hide()
      this.labels.delete(noradId)
    }
    for (const satellite of this.satellites) {
      let label = this.labels.get(satellite.noradId)
      if (!label) {
        label = new SatelliteLabel(() => this.map)
        this.labels.set(satellite.noradId, label)
      }
      label.show(satellite.lon, satellite.lat, satellite.name)
    }
  }

  private readonly onPointerMove = (event: maplibregl.MapLayerMouseEvent): void => {
    const noradId = event.features?.[0]?.properties?.noradId as string | undefined
    this.map.getCanvas().style.cursor = 'pointer'
    if (!noradId || noradId === this.hoveredNoradId) return
    this.hoveredNoradId = noradId
    this.callbacks.onHover(noradId)
  }

  private readonly onPointerLeave = (): void => {
    this.map.getCanvas().style.cursor = ''
    if (this.hoveredNoradId === null) return
    this.hoveredNoradId = null
    this.callbacks.onHover(null)
  }

  private readonly onClick = (event: maplibregl.MapLayerMouseEvent): void => {
    const properties = event.features?.[0]?.properties
    const noradId = properties?.noradId as string | undefined
    if (!noradId) return
    this.callbacks.onSelect(noradId, (properties?.name as string | undefined) ?? noradId)
  }
}
