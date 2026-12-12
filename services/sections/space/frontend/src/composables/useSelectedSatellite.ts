import { ref, watch, type Ref } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import type { SatelliteControl } from '../controls/satellite/SatelliteControl'

/** The satellite the map has selected. */
export interface SelectedSatellite {
  noradId: string
  name: string
}

/**
 * The map's selected satellite, kept current from `SatelliteControl`'s
 * `satellite-selected` event (fired on every switch, map click or row open).
 *
 * @param getSatelliteControl the map's satellite control, or null before the map is up.
 * @returns the selected satellite, or null while none is.
 */
export function useSelectedSatellite(
  getSatelliteControl: () => SatelliteControl | null,
): Ref<SelectedSatellite | null> {
  const selected = ref<SelectedSatellite | null>(null)

  function readControl(): void {
    const control = getSatelliteControl()
    const noradId = control?.activeNoradId ?? ''
    selected.value = noradId ? { noradId, name: control?.activeSatelliteName || noradId } : null
  }

  watch(getSatelliteControl, readControl, { immediate: true })
  useDocumentEvent('satellite-selected', (event: Event) => {
    const { noradId, name } = (event as CustomEvent<SelectedSatellite>).detail
    selected.value = noradId ? { noradId, name: name || noradId } : null
  })

  return selected
}
