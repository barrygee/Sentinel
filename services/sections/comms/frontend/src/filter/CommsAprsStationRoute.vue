<template>
  <BaseDataGrid title="ROUTE" :columns="2" collapse-on-narrow>
    <BaseDataCell label="HEARD" wide>
      <ul class="comms-aprs-route-list">
        <li v-for="text in routeTexts" :key="text">{{ text }}</li>
      </ul>
    </BaseDataCell>
    <BaseDataCell
      v-if="earlierDirectMs !== null"
      label="LAST HEARD DIRECT"
      :value="formatHeardTime(earlierDirectMs)"
    />
    <BaseDataCell v-if="rangeText" label="FROM RECEIVER" :value="rangeText" />
  </BaseDataGrid>
</template>

<script setup lang="ts">
/**
 * CommsAprsStationRoute — how the station's latest packet reached the receiver,
 * in words: direct, or through which digipeaters, and how far away it is. The
 * text equivalent of the route drawn on the map (`AprsRouteLayers`).
 */
import { computed } from 'vue'
import BaseDataGrid from '@sentinel/ui/base/BaseDataGrid.vue'
import BaseDataCell from '@sentinel/ui/base/BaseDataCell.vue'
import type { AprsStation } from '../stores/comms'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'
import { formatRangeFrom } from '../utils/aprsReceiverRange'
import { isDirectRoute, latestRoutes, routeText, type RoutePoint } from '../utils/aprsRoutes'

const props = defineProps<{
  /** The station, object or item; it must have at least one route. */
  station: AprsStation
  /** Where APRS is received, or null when unknown. */
  receiver: RoutePoint | null
}>()

const latest = computed(() => latestRoutes(props.station.routes))
// Paths can differ only in what they had left to use, which reads the same.
const routeTexts = computed(() => [...new Set(latest.value.map(routeText))])
/** When it was last heard direct, if its latest packet wasn't. */
const earlierDirectMs = computed(() =>
  latest.value.some(isDirectRoute)
    ? null
    : (props.station.routes.find(isDirectRoute)?.last_heard_ms ?? null),
)
const rangeText = computed(() =>
  props.receiver
    ? formatRangeFrom(props.receiver, [props.station.longitude, props.station.latitude])
    : null,
)
</script>

<style scoped>
.comms-aprs-route-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
