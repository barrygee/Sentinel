<template>
  <section class="mesh-live-log" aria-labelledby="mesh-live-log-heading">
    <h2 id="mesh-live-log-heading" class="mesh-live-log-heading">MESH TRAFFIC</h2>
    <!-- Packets arrive here once a source is connected (later changes add the
         rows, their paths and the sender/receiver filters). -->
    <p class="mesh-live-log-empty" role="status">{{ emptyMessage }}</p>
  </section>
</template>

<script setup lang="ts">
/**
 * The MeshCore live log: every packet heard, newest first, with the path it
 * took. For now it only says why it is empty; the rows, filters and path
 * details come with the packet store and live stream.
 */
import { computed } from 'vue'
import type { MeshStatus } from '../api/meshTypes'

const props = defineProps<{
  /** The sources' status, or null before the first read. */
  status: MeshStatus | null
}>()

const emptyMessage = computed(() => {
  if (props.status === null) return 'Checking the MeshCore sources…'
  if (props.status.configError) return 'The MeshCore settings can’t be used.'
  if (!props.status.configured) return 'No MeshCore source is set.'
  const packetsHeard = props.status.sources.reduce((total, source) => total + source.packets, 0)
  if (packetsHeard > 0) return `${packetsHeard.toLocaleString()} packets heard.`
  if (props.status.sources.some((source) => source.state === 'live')) return 'No packets heard yet.'
  const dropped = props.status.sources.find((source) => source.state === 'reconnecting')
  if (dropped) return `Can’t reach ${dropped.label}: ${dropped.error ?? 'no answer'}. Trying again.`
  return 'Connecting…'
})
</script>

<style scoped>
.mesh-live-log {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
}

.mesh-live-log-heading {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--mesh-heading-ink, rgb(255 255 255 / 60%));
}

.mesh-live-log-empty {
  margin: 0;
  font-size: 13px;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}
</style>
