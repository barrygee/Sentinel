import type * as maplibregl from 'maplibre-gl'
import { watch, type WatchStopHandle } from 'vue'
import { currentMapTheme, isBrightBasemap } from '@sentinel/map-kit/utils/mapTheme'
import type { AprsStation, useCommsStore } from '../../stores/comms'
import {
  latestRoutes,
  placedRelays,
  routeLegs,
  transmitterPosition,
  type RoutePoint,
} from '../../utils/aprsRoutes'
import { APRS_ACCENT_COLOR } from '../../constants/aprs'

type CommsStore = ReturnType<typeof useCommsStore>

const SOURCE_ID = 'comms-aprs-route'
const CASING_LAYER_ID = `${SOURCE_ID}-casing`
const LINE_LAYER_ID = `${SOURCE_ID}-line`
const INFERRED_LAYER_ID = `${SOURCE_ID}-inferred`
const RELAY_LAYER_ID = `${SOURCE_ID}-relays`
const LABEL_LAYER_ID = `${SOURCE_ID}-labels`

/** Bottom to top. */
const LAYER_IDS = [
  CASING_LAYER_ID,
  LINE_LAYER_ID,
  INFERRED_LAYER_ID,
  RELAY_LAYER_ID,
  LABEL_LAYER_ID,
]

const LINE_WIDTH_PX = 2
/** The casing shows this far either side of the line, to lift it off roads and borders. */
const CASING_EDGE_PX = 1.5

/**
 * Draws the route the selected APRS station's latest packet took to the receiver:
 * station, each digipeater, receiver. Solid lines are radio hops; dashed ones
 * pass over a relay whose position isn't known, or come from a gateway.
 *
 * "Selected" is the row open in the FILTER pane, which is also what a click on a
 * map label opens. The pane's ROUTE section says the same in words, so nothing
 * here is the only place to learn it. It has no button: the layers are empty
 * until a station is selected.
 */
export class AprsRouteLayers {
  private map: maplibregl.Map | null = null
  private stopWatching: WatchStopHandle | null = null

  constructor(private readonly commsStore: CommsStore) {}

  /** Follow the selected station on this map. Draws once `initLayers` has run. */
  onAdd(map: maplibregl.Map): void {
    this.map = map
    this.stopWatching = watch(
      () => [
        this.commsStore.searchExpandedCallsign,
        this.commsStore.aprsShownStations,
        this.commsStore.aprsLayerVisible,
        this.commsStore.aprsReceiverPosition,
      ],
      () => this.redraw(),
    )
  }

  /** Stop following. The layers go with the map. */
  onRemove(): void {
    this.stopWatching?.()
    this.stopWatching = null
    this.map = null
  }

  /** Add the source and layers. Run on every style load, which drops them and may change the ink. */
  initLayers(): void {
    const map = this.map
    if (!map) return
    for (const id of LAYER_IDS) if (map.getLayer(id)) map.removeLayer(id)
    if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID)

    const ink = isBrightBasemap() ? '#000000' : APRS_ACCENT_COLOR
    const casing = isBrightBasemap() ? '#ffffff' : '#000000'
    map.addSource(SOURCE_ID, { type: 'geojson', data: this.buildFeatures() })
    map.addLayer({
      id: CASING_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      filter: ['==', ['get', 'part'], 'leg'],
      layout: { 'line-cap': 'round' },
      paint: {
        'line-color': casing,
        'line-width': LINE_WIDTH_PX + 2 * CASING_EDGE_PX,
        // On the black NIGHT ground a black casing has nothing to add.
        'line-opacity': currentMapTheme() === 'night' ? 0 : 0.55,
      },
    })
    map.addLayer({
      id: LINE_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      filter: ['all', ['==', ['get', 'part'], 'leg'], ['!', ['get', 'inferred']]],
      layout: { 'line-cap': 'round' },
      paint: { 'line-color': ink, 'line-width': LINE_WIDTH_PX },
    })
    // A layer of its own: MapLibre can't choose a dash pattern per feature.
    map.addLayer({
      id: INFERRED_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      filter: ['all', ['==', ['get', 'part'], 'leg'], ['get', 'inferred']],
      paint: { 'line-color': ink, 'line-width': LINE_WIDTH_PX, 'line-dasharray': [3, 3] },
    })
    map.addLayer({
      id: RELAY_LAYER_ID,
      type: 'circle',
      source: SOURCE_ID,
      filter: ['==', ['get', 'part'], 'relay'],
      paint: {
        'circle-radius': 5,
        'circle-color': casing,
        'circle-stroke-color': ink,
        'circle-stroke-width': LINE_WIDTH_PX,
      },
    })
    map.addLayer({
      id: LABEL_LAYER_ID,
      type: 'symbol',
      source: SOURCE_ID,
      filter: ['all', ['==', ['get', 'part'], 'relay'], ['get', 'named']],
      layout: {
        'text-field': ['get', 'callsign'],
        'text-font': ['Barlow Condensed Medium'],
        'text-size': 14,
        'text-letter-spacing': 0.08,
        'text-anchor': 'top',
        'text-offset': [0, 0.8],
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: { 'text-color': ink, 'text-halo-color': casing, 'text-halo-width': 1 },
    })
  }

  private redraw(): void {
    const source = this.map?.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined
    source?.setData(this.buildFeatures())
  }

  /** The selected entry, while the APRS layer is showing it. */
  private selectedEntry(): AprsStation | undefined {
    if (!this.commsStore.aprsLayerVisible) return undefined
    return this.commsStore.aprsShownStations.find(
      (entry) => entry.callsign === this.commsStore.searchExpandedCallsign,
    )
  }

  private buildFeatures(): GeoJSON.FeatureCollection {
    const entry = this.selectedEntry()
    const features: GeoJSON.Feature[] = []
    if (!entry) return { type: 'FeatureCollection', features }
    const origin = transmitterPosition(entry, this.commsStore.aprsStations)
    const receiver = this.commsStore.aprsReceiverPosition
    const routes = latestRoutes(entry.routes)
    for (const leg of routes.flatMap((route) => routeLegs(route, origin, receiver))) {
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [leg.from, leg.to] },
        properties: { part: 'leg', inferred: leg.inferred },
      })
    }
    // Routes can share a digipeater: one mark each.
    const relays = new Map<string, RoutePoint>(
      routes.flatMap(placedRelays).map(({ callsign, position }) => [callsign, position]),
    )
    const labelled = new Set(this.commsStore.aprsShownStations.map((station) => station.callsign))
    for (const [callsign, position] of relays) {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: position },
        // A digipeater heard lately has its own station label already.
        properties: { part: 'relay', callsign, named: !labelled.has(callsign) },
      })
    }
    return { type: 'FeatureCollection', features }
  }
}
