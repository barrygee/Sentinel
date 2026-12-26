<template>
  <div class="mesh-legend-section">
    <BaseAccordionSection
      v-model:expanded="expanded"
      title="Legend"
      :body-id="bodyId"
      body-class="mesh-legend-section-body"
    >
      <MeshDetailSection heading="Status">
        <MeshStatusStrip :status="status" />
      </MeshDetailSection>
      <MeshDetailSection heading="Show on the map">
        <MeshLayerSwitches />
      </MeshDetailSection>
      <MeshLegend :ground="ground" />
    </BaseAccordionSection>
  </div>
</template>

<script setup lang="ts">
/**
 * The mesh at a glance, what its symbols on the map mean, and what else is drawn there.
 * Folded away until wanted.
 */
import { ref, useId } from 'vue'
import BaseAccordionSection from '@sentinel/ui/base/BaseAccordionSection.vue'
import type { MeshStatus } from '../api/meshTypes'
import MeshDetailSection from '../log/MeshDetailSection.vue'
import type { MeshGround } from '../map/meshPalette'
import MeshStatusStrip from '../status/MeshStatusStrip.vue'
import MeshLayerSwitches from './MeshLayerSwitches.vue'
import MeshLegend from './MeshLegend.vue'

defineProps<{
  /** The sources' status, or null before the first read. */
  status: MeshStatus | null
  /** The basemap on screen. */
  ground: MeshGround
}>()

const expanded = ref(false)
const bodyId = useId()
</script>

<style scoped>
.mesh-legend-section {
  flex: none;
  /* As far below the search as the first row of any other pane. */
  padding-top: 9px;
}

.mesh-legend-section :deep(.mesh-legend-section-body) {
  display: grid;
  gap: 26px;
  /* Scrolls by itself, so the traffic below stays in sight. */
  max-height: 45vh;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--mesh-muted-ink, rgb(255 255 255 / 70%)) transparent;
  padding: 8px 24px 24px;
}
</style>
