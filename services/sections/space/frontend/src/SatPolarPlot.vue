<script setup lang="ts">
/**
 * One satellite's pass on a sky plot, with its live position while the pass
 * is under way. Used by the satellite accordion's POLAR PLOT section.
 */
import type { SkyPoint } from './spacePassesUtils'
import SkyPlotFrame from './skyPlot/SkyPlotFrame.vue'
import SkyPlotTrack from './skyPlot/SkyPlotTrack.vue'

defineProps<{
  /** Az/el samples across the pass (az: 0=N clockwise, el: 0=horizon..90=zenith). */
  track: SkyPoint[]
  /** Optional live satellite az/el to overlay (when the pass is in progress). */
  live?: SkyPoint | null
}>()
</script>

<template>
  <SkyPlotFrame accessible-label="Satellite sky track polar plot">
    <SkyPlotTrack :track="track" :live="live ?? null" />
  </SkyPlotFrame>
</template>
