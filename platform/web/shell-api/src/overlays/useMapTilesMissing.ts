import { computed, type ComputedRef } from 'vue'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'

/**
 * Whether the maps have no tiles at all: the offline-maps status says no
 * basemap is available. False while the status is still loading or could not
 * be read, so the "no map tiles" card never covers a map by mistake.
 *
 * Sections read it to hide their own "no source" card while the map-tiles
 * card (`NoMapTilesOverlay`) is up, so only one card shows at a time.
 */
export function useMapTilesMissing(): ComputedRef<boolean> {
  const offlineMapsStore = useOfflineMapsStore()
  return computed(() => offlineMapsStore.basemapAvailable === false)
}
