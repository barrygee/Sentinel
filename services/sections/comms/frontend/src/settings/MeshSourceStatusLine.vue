<template>
  <span class="mesh-source-status" :class="{ 'mesh-source-status--failed': isFailed }">{{
    statusText
  }}</span>
</template>

<script setup lang="ts">
/**
 * `MeshSourceStatusLine` — how a saved mesh source (a broker or the companion radio) is doing, in words: off,
 * connecting, connected with the packets heard so far, or why it isn't.
 */
import { computed } from 'vue'
import type { MeshSourceStatus } from '@sentinel/meshcore/api/meshTypes'

const props = defineProps<{ status: MeshSourceStatus }>()

const isFailed = computed(() => props.status.state === 'reconnecting')

const statusText = computed(() => {
  const { state, error, packets, lastPacketAt } = props.status
  if (state === 'disabled') return 'Off'
  if (state === 'reconnecting') return `Not connected: ${error ?? 'no answer'}. Trying again`
  if (state !== 'live') return 'Connecting…'
  if (packets === 0 || lastPacketAt === null) return 'Connected. No packets yet'
  const lastHeard = new Date(lastPacketAt).toLocaleTimeString()
  return `Connected. ${packets.toLocaleString()} ${packets === 1 ? 'packet' : 'packets'}, last at ${lastHeard}`
})
</script>

<style scoped>
.mesh-source-status {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-small);
  letter-spacing: 0.02em;
  color: var(--ink-secondary);
  overflow-wrap: anywhere;
}
/* Full ink rather than a red: no danger colour reads well as small text on every
   theme's settings canvas. The row's red dot and the words say it failed. */
.mesh-source-status--failed {
  color: var(--ink);
}
</style>
