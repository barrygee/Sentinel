<template>
  <div class="mesh-legend">
    <MeshLegendGroup heading="Nodes" :entries="nodeEntries" :ground-colour="palette.ground" />
    <MeshLegendGroup heading="Packets" :entries="packetEntries" :ground-colour="palette.ground" />
    <p class="mesh-legend-note">
      A solid trail is a hop the packet made. A dashed one is a best guess, or a hop still to come.
      Faded nodes haven’t been heard from for 24 hours.
    </p>
  </div>
</template>

<script setup lang="ts">
/** What the symbols on the map stand for, in the colours the map draws them in. */
import { computed } from 'vue'
import { MESH_PALETTES, type MeshGround } from '../map/meshPalette'
import { MESH_NODE_SYMBOLS, MESH_PACKET_SYMBOLS, type MeshPacketKind } from '../map/meshSymbols'
import MeshLegendGroup, { type MeshLegendEntry } from './MeshLegendGroup.vue'

const props = defineProps<{
  /** The basemap on screen. */
  ground: MeshGround
}>()

const palette = computed(() => MESH_PALETTES[props.ground])

const nodeEntries = computed<MeshLegendEntry[]>(() =>
  Object.values(MESH_NODE_SYMBOLS).map((symbol) => ({ ...symbol, colour: palette.value.node })),
)
const packetEntries = computed<MeshLegendEntry[]>(() =>
  Object.entries(MESH_PACKET_SYMBOLS).map(([kind, symbol]) => ({
    ...symbol,
    colour: palette.value.packets[kind as MeshPacketKind],
  })),
)
</script>

<style scoped>
.mesh-legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  /* The shorter list keeps its own height beside the longer one. */
  align-items: start;
  gap: 26px 16px;
}

.mesh-legend-note {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}
</style>
