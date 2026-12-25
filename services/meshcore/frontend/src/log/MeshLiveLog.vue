<template>
  <section class="mesh-live-log" :aria-labelledby="headingId">
    <div class="mesh-live-log-header">
      <h2 :id="headingId" class="mesh-live-log-heading">MESH TRAFFIC</h2>
      <div class="mesh-live-log-views" role="group" aria-label="List">
        <MeshLogButton :aria-pressed="view === 'packets'" @click="view = 'packets'">
          Packets
        </MeshLogButton>
        <MeshLogButton :aria-pressed="view === 'nodes'" @click="view = 'nodes'"
          >Nodes</MeshLogButton
        >
        <MeshLogButton :aria-pressed="view === 'messages'" @click="view = 'messages'">
          Messages
        </MeshLogButton>
      </div>
    </div>
    <MeshLogToolbar v-if="view === 'packets'" />
    <div class="mesh-live-log-list">
      <template v-if="view === 'packets'">
        <MeshLogFilters />
        <p class="mesh-live-log-message" role="status">{{ message }}</p>
        <MeshLogButton v-if="hasFailed" class="mesh-live-log-retry" @click="read">
          Try again
        </MeshLogButton>
        <MeshPacketList :api="api" />
      </template>
      <MeshNodeList v-else-if="view === 'nodes'" @packets-wanted="view = 'packets'" />
      <MeshMessages v-else :api="api" />
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * The MeshCore live log: every packet heard, newest first, with the path it
 * took, every node, and the messages. It is the map's text equivalent, so whatever the map
 * shows can be found here.
 */
import { computed, ref, useId } from 'vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshStatus } from '../api/meshTypes'
import { useMeshPacketLog } from '../composables/useMeshPacketLog'
import MeshMessages from '../messages/MeshMessages.vue'
import MeshNodeList from '../nodes/MeshNodeList.vue'
import { useMeshLogStore } from '../stores/meshLogStore'
import MeshLogButton from './MeshLogButton.vue'
import MeshLogFilters from './MeshLogFilters.vue'
import MeshLogToolbar from './MeshLogToolbar.vue'
import MeshPacketList from './MeshPacketList.vue'
import { countLabel } from './packetText'
import { sourceProblem } from './sourceProblem'

const props = defineProps<{
  api: Pick<
    MeshApi,
    'listPackets' | 'getPacket' | 'listMessages' | 'getSending' | 'sendMessage' | 'unlockSending'
  >
  /** The sources' status, or null before the first read. */
  status: MeshStatus | null
}>()

const headingId = useId()
const view = ref<'packets' | 'nodes' | 'messages'>('packets')
const log = useMeshLogStore()
const { read } = useMeshPacketLog(
  props.api,
  computed(() => props.status?.configured === true),
)

const hasFailed = computed(() => props.status?.configured === true && log.readState === 'failed')
const message = computed(() => {
  if (log.isPaused) {
    const waiting = log.waitingCount > 0 ? ` ${countLabel(log.waitingCount, 'new packet')}.` : ''
    return `Paused.${waiting}`
  }
  if (hasFailed.value) return 'The packets can’t be read.'
  if (log.shownPackets.length > 0) return ''
  const problem = sourceProblem(props.status)
  if (problem !== null) return problem
  if (log.readState === 'reading') return 'Reading the packets…'
  if (log.activeFilterCount > 0) return 'No packets match the filters.'
  return `No packets heard in the last ${log.windowHours === 1 ? 'hour' : countLabel(log.windowHours, 'hour')}.`
})
</script>

<style scoped>
.mesh-live-log {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  color: var(--mesh-ink, #ffffff);
}

.mesh-live-log-header {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  /* The end inset clears a host's own close button. */
  padding: 18px var(--mesh-header-end-inset, 24px) 14px 24px;
}

.mesh-live-log-heading {
  margin: 0;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-live-log-views {
  display: flex;
  gap: 6px;
}

.mesh-live-log-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}

.mesh-live-log-message {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-live-log-message:not(:empty) {
  padding: 14px 24px;
}

.mesh-live-log-retry {
  margin: 0 24px 16px;
}
</style>
