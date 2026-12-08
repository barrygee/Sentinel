<script setup lang="ts">
/**
 * The ON THE MAP sky plot: one polar plot with every plotted satellite's
 * current or next pass. The highlighted satellite's arc is drawn in the
 * accent colour with its rise / set markers and live position, over the
 * others' dim arcs; its name, pass time and peak elevation head the plot.
 * Only draws what it is given: `SpaceOnMapControl` works out which
 * satellites, which passes and which is highlighted.
 */
import { computed } from 'vue'
import SkyPlotFrame from '../skyPlot/SkyPlotFrame.vue'
import SkyPlotTrack from '../skyPlot/SkyPlotTrack.vue'
import type { AccPass, SkyPoint } from '../spacePassesUtils'
import { formatPassDate, formatPassTime } from '../utils/satelliteUtils'
import '../SatelliteAccordion.css'

/** One satellite's arc on the plot. */
export interface SkyPlotSatellite {
  noradId: string
  name: string
  /** The pass drawn: under way, or the next to rise. */
  pass: AccPass
  /** Whether that pass is under way now. */
  underWay: boolean
  /** Where it is on the pass now, or null when the pass isn't under way. */
  live: SkyPoint | null
}

const props = defineProps<{
  /** The satellites with a pass to draw. */
  satellites: SkyPlotSatellite[]
  /**
   * The satellite to draw in the accent colour, or null. When it has no pass
   * in `satellites`, the heading says so and every arc is drawn dim.
   */
  highlighted: { noradId: string; name: string } | null
  /** Why nothing is drawn, shown in place of the plot when `satellites` is empty. */
  emptyMessage: string
}>()

const highlightedArc = computed(
  () =>
    props.satellites.find((satellite) => satellite.noradId === props.highlighted?.noradId) ?? null,
)
// Drawn first so the highlighted arc lands on top of them.
const muted = computed(() =>
  props.satellites.filter((satellite) => satellite !== highlightedArc.value),
)

const title = computed(() => {
  const satellite = highlightedArc.value
  if (!satellite) {
    return props.highlighted ? `${props.highlighted.name} · NO UPCOMING PASS` : 'NEXT PASS'
  }
  const label = satellite.underWay ? 'CURRENT PASS' : 'NEXT PASS'
  return `${satellite.name} · ${label} · ${formatPassDate(satellite.pass.aos_utc)} ${formatPassTime(satellite.pass.aos_utc)}`
})

const accessibleLabel = computed(() => {
  const count = props.satellites.length
  const others = count > 1 ? `, and ${count - 1} other satellite pass${count > 2 ? 'es' : ''}` : ''
  return highlightedArc.value
    ? `Sky plot: ${title.value}, highest ${highlightedArc.value.pass.max_elevation_deg.toFixed(0)}°${others}`
    : `Sky plot: ${title.value}, ${count} satellite pass${count === 1 ? '' : 'es'}`
})
</script>

<template>
  <div class="sat-acc-section sat-acc-section--polar space-on-map-sky-plot">
    <div class="sat-acc-section-title sat-acc-polar-title">
      <span class="space-on-map-sky-plot-title">{{ title }}</span>
      <span v-if="highlightedArc" class="sat-acc-polar-maxel"
        >MAX {{ highlightedArc.pass.max_elevation_deg.toFixed(0) }}°</span
      >
    </div>
    <SkyPlotFrame v-if="satellites.length > 0" :accessible-label="accessibleLabel">
      <SkyPlotTrack
        v-for="satellite in muted"
        :key="satellite.noradId"
        :track="satellite.pass.sky_track ?? []"
        :live="satellite.live"
        muted
      />
      <SkyPlotTrack
        v-if="highlightedArc"
        :key="highlightedArc.noradId"
        :track="highlightedArc.pass.sky_track ?? []"
        :live="highlightedArc.live"
      />
    </SkyPlotFrame>
    <div v-else class="sat-acc-polar-empty">{{ emptyMessage }}</div>
  </div>
</template>

<style scoped>
/* A long satellite name must not push MAX off the row. */
.space-on-map-sky-plot-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
