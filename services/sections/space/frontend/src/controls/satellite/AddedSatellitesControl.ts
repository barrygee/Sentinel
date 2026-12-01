import type * as maplibregl from 'maplibre-gl'
import { SentinelControlBase } from '@sentinel/map-kit/sentinel-control-base/SentinelControlBase'
import { isBrightBasemap } from '@sentinel/map-kit/utils/mapTheme'
import type { MapSatellite } from '../../composables/useMapSatellites'
import { createSatelliteIcon } from './satelliteSprites'

/** Callbacks the flat map hands the control. */
export interface AddedSatellitesCallbacks {
  /** The pointer moved onto an added satellite (its NORAD id) or off every one (null). */
  onHover: (noradId: string | null) => void
  /** An added satellite was clicked: make it the selected one. */
  onSelect: (noradId: string, name: string) => void
}

export const ADDED_SATELLITES_SOURCE = 'space-added-satellites'
export const ADDED_TRACK_SOURCE = 'space-added-track'
export const ADDED_ICON_LAYER = 'space-added-satellite-icon'
export const ADDED_LABEL_LAYER = 'space-added-satellite-label'
const ADDED_ICON_SPRITE = 'space-added-satellite-sprite'

/**
 * The added satellite's orbits, styled like the selected one's
 * (SatelliteControl's `iss-track-orbit*`): the previous orbit dotted and
 * quiet, the current one strong, then each upcoming one fainter.
 */
const TRACK_LAYERS: ReadonlyArray<{ id: string; orbit: string; opacity: number; dotted: boolean }> =
  [
    { id: 'space-added-track-orbit0', orbit: 'orbit0', opacity: 0.35, dotted: true },
    { id: 'space-added-track-orbit1', orbit: 'orbit1', opacity: 0.8, dotted: false },
    { id: 'space-added-track-orbit2', orbit: 'orbit2', opacity: 0.55, dotted: false },
    { id: 'space-added-track-orbit3', orbit: 'orbit3', opacity: 0.3, dotted: false },
  ]

/** Drawn under the selected satellite's track, so it always sits on top. */
const SELECTED_TRACK_LAYER = 'iss-track-orbit0'

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/**
 * The satellites added to the flat map besides the selected one (which
 * SatelliteControl draws): a dimmer marker and name for each, and the ground
 * track of whichever one owns the track (the one the pointer is over).
 *
 * The flat map's view pushes the satellites and the track owner in with
 * {@link update}; this control only draws them and reports pointer hovers and
 * clicks. It has no button: Space's side rail replaces the map's controls.
 */
export class AddedSatellitesControl extends SentinelControlBase {
  private satellites: readonly MapSatellite[] = []
  private trackOwnerNoradId: string | null = null
  private trackVisible = true
  private hoveredNoradId: string | null = null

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
    // are added once here rather than every time the layers are rebuilt.
    this.map.on('mousemove', ADDED_ICON_LAYER, this.onPointerMove)
    this.map.on('mouseleave', ADDED_ICON_LAYER, this.onPointerLeave)
    this.map.on('click', ADDED_ICON_LAYER, this.onClick)
  }

  onRemove(): void {
    this.map.off('mousemove', ADDED_ICON_LAYER, this.onPointerMove)
    this.map.off('mouseleave', ADDED_ICON_LAYER, this.onPointerLeave)
    this.map.off('click', ADDED_ICON_LAYER, this.onClick)
    if (this.hoveredNoradId) this.callbacks.onHover(null)
    this.hoveredNoradId = null
    super.onRemove()
  }

  /**
   * Draws these satellites and the track owner's ground track.
   *
   * @param satellites every satellite drawn; the selected one (`active`) is
   *   SatelliteControl's to draw, so it is skipped here.
   * @param trackOwnerNoradId the one satellite whose track shows (hovered, else selected).
   * @param trackVisible the Space rail's GROUND TRACK switch.
   */
  update(
    satellites: readonly MapSatellite[],
    trackOwnerNoradId: string | null,
    trackVisible: boolean,
  ): void {
    this.satellites = satellites.filter((satellite) => !satellite.active)
    this.trackOwnerNoradId = trackOwnerNoradId
    this.trackVisible = trackVisible
    this.render()
  }

  /** Builds (or, after a basemap reload, rebuilds) the sources and layers. */
  initLayers(): void {
    const map = this.map
    for (const id of [
      ADDED_LABEL_LAYER,
      ADDED_ICON_LAYER,
      ...TRACK_LAYERS.map((each) => each.id),
    ]) {
      if (map.getLayer(id)) map.removeLayer(id)
    }
    for (const id of [ADDED_SATELLITES_SOURCE, ADDED_TRACK_SOURCE]) {
      if (map.getSource(id)) map.removeSource(id)
    }
    if (map.hasImage(ADDED_ICON_SPRITE)) map.removeImage(ADDED_ICON_SPRITE)
    map.addImage(ADDED_ICON_SPRITE, createSatelliteIcon(), { pixelRatio: 2, sdf: false })

    map.addSource(ADDED_SATELLITES_SOURCE, { type: 'geojson', data: EMPTY })
    map.addSource(ADDED_TRACK_SOURCE, { type: 'geojson', data: EMPTY })

    // Ink that reads on the basemap: white on the dark map, near-black on the light one.
    const ink = isBrightBasemap() ? '#10131d' : '#ffffff'
    const halo = isBrightBasemap() ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)'
    const beforeId = map.getLayer(SELECTED_TRACK_LAYER) ? SELECTED_TRACK_LAYER : undefined

    for (const layer of TRACK_LAYERS) {
      map.addLayer(
        {
          id: layer.id,
          type: 'line',
          source: ADDED_TRACK_SOURCE,
          filter: ['==', ['get', 'track'], layer.orbit],
          layout: { visibility: 'none' },
          paint: {
            'line-color': ink,
            'line-width': 1.5,
            'line-opacity': layer.opacity,
            ...(layer.dotted ? { 'line-dasharray': [1, 2] } : {}),
          },
        },
        beforeId,
      )
    }
    map.addLayer(
      {
        id: ADDED_ICON_LAYER,
        type: 'symbol',
        source: ADDED_SATELLITES_SOURCE,
        layout: {
          'icon-image': ADDED_ICON_SPRITE,
          'icon-size': 0.6,
          'icon-rotate': ['get', 'trackDeg'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: { 'icon-opacity': 0.8 },
      },
      beforeId,
    )
    map.addLayer(
      {
        id: ADDED_LABEL_LAYER,
        type: 'symbol',
        source: ADDED_SATELLITES_SOURCE,
        layout: {
          'text-field': ['upcase', ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-letter-spacing': 0.08,
          'text-anchor': 'left',
          'text-offset': [1.1, 0],
          // A crowded map drops overlapping names before it drops markers.
          'text-optional': true,
        },
        paint: {
          'text-color': ink,
          'text-opacity': 0.85,
          'text-halo-color': halo,
          'text-halo-width': 1.2,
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
    if (!points || !track) return

    points.setData({
      type: 'FeatureCollection',
      features: this.satellites.map((satellite) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [satellite.lon, satellite.lat] },
        properties: {
          noradId: satellite.noradId,
          name: satellite.name,
          trackDeg: satellite.trackDeg ?? 0,
        },
      })),
    })

    // The selected satellite's track is SatelliteControl's; this one only
    // draws an added satellite's, while it owns the track.
    const owner = this.satellites.find((satellite) => satellite.noradId === this.trackOwnerNoradId)
    track.setData(owner ? owner.groundTrack : EMPTY)
    const visibility = owner && this.trackVisible ? 'visible' : 'none'
    for (const layer of TRACK_LAYERS) map.setLayoutProperty(layer.id, 'visibility', visibility)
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
