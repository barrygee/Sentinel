<template>
  <MeshDisclosureRow :open="open" @toggle="emit('toggle')">
    <template #summary>
      <span class="mesh-node-row-heading">
        <MeshSymbolIcon :symbol="symbol" />
        <span class="mesh-node-row-name">{{ nodeLabel(node) }}</span>
      </span>
      <span class="mesh-node-row-activity">
        {{ symbol.label }} · active {{ ageLabel(now - node.lastActiveAt) }}
      </span>
    </template>
    <div class="mesh-node-row-detail">
      <MeshFactList :facts="facts" />
      <MeshDetailSection heading="Show packets it">
        <div class="mesh-node-row-actions">
          <MeshLogButton @click="emit('filter', 'sender')">Sent</MeshLogButton>
          <MeshLogButton @click="emit('filter', 'via')">Passed on</MeshLogButton>
          <MeshLogButton @click="emit('filter', 'receiver')">Received</MeshLogButton>
        </div></MeshDetailSection
      >
      <MeshLogButton v-if="position" class="mesh-node-row-locate" @click="emit('locate', position)">
        Show on map
      </MeshLogButton>
    </div>
  </MeshDisclosureRow>
</template>

<script setup lang="ts">
/** One node: its role and activity, and ways to see its packets and its place. */
import { computed } from 'vue'
import type { MeshNode } from '../api/meshTypes'
import { nodePosition, type MeshPosition } from '../map/meshPositions'
import { MESH_NODE_SYMBOLS } from '../map/meshSymbols'
import type { MeshNodeFilter } from '../stores/meshLogStore'
import MeshDetailSection from '../log/MeshDetailSection.vue'
import MeshDisclosureRow from '../log/MeshDisclosureRow.vue'
import MeshFactList, { type MeshFact } from '../log/MeshFactList.vue'
import MeshLogButton from '../log/MeshLogButton.vue'
import MeshSymbolIcon from '../log/MeshSymbolIcon.vue'
import { ageLabel, dateAndTime, nodeLabel } from '../log/packetText'

const props = defineProps<{
  node: MeshNode
  open: boolean
  /** The time ages are worked out for (Unix ms). */
  now: number
}>()
const emit = defineEmits<{
  toggle: []
  filter: [filter: MeshNodeFilter]
  locate: [position: MeshPosition]
}>()

const symbol = computed(() => MESH_NODE_SYMBOLS[props.node.role])
const position = computed(() => nodePosition(props.node))
const facts = computed<MeshFact[]>(() => [
  {
    label: 'Position',
    value: position.value
      ? `${position.value[1].toFixed(5)}, ${position.value[0].toFixed(5)}`
      : 'Not given',
  },
  { label: 'Last advert', value: dateAndTime(props.node.lastHeardAt) },
  { label: 'First heard', value: dateAndTime(props.node.firstHeardAt) },
  { label: 'Public key', value: props.node.publicKey, isCode: true },
])
</script>

<style scoped>
.mesh-node-row-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.mesh-node-row-name {
  overflow-wrap: anywhere;
}

.mesh-node-row-activity {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font-weight: 400;
}

.mesh-node-row-detail {
  display: grid;
  gap: 24px;
}

.mesh-node-row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mesh-node-row-locate {
  justify-self: start;
}
</style>
