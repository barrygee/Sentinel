<template>
  <MeshPane heading="LEGEND">
    <div class="mesh-legend-pane-content">
      <MeshDetailSection heading="Status">
        <MeshStatusStrip :status="status" />
      </MeshDetailSection>
      <MeshLegend :ground="ground" />
      <MeshDetailSection heading="Show on the map">
        <MeshLayerSwitches />
      </MeshDetailSection>
    </div>
  </MeshPane>
</template>

<script setup lang="ts">
/** The mesh at a glance, what its symbols on the map mean, and what else is drawn there. */
import type { MeshStatus } from '../api/meshTypes'
import MeshPane from '../MeshPane.vue'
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
</script>

<style scoped>
.mesh-legend-pane-content {
  display: grid;
  gap: 26px;
  padding: 0 24px 24px;
}
</style>
