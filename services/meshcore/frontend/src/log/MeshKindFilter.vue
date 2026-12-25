<template>
  <div class="mesh-kind-filter" role="group" aria-label="Packet types">
    <MeshLogButton :aria-pressed="log.kinds.length === 0" @click="log.clearKinds">
      All
    </MeshLogButton>
    <MeshLogButton
      v-for="(symbol, kind) in MESH_PACKET_SYMBOLS"
      :key="kind"
      class="mesh-kind-filter-kind"
      :aria-pressed="log.kinds.includes(kind)"
      @click="log.toggleKind(kind)"
    >
      <MeshSymbolIcon :symbol="symbol" />
      {{ symbol.label }}
    </MeshLogButton>
  </div>
</template>

<script setup lang="ts">
/** Which kinds of packet to show: any number of them, or all. */
import { MESH_PACKET_SYMBOLS } from '../map/meshSymbols'
import { useMeshLogStore } from '../stores/meshLogStore'
import MeshLogButton from './MeshLogButton.vue'
import MeshSymbolIcon from './MeshSymbolIcon.vue'

const log = useMeshLogStore()
</script>

<style scoped>
.mesh-kind-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mesh-kind-filter-kind {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
