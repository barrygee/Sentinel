<template>
  <div class="mesh-node-list">
    <BaseSearchField
      v-model="searchText"
      label="Search nodes"
      placeholder="Search by name or key"
      :landmark="false"
    />
    <p class="mesh-node-list-note" role="status">{{ emptyMessage }}</p>
    <ul v-if="listed.length > 0" class="mesh-node-list-rows" aria-label="Nodes, by name">
      <MeshNodeRow
        v-for="node in listed"
        :key="node.publicKey"
        :node="node"
        :open="node.publicKey === openKey"
        :now="mesh.now"
        @toggle="openKey = openKey === node.publicKey ? null : node.publicKey"
        @filter="showPackets($event, node.publicKey)"
        @locate="mesh.requestOnMap({ kind: 'locate', position: $event })"
      />
    </ul>
    <MeshLogButton
      v-if="listed.length < matches.length"
      class="mesh-node-list-more"
      @click="rowLimit += ROWS_AT_A_TIME"
    >
      Show more
    </MeshLogButton>
  </div>
</template>

<script setup lang="ts">
/** Every node known, with or without a place on the map: the map's nodes as a list. */
import { computed, ref } from 'vue'
import BaseSearchField from '@sentinel/ui/base/BaseSearchField.vue'
import MeshLogButton from '../log/MeshLogButton.vue'
import { nodeLabel } from '../log/packetText'
import { useMeshLogStore, type MeshNodeFilter } from '../stores/meshLogStore'
import { useMeshStore } from '../stores/meshStore'
import MeshNodeRow from './MeshNodeRow.vue'
import { searchNodes } from './nodeSearch'

const ROWS_AT_A_TIME = 100

const emit = defineEmits<{
  /** The log now shows one node's packets. */
  packetsWanted: []
}>()

const mesh = useMeshStore()
const log = useMeshLogStore()
const searchText = ref('')
const openKey = ref<string | null>(null)
const rowLimit = ref(ROWS_AT_A_TIME)

// By name, not activity: on a busy mesh the rows would keep changing places.
const matches = computed(() =>
  searchNodes(mesh.nodes.values(), searchText.value).sort((first, second) =>
    nodeLabel(first).localeCompare(nodeLabel(second)),
  ),
)
const listed = computed(() => matches.value.slice(0, rowLimit.value))
const emptyMessage = computed(() => {
  if (listed.value.length > 0) return ''
  return mesh.nodeCount === 0 ? 'No nodes heard yet.' : 'No node matches.'
})

function showPackets(filter: MeshNodeFilter, publicKey: string): void {
  log.clearFilters()
  log.filterByNode(filter, publicKey)
  emit('packetsWanted')
}
</script>

<style scoped>
.mesh-node-list {
  display: grid;
  justify-items: start;
}

.mesh-node-list > * {
  justify-self: stretch;
}

.mesh-node-list-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-node-list-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-node-list-note:not(:empty) {
  padding: 16px 24px;
}

.mesh-node-list > .mesh-node-list-more {
  justify-self: start;
  margin: 20px 24px;
}
</style>
