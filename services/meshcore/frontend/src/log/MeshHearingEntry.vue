<template>
  <li class="mesh-hearing">
    <p class="mesh-hearing-observer">
      <strong><MeshRouteStopName :stop="hearing.observer" /></strong>
      <span class="mesh-hearing-delay">{{ delayLabel }}</span>
    </p>
    <p class="mesh-hearing-reading">
      SNR {{ readingLabel(hearing.snr, 'dB') }} · RSSI {{ readingLabel(hearing.rssi, 'dBm') }} ·
      {{ hopsLabel(hearing) }}
    </p>
    <p class="mesh-hearing-path"><MeshRoutePath :route="hearing.route" /></p>
    <ul v-if="uncertainStops.length > 0" class="mesh-hearing-uncertain">
      <li v-for="(stop, index) in uncertainStops" :key="index">
        <span aria-hidden="true">⚠ </span>{{ stop.namedAs }}: {{ candidatesLabel(stop) }}
      </li>
    </ul>
  </li>
</template>

<script setup lang="ts">
/** One observer's hearing of a packet: how well, how long after the first, and by which path. */
import { computed } from 'vue'
import type { MeshHearing, MeshRouteStop } from '../api/meshTypes'
import MeshRoutePath from './MeshRoutePath.vue'
import MeshRouteStopName from './MeshRouteStopName.vue'
import { durationLabel, hopsLabel, nodeLabel, readingLabel } from './packetText'

const props = defineProps<{
  hearing: MeshHearing
  /** When the packet was first heard by anyone (Unix ms). */
  firstHeardAt: number
}>()

const delayLabel = computed(() => {
  const delayMs = props.hearing.receivedAt - props.firstHeardAt
  return delayMs > 0 ? `+${durationLabel(delayMs)}` : 'First'
})
const uncertainStops = computed(() =>
  props.hearing.route.stops.filter((stop) => stop.ambiguous || stop.publicKey === null),
)

function candidatesLabel({ candidates }: MeshRouteStop): string {
  if (candidates.length === 0) return 'no known node fits'
  return `may be ${candidates.map(nodeLabel).join(', ')}, or a node not heard yet`
}
</script>

<style scoped>
.mesh-hearing {
  display: grid;
  gap: 4px;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.45;
}

.mesh-hearing p {
  margin: 0;
}

.mesh-hearing-observer {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.mesh-hearing-delay,
.mesh-hearing-reading,
.mesh-hearing-uncertain {
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-hearing-observer strong {
  font-weight: 600;
}

.mesh-hearing-delay {
  flex: none;
}

.mesh-hearing-delay,
.mesh-hearing-reading {
  font-size: 10px;
  letter-spacing: 0.08em;
}

.mesh-hearing-uncertain {
  margin: 0;
  padding: 0;
  list-style: none;
  overflow-wrap: anywhere;
}
</style>
