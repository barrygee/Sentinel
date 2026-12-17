import { computed, type ComputedRef } from 'vue'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'

/**
 * Where a section stands on map tiles:
 * - `checking`: the first offline-maps status request hasn't finished, so
 *   nothing is known yet;
 * - `missing`: the status says no basemap exists (no downloaded area, no base
 *   archive);
 * - `available`: tiles exist, or the status couldn't be read — a failed
 *   request must never keep a map hidden.
 */
export type MapTilesState = 'checking' | 'missing' | 'available'

/** The section maps' tile state, from the shared offline-maps store. */
export function useMapTilesState(): ComputedRef<MapTilesState> {
  const offlineMapsStore = useOfflineMapsStore()
  return computed(() => {
    if (offlineMapsStore.basemapAvailable === false) return 'missing'
    if (offlineMapsStore.basemapAvailable === null && !offlineMapsStore.statusChecked) {
      return 'checking'
    }
    return 'available'
  })
}
