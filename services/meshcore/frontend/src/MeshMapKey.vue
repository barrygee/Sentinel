<template>
  <section class="mesh-map-key" aria-label="Mesh status and legend">
    <div v-show="open" :id="panelId" class="mesh-map-key-panel">
      <MeshLegend :ground="ground" />
      <MeshLayerSwitches />
    </div>
    <div class="mesh-map-key-bar">
      <MeshStatusStrip :status="status" />
      <button
        type="button"
        class="mesh-map-key-toggle"
        :aria-expanded="open"
        :aria-controls="panelId"
        @click="toggle"
      >
        Legend
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * The box a host puts over its map: the status strip, and the legend that
 * opens above it. The host places it and sets its width.
 */
import { useId } from 'vue'
import { useDisclosure } from '@sentinel/ui/composables/useDisclosure'
import type { MeshStatus } from './api/meshTypes'
import type { MeshGround } from './map/meshPalette'
import MeshLayerSwitches from './legend/MeshLayerSwitches.vue'
import MeshLegend from './legend/MeshLegend.vue'
import MeshStatusStrip from './status/MeshStatusStrip.vue'

defineProps<{
  /** The sources' status, or null before the first read. */
  status: MeshStatus | null
  /** The basemap on screen. */
  ground: MeshGround
}>()

const { open, toggle } = useDisclosure()
const panelId = useId()
</script>

<style scoped>
.mesh-map-key {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--mesh-panel-bg, #15171d);
  color: var(--mesh-ink, #ffffff);
}

.mesh-map-key-panel {
  display: grid;
  gap: 12px;
  min-height: 0;
  padding: 12px;
  overflow-y: auto;
}

.mesh-map-key-bar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 4px 4px 12px;
}

.mesh-map-key-toggle {
  flex: none;
  min-height: 32px;
  padding: 0 14px;
  border: 0;
  background: var(--mesh-control-bg, rgb(255 255 255 / 10%));
  color: inherit;
  font: inherit;
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
}

.mesh-map-key-toggle:focus-visible {
  outline: none !important;
  background: var(--mesh-focus-bg, #ffffff);
  color: var(--mesh-focus-ink, #000000);
}

@media (pointer: coarse) {
  .mesh-map-key-toggle {
    min-height: 44px;
  }
}
</style>
