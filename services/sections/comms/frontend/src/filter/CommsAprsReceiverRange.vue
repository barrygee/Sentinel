<template>
  <div class="comms-aprs-range">
    <BaseAccordionSection
      v-model:expanded="expanded"
      title="Receiver range"
      body-id="comms-aprs-receiver-range-body"
    >
      <BaseDataGrid :columns="2">
        <BaseDataCell label="HEARD DIRECT" :value="directText" />
        <BaseDataCell label="FURTHEST DIRECT" :value="distanceText(range.furthestDirect)" />
        <BaseDataCell label="FURTHEST VIA DIGI" :value="distanceText(range.furthestRelayed)" />
      </BaseDataGrid>
      <p v-if="!commsStore.aprsReceiverPosition" class="comms-aprs-range-note">
        Distances need the receiver’s location. Set it on its SDR host, or right-click the map to
        set this machine’s.
      </p>
    </BaseAccordionSection>
  </div>
</template>

<script setup lang="ts">
/**
 * CommsAprsReceiverRange — how well the APRS receiver is hearing, folded under the
 * FILTER pane's search box: how many of the stations now held were heard direct,
 * and the furthest heard direct and through digipeaters. It covers the
 * retention window only; nothing is recorded.
 */
import { computed, ref } from 'vue'
import BaseAccordionSection from '@sentinel/ui/base/BaseAccordionSection.vue'
import BaseDataGrid from '@sentinel/ui/base/BaseDataGrid.vue'
import BaseDataCell from '@sentinel/ui/base/BaseDataCell.vue'
import { useCommsStore } from '../stores/comms'
import { formatDistanceKm, receiverRange, type StationDistance } from '../utils/aprsReceiverRange'

const commsStore = useCommsStore()
const expanded = ref(false)

const range = computed(() =>
  receiverRange(commsStore.aprsStations, commsStore.aprsReceiverPosition),
)
const directText = computed(() => `${range.value.directCount} OF ${range.value.heardCount}`)

function distanceText(station: StationDistance | null): string {
  return station ? `${station.callsign} · ${formatDistanceKm(station.distanceKm)}` : '—'
}
</script>

<style scoped>
.comms-aprs-range {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  /* Breathing room between the search box and the bar, as over the repeater filters. */
  padding-top: 8px;
}
.comms-aprs-range-note {
  margin: 0;
  padding: 0 24px 16px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--ink-muted);
}
</style>
