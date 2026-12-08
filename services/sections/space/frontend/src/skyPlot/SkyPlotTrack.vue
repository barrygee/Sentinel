<script setup lang="ts">
/**
 * One satellite's pass on a `SkyPlotFrame`: the arc, a filled dot where it
 * rises (AOS), a ring where it sets (LOS) and, while the pass is under way,
 * the satellite's live position. A muted track is drawn thinner in dim ink
 * with no rise/set markers, so a highlighted one stands out among several.
 */
import { computed } from 'vue'
import type { SkyPoint } from '../spacePassesUtils'
import { projectSkyPoint, skyTrackPolylinePoints } from './skyPlotGeometry'

const props = withDefaults(
  defineProps<{
    /** Look-angles across the pass, AOS first. */
    track: readonly SkyPoint[]
    /** The satellite's live look-angle, or null when it isn't in this pass now. */
    live?: SkyPoint | null
    /** Draw it dim, behind a highlighted track. */
    muted?: boolean
  }>(),
  { live: null, muted: false },
)

const polylinePoints = computed(() => skyTrackPolylinePoints(props.track))

const endpoints = computed(() => {
  if (props.track.length < 2) return null
  return {
    aos: projectSkyPoint(props.track[0]!),
    los: projectSkyPoint(props.track[props.track.length - 1]!),
  }
})

const livePosition = computed(() => (props.live ? projectSkyPoint(props.live) : null))
</script>

<template>
  <g class="spp-polar-group" :class="{ 'spp-polar-group--muted': muted }">
    <polyline v-if="track.length > 1" :points="polylinePoints" class="spp-polar-track" />
    <template v-if="endpoints && !muted">
      <circle :cx="endpoints.aos[0]" :cy="endpoints.aos[1]" r="3" class="spp-polar-aos" />
      <circle :cx="endpoints.los[0]" :cy="endpoints.los[1]" r="3" class="spp-polar-los" />
    </template>
    <g v-if="livePosition">
      <circle
        v-if="!muted"
        :cx="livePosition[0]"
        :cy="livePosition[1]"
        r="6"
        class="spp-polar-sat-halo"
      />
      <circle
        :cx="livePosition[0]"
        :cy="livePosition[1]"
        :r="muted ? 2.5 : 3.5"
        class="spp-polar-sat"
      />
    </g>
  </g>
</template>

<style scoped>
.spp-polar-track {
  fill: none;
  stroke: var(--accent-text);
  stroke-width: 1.75;
  stroke-linejoin: round;
  stroke-linecap: round;
  opacity: 0.9;
}

.spp-polar-aos,
.spp-polar-sat {
  fill: var(--accent-text);
}

.spp-polar-los {
  fill: none;
  stroke: var(--accent-text);
  stroke-width: 1.25;
}

.spp-polar-sat-halo {
  fill: var(--accent-text);
  opacity: 0.22;
}

.spp-polar-group--muted .spp-polar-track {
  stroke: rgba(var(--ink-rgb), 0.35);
  stroke-width: 1.25;
  opacity: 1;
}

.spp-polar-group--muted .spp-polar-sat {
  fill: rgba(var(--ink-rgb), 0.55);
}
</style>
