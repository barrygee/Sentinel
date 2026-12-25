<template>
  <div class="mesh-status-strip">
    <dl class="mesh-status-figures">
      <MeshStatusFigure
        v-for="figure in figures"
        :key="figure.label"
        :label="figure.label"
        :value="figure.value"
      />
    </dl>
    <p class="mesh-status-stream" role="status">{{ streamLabel }}</p>
  </div>
</template>

<script setup lang="ts">
/** The mesh at a glance: packets heard, their rate, the nodes, and whether the feed is live. */
import { computed } from 'vue'
import type { MeshStatus } from '../api/meshTypes'
import type { MeshStreamState } from '../api/meshLiveStream'
import { useMeshLogStore } from '../stores/meshLogStore'
import { useMeshStore } from '../stores/meshStore'
import MeshStatusFigure from './MeshStatusFigure.vue'

const props = defineProps<{
  /** The sources' status, or null before the first read. */
  status: MeshStatus | null
}>()

const store = useMeshStore()
const log = useMeshLogStore()

const STREAM_LABELS: Record<MeshStreamState, string> = {
  connecting: 'Connecting',
  live: 'Live',
  reconnecting: 'Reconnecting',
}
const streamLabel = computed(() => {
  if (!store.streamState) return ''
  // The log that paused or filtered the map may be out of sight, so say so here.
  const label = log.isPaused ? 'Paused' : STREAM_LABELS[store.streamState]
  return log.activeFilterCount > 0 ? `${label}, filtered` : label
})

const UNKNOWN = '–'

/** One decimal while it matters, none for a busy mesh. */
function formatRate(rate: number | null): string {
  if (rate === null) return UNKNOWN
  return rate.toLocaleString(undefined, { maximumFractionDigits: rate < 10 ? 1 : 0 })
}

const figures = computed(() => {
  // Counted by the sources since they started, each hearing on its own.
  const heard = props.status?.sources.reduce((total, source) => total + source.packets, 0)
  return [
    { label: 'Heard', value: heard?.toLocaleString() ?? UNKNOWN },
    { label: 'Per min', value: formatRate(store.packetsPerMinute) },
    { label: 'Nodes', value: store.nodeCount.toLocaleString() },
    { label: 'Active 24h', value: store.activeNodeCount.toLocaleString() },
  ]
})
</script>

<style scoped>
.mesh-status-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
}

.mesh-status-figures {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 0;
}

.mesh-status-stream {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--mesh-accent-ink, #ffffff);
}
</style>
