import { watch } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useCommsStore } from '../stores/comms'
import { useRepeatersStore } from '../stores/repeaters'
import { repeaterCallsignFromSearchKey } from '../constants/repeaters'
import { aprsMessageIdFromSearchKey } from './aprsMessageRows'

/**
 * Keeps the FILTER pane's one expanded row in step with the map: a station
 * clicked on the map opens here, and a row whose station ages out or whose
 * repeater the filters (or the layer switch) remove closes, so the pane never
 * holds an expanded row for something no longer on the map.
 *
 * APRS stations, APRS messages and repeaters share the store's one
 * expanded-key slot (repeater keys are `repeaterSearchKey`s, message keys
 * `aprsMessageSearchKey`s), so each watcher only ever closes its own kind of
 * row.
 */
export function useCommsExpandedRow(): void {
  const commsStore = useCommsStore()
  const repeatersStore = useRepeatersStore()

  // A station clicked on the map expands here. The sidebar tab switch is App.vue's
  // job (it owns the sidebar); this side only has to open the right row. (The
  // repeater control sets the row on the store itself before firing its open
  // event.)
  useDocumentEvent('aprs-station-selected', (event: Event) => {
    const { callsign } = (event as CustomEvent<{ callsign: string }>).detail
    commsStore.setSearchExpandedCallsign(callsign)
  })

  watch(
    () => commsStore.aprsStations,
    (stations) => {
      const expanded = commsStore.searchExpandedCallsign
      // An APRS poll must not shut a repeater or message row.
      if (
        expanded &&
        repeaterCallsignFromSearchKey(expanded) === null &&
        aprsMessageIdFromSearchKey(expanded) === null &&
        !stations.some((station) => station.callsign === expanded)
      ) {
        commsStore.setSearchExpandedCallsign('')
      }
    },
    { deep: true },
  )

  // A message that ages out (or is dropped past the cap) closes its row.
  watch(
    () => commsStore.aprsMessages,
    (messages) => {
      const id = aprsMessageIdFromSearchKey(commsStore.searchExpandedCallsign)
      if (id !== null && !messages.some((message) => message.id === id)) {
        commsStore.setSearchExpandedCallsign('')
      }
    },
  )

  watch(
    () => [repeatersStore.filteredStations, commsStore.repeatersLayerVisible] as const,
    ([filtered, layerOn]) => {
      const callsign = repeaterCallsignFromSearchKey(commsStore.searchExpandedCallsign)
      if (callsign === null) return
      if (!layerOn || !filtered.some((station) => station.callsign === callsign)) {
        commsStore.setSearchExpandedCallsign('')
      }
    },
  )
}
