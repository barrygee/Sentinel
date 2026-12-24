import { defineStore } from 'pinia'
import { usePersistedObject } from '@sentinel/shell-api/stores/_persist'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Base-map layer toggles that are shared by every domain map (Air, Comms,
 * Space). These describe the underlying MapLibre style rather than any one
 * domain's data, so the operator sets them once and every map agrees — turning
 * roads on in Comms turns them on in Air too.
 */
export interface BasemapLayerStates {
  /** Road lines, road names and road refs from the base style. */
  roads: boolean
  /** Place-name labels (country/state/city/town/village/suburb + water names). */
  names: boolean
  /** Country and state boundary lines. */
  borders: boolean
}

const LS_KEY = 'sentinel_basemapLayers'

/** Roads, location names and borders show by default so a new install's maps
 *  are readable straight away. */
const DEFAULTS: BasemapLayerStates = {
  roads: true,
  names: true,
  borders: true,
}

/** Pre-unification localStorage key holding the Air map's overlay states, which
 *  is where the shared `roads`/`names` flags used to live. */
const LEGACY_AIR_OVERLAYS_KEY = 'overlayStates'

/**
 * Seed the shared flags from the Air map's old per-domain overlay state the
 * first time this store is read, so an existing user's roads/place-names choice
 * survives the move to a shared store. (Space's separate `names` flag is
 * deliberately not consulted — with one shared value there can be only one
 * winner, and Air is the map where both flags existed.)
 */
function seedFromLegacyAirOverlays(): Partial<BasemapLayerStates> {
  try {
    const raw = localStorage.getItem(LEGACY_AIR_OVERLAYS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const legacy = parsed as Partial<BasemapLayerStates>
    const seeded: Partial<BasemapLayerStates> = {}
    if (typeof legacy.roads === 'boolean') seeded.roads = legacy.roads
    if (typeof legacy.names === 'boolean') seeded.names = legacy.names
    return seeded
  } catch {
    return {}
  }
}

/**
 * Cross-domain base-map layer store. Held separately from the per-domain stores
 * (`air`, `space`, `comms`) precisely because its state is not domain-specific.
 */
export const useBasemapStore = defineStore('basemap', () => {
  const layers = usePersistedObject<BasemapLayerStates>(LS_KEY, {
    ...DEFAULTS,
    ...seedFromLegacyAirOverlays(),
  })

  /** Set one base-map layer's visibility (persisted for every map). */
  function setLayer(key: keyof BasemapLayerStates, visible: boolean): void {
    layers.value[key] = visible
    // Mirror to `app.mapLayers` so the app-config JSON follows the UI.
    void persistLayers()
  }

  /**
   * Write the base-map layers to the config database (`app.mapLayers`). Only
   * the known layers are sent, so a flag left in localStorage by a removed
   * layer (terrain) never goes back to the server.
   */
  function persistLayers(): Promise<void> {
    const knownLayers = Object.fromEntries(
      (Object.keys(DEFAULTS) as (keyof BasemapLayerStates)[]).map((layerKey) => [
        layerKey,
        layers.value[layerKey],
      ]),
    )
    return settingsApi.put('app', 'mapLayers', knownLayers)
  }

  /**
   * Adopt `app.mapLayers` from the config database (startup, or after the
   * app-config JSON is uploaded). Only boolean values for known layers apply.
   */
  function hydrateLayers(remote: unknown): void {
    if (!remote || typeof remote !== 'object' || Array.isArray(remote)) return
    const candidate = remote as Partial<Record<keyof BasemapLayerStates, unknown>>
    for (const layerKey of Object.keys(DEFAULTS) as (keyof BasemapLayerStates)[]) {
      const value = candidate[layerKey]
      if (typeof value === 'boolean') layers.value[layerKey] = value
    }
  }

  return { layers, setLayer, persistLayers, hydrateLayers }
})

export type BasemapStore = ReturnType<typeof useBasemapStore>
