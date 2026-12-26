<template>
  <!-- MESH lists packets, not stations: the MeshCore package's own live log. -->
  <template v-if="commsStore.activeLayer === 'mesh'">
    <CommsMeshScopes v-if="commsStore.meshPane === 'scopes'" />
    <CommsMeshLog v-else :status="meshStatus" />
  </template>
  <BaseFilterPanel
    v-else
    :items="items"
    :query="commsStore.searchQuery"
    :expanded-key="commsStore.searchExpandedCallsign"
    id-prefix="comms-filter"
    :input-label="inputLabel"
    :placeholder="placeholder"
    :listbox-label="listboxLabel"
    :empty-message="emptyMessage"
    groups-collapsed-by-default
    @update:query="commsStore.setSearchQuery"
    @update:expanded-key="commsStore.setSearchExpandedCallsign"
  >
    <!-- Band, mode and status chips narrow the REPEATERS list and the map
         together, folded under the search box; APRS has its receiver's range. -->
    <template v-if="repeatersOn || stationsHeard" #below-input>
      <CommsRepeaterFilters v-if="repeatersOn" />
      <CommsAprsReceiverRange v-else />
    </template>
    <template #accordion="{ item }">
      <div class="comms-filter-accordion">
        <CommsRepeaterDetails
          v-if="repeaterFor(item.key)"
          :station="repeaterFor(item.key)!"
          :sdr-connected="radioConnected"
          :is-saved="isFrequencySaved"
          :tune-notice="tuneNotice === item.key"
          @locate="locateRepeater"
          @tune="(channel, side) => tuneRepeater(repeaterFor(item.key)!, channel, side)"
          @save="(channel, side) => saveRepeaterFrequency(repeaterFor(item.key)!, channel, side)"
          @unsave="
            (channel, side) => removeRepeaterFrequency(repeaterFor(item.key)!, channel, side)
          "
        />
        <CommsAprsMessageDetails
          v-else-if="messageFor(item.key)"
          :message="messageFor(item.key)!"
        />
        <CommsAprsStationAccordion
          v-else-if="stationFor(item.key)"
          :station="stationFor(item.key)!"
          :messages="commsStore.aprsMessages"
          :receiver="commsStore.aprsReceiverPosition"
        />
      </div>
    </template>
  </BaseFilterPanel>
</template>

<script setup lang="ts">
/**
 * Comms FILTER pane — one searchable list per data layer the map is drawing,
 * each under its own heading. The sidebar's sub-tabs beneath FILTER switch
 * the layers on and off (several at once), and the pane lists exactly what
 * is on:
 *
 * - APRS STATIONS — every station currently heard, and every object or item
 *   (event, net) a station has placed, expanding to `CommsAprsStationAccordion`
 *   (every field the beacon carried rather than only those enabled for map
 *   labels, with its weather, telemetry and messages). Under them, folded
 *   BULLETINS and MESSAGES groups list what was heard (read-only), expanding
 *   to `CommsAprsMessageDetails`.
 * - MESH — the MeshCore live map's packets and nodes (`CommsMeshLog`, from
 *   `@sentinel/meshcore`, ADR 0012), in place of the searchable list, or the
 *   scopes for its channels when SCOPES is chosen beneath MESH.
 * - REPEATERS — every filtered UK repeater (ukrepeater.net) in the viewport,
 *   expanding to `CommsRepeaterDetails`, with BAND/MODE/STATUS chips above the
 *   search box that narrow the map and the list together.
 *
 * Each list tracks the map exactly: it renders the same snapshot the map
 * plots, so a station that ages out or a repeater filtered away leaves both at
 * the same moment. Clicking a marker on the map expands its row here — the
 * pane holds all the detail; nothing opens on the map itself.
 *
 * This file only wires the pieces together: the rows and wording come from
 * `useCommsFilterResults`, the repeater SDR actions from
 * `useRepeaterFrequencyActions`, and keeping the expanded row in step with the
 * map from `useCommsExpandedRow` (all in `./filter/`).
 */
import { computed } from 'vue'
import BaseFilterPanel from '@sentinel/ui/base/BaseFilterPanel.vue'
import type { MeshStatus } from '@sentinel/meshcore/api/meshTypes'
import CommsMeshScopes from './CommsMeshScopes.vue'
import CommsMeshLog from './CommsMeshLog.vue'
import CommsRepeaterFilters from './CommsRepeaterFilters.vue'
import CommsRepeaterDetails from './CommsRepeaterDetails.vue'
import CommsAprsStationAccordion from './filter/CommsAprsStationAccordion.vue'
import CommsAprsMessageDetails from './filter/CommsAprsMessageDetails.vue'
import CommsAprsReceiverRange from './filter/CommsAprsReceiverRange.vue'
import { useCommsStore } from './stores/comms'
import { useCommsFilterResults } from './filter/useCommsFilterResults'
import { useRepeaterFrequencyActions } from './filter/useRepeaterFrequencyActions'
import { useCommsExpandedRow } from './filter/useCommsExpandedRow'

defineProps<{
  /** The MeshCore sources' status, or null before the first read (CommsView reads it). */
  meshStatus: MeshStatus | null
}>()

const commsStore = useCommsStore()
const stationsHeard = computed(
  () => commsStore.aprsLayerVisible && commsStore.aprsStations.length > 0,
)

const {
  repeatersOn,
  items,
  inputLabel,
  placeholder,
  listboxLabel,
  emptyMessage,
  repeaterFor,
  stationFor,
  messageFor,
} = useCommsFilterResults()

const {
  radioConnected,
  tuneNotice,
  isFrequencySaved,
  tuneRepeater,
  saveRepeaterFrequency,
  removeRepeaterFrequency,
  locateRepeater,
} = useRepeaterFrequencyActions()

useCommsExpandedRow()
</script>

<style scoped>
/* With the REPEATER FILTERS or RECEIVER RANGE bar between the search box and the list, the
   shell's input→first-row gap (held inside the first row's header) would
   stack on the bar's own height; drop it so the first repeater sits as close
   under the bar as the rows do under each other. Unscoped selector by
   design — the results body is the shell's, rendered outside this scope. */
:global(.lrf ~ #comms-filter-results .bfp-results-body),
:global(.comms-aprs-range ~ #comms-filter-results .bfp-results-body) {
  --bfp-results-top-gap: 0px;
}

.comms-filter-accordion {
  display: flex;
  flex-direction: column;
  padding-bottom: 12px;
}
</style>
