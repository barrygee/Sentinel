import type { Map as MapLibreMap } from 'maplibre-gl'
import { watch, type WatchStopHandle } from 'vue'
import type { useSeaStore } from '../../stores/sea'
import { creditsForSources, SEA_DATA_CREDITS, type SeaDataCredit } from './seaDataCredits'

type SeaStore = ReturnType<typeof useSeaStore>

/** Map source / layer id that carries one credit. */
export function creditSourceId(credit: SeaDataCredit): string {
  return `sea-data-credit-${credit.id}`
}

/**
 * Puts the Open Waters ship-data credits on the Sea map's own credit line,
 * while Sea is online. Off grid the map credits nothing for ships.
 *
 * MapLibre's attribution control lists the `attribution` of every source a
 * visible layer uses, so each credit is an empty GeoJSON source with one
 * empty layer, shown only while a vessel on screen came from that source. The
 * credit then behaves exactly like the basemap's (shown on load, hidden on the
 * first move, see `hideMapCreditOnFirstMove`), and the full list stays in the
 * "Map data credits" footnote in Settings.
 */
export class SeaDataCreditLayer {
  private readonly _map: MapLibreMap
  private readonly _seaStore: SeaStore
  private _shownIds = new Set<string>()
  private _stopWatching: WatchStopHandle | null = null

  constructor(map: MapLibreMap, seaStore: SeaStore) {
    this._map = map
    this._seaStore = seaStore
    this.initLayers()
    this._stopWatching = watch(
      // Joined, so a vessel update that leaves the credits as they were
      // doesn't touch the map.
      () => this._creditIdsInView().join(','),
      (joinedIds) => this._show(joinedIds ? joinedIds.split(',') : []),
      { immediate: true },
    )
  }

  /** (Re)create the credit sources and layers; a style reload drops them. */
  initLayers(): void {
    for (const credit of Object.values(SEA_DATA_CREDITS)) {
      const id = creditSourceId(credit)
      if (!this._map.getSource(id)) {
        this._map.addSource(id, {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
          attribution: credit.attribution,
        })
      }
      if (!this._map.getLayer(id)) {
        this._map.addLayer({
          id,
          type: 'circle',
          source: id,
          layout: { visibility: this._shownIds.has(credit.id) ? 'visible' : 'none' },
        })
      }
    }
  }

  /** Stop following the store. The map's style goes with the map. */
  remove(): void {
    this._stopWatching?.()
    this._stopWatching = null
  }

  /**
   * Ids of the credits the vessels on screen call for. None off grid, where
   * every ship comes from the operator's own radio, and none while the
   * vessels are hidden.
   */
  private _creditIdsInView(): string[] {
    if (this._seaStore.feed.mode !== 'online') return []
    if (!this._seaStore.overlayStates.vessels) return []
    return creditsForSources(this._seaStore.vessels.map((vessel) => vessel.source)).map(
      (credit) => credit.id,
    )
  }

  private _show(ids: readonly string[]): void {
    this._shownIds = new Set(ids)
    for (const credit of Object.values(SEA_DATA_CREDITS)) {
      const layerId = creditSourceId(credit)
      if (!this._map.getLayer(layerId)) continue
      this._map.setLayoutProperty(
        layerId,
        'visibility',
        this._shownIds.has(credit.id) ? 'visible' : 'none',
      )
    }
  }
}
