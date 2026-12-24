import { computed, type ComputedRef } from 'vue'
import type { FilterPanelItem } from '@sentinel/ui/base/BaseFilterPanel.vue'
import { useCommsStore, type AprsMessage, type AprsStation } from '../stores/comms'
import { useRepeatersStore } from '../stores/repeaters'
import { repeaterCallsignFromSearchKey } from '../constants/repeaters'
import type { RepeaterStation } from '../types/repeaters'
import {
  joinSets,
  repeaterMatches,
  repeaterRow,
  stationMatches,
  stationRow,
} from './commsFilterSearch'
import { aprsMessageIdFromSearchKey, messageMatches, messageRows } from './aprsMessageRows'

/** What `useCommsFilterResults` hands the FILTER pane. */
export interface CommsFilterResults {
  /** Whether repeaters take part in this pane (layer on + directory loaded). */
  repeatersOn: ComputedRef<boolean>
  /** Every row the list shows: APRS stations and objects first, then the
   *  BULLETINS and MESSAGES groups, then in-view repeaters. */
  items: ComputedRef<FilterPanelItem[]>
  /** The search box's accessible name, naming whichever sets are listed. */
  inputLabel: ComputedRef<string>
  /** The search box's placeholder: the fields the listed sets can be searched by. */
  placeholder: ComputedRef<string>
  /** The listbox's accessible name. */
  listboxLabel: ComputedRef<string>
  /** What the list says when it has no rows, and why. */
  emptyMessage: ComputedRef<string>
  /** The repeater a row key names, or undefined for a station row. */
  repeaterFor: (key: string) => RepeaterStation | undefined
  /** The heard APRS station with this callsign, if it is still heard. */
  stationFor: (callsign: string) => AprsStation | undefined
  /** The heard message or bulletin a row key names, if it is still held. */
  messageFor: (key: string) => AprsMessage | undefined
}

/**
 * The Comms FILTER pane's rows and wording, read from the same snapshot the map
 * plots: hiding a layer empties its list, and a station that ages out or a
 * repeater filtered away leaves the list and the map at the same moment.
 */
export function useCommsFilterResults(): CommsFilterResults {
  const commsStore = useCommsStore()
  const repeatersStore = useRepeatersStore()

  const repeatersOn = computed(
    () => commsStore.repeatersLayerVisible && repeatersStore.stations.length > 0,
  )

  /** The search box describes whichever sets are currently listed. */
  const listedSets = computed<string[]>(() => {
    const sets: string[] = []
    if (commsStore.aprsLayerVisible) sets.push('APRS stations')
    if (repeatersOn.value) sets.push('repeaters')
    return sets
  })
  const listboxLabel = computed(() => joinSets(listedSets.value) || 'Comms map items')
  const inputLabel = computed(() => {
    if (listedSets.value.length === 0) return 'Filter Comms map items by name or callsign'
    if (listedSets.value.length === 1 && commsStore.aprsLayerVisible) {
      return 'Filter APRS stations, objects and messages by callsign, name, symbol, path or text'
    }
    return `Filter ${joinSets(listedSets.value)} by name or callsign`
  })
  const placeholder = computed(() => {
    const parts = ['CALLSIGN']
    if (repeatersOn.value) parts.push('TOWN', 'BAND', 'MODE')
    if (!repeatersOn.value) parts.push('SYMBOL', 'PATH', 'COMMENT')
    return parts.join(' · ')
  })

  const needle = computed(() => commsStore.searchQuery.trim().toLowerCase())

  const matchingStations = computed<AprsStation[]>(() => {
    // The list shows exactly what the map plots: hiding the APRS layer empties
    // both, rather than leaving the panel listing stations that aren't there.
    if (!commsStore.aprsLayerVisible) return []
    // Narrowed first to the FILTER rail's APRS type, as the map is.
    if (!needle.value) return commsStore.aprsShownStations
    return commsStore.aprsShownStations.filter((station) => stationMatches(station, needle.value))
  })

  // Messages and bulletins belong to the APRS layer, though they aren't
  // plotted: hiding the layer hides them with the stations.
  const matchingMessages = computed<AprsMessage[]>(() => {
    if (!commsStore.aprsLayerVisible) return []
    if (!needle.value) return commsStore.aprsMessages
    return commsStore.aprsMessages.filter((message) => messageMatches(message, needle.value))
  })

  /** One row per in-view repeater — a flat list, since the map draws one layer at a time. */
  const repeaterItems = computed<FilterPanelItem[]>(() => {
    if (!repeatersOn.value) return []
    const visible = repeatersStore.visibleStations
    const matching = needle.value
      ? visible.filter((station) => repeaterMatches(station, needle.value))
      : visible
    return matching.map(repeaterRow)
  })

  const items = computed<FilterPanelItem[]>(() => [
    ...matchingStations.value.map((station) => stationRow(station, repeatersOn.value)),
    ...messageRows(matchingMessages.value),
    ...repeaterItems.value,
  ])

  const emptyMessage = computed(() => {
    if (listedSets.value.length === 0) return 'No layers on — use the tabs to add one'
    if (repeatersOn.value) {
      const anyRepeaterVisible = repeatersStore.visibleStations.length > 0
      if (!commsStore.aprsLayerVisible && !anyRepeaterVisible) {
        return `Nothing in view — ${joinSets(listedSets.value)}`
      }
      return 'Nothing matches'
    }
    const anythingHeard = commsStore.aprsStations.length > 0 || commsStore.aprsMessages.length > 0
    return anythingHeard ? 'No stations match' : 'No APRS stations heard'
  })

  function repeaterFor(key: string): RepeaterStation | undefined {
    const callsign = repeaterCallsignFromSearchKey(key)
    return callsign === null ? undefined : repeatersStore.stationByCallsign(callsign)
  }

  function stationFor(callsign: string): AprsStation | undefined {
    return commsStore.aprsStations.find((station) => station.callsign === callsign)
  }

  function messageFor(key: string): AprsMessage | undefined {
    const id = aprsMessageIdFromSearchKey(key)
    return id === null ? undefined : commsStore.aprsMessages.find((message) => message.id === id)
  }

  return {
    repeatersOn,
    items,
    inputLabel,
    placeholder,
    listboxLabel,
    emptyMessage,
    repeaterFor,
    stationFor,
    messageFor,
  }
}
