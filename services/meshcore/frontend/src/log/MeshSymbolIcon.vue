<template>
  <svg
    class="mesh-symbol-icon"
    :viewBox="`0 0 ${MESH_SHAPE_SIZE} ${MESH_SHAPE_SIZE}`"
    aria-hidden="true"
  >
    <path :d="symbol.path" fill="currentColor" />
  </svg>
</template>

<script setup lang="ts">
/**
 * The shape the map draws a node or packet as, in the text's own colour: the
 * map's colours are chosen for its ground, not for a panel. The label beside it
 * says what it is.
 */
import { MESH_SHAPE_SIZE, type MeshSymbol } from '../map/meshSymbols'

defineProps<{ symbol: MeshSymbol }>()
</script>

<style scoped>
.mesh-symbol-icon {
  flex: none;
  width: 12px;
  height: 12px;
}
</style>
