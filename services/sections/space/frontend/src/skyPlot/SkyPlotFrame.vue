<script setup lang="ts">
/**
 * The empty sky plot: horizon, 30° and 60° elevation rings, the cardinal
 * cross and N / E / S / W. Whatever goes on it (pass arcs, live markers) is
 * drawn in the default slot, in the same SVG space (`skyPlotGeometry`).
 */
import {
  SKY_PLOT_CENTRE as CENTRE,
  SKY_PLOT_HORIZON_RADIUS as HORIZON,
  SKY_PLOT_SIZE as SIZE,
  elevationRadius,
} from './skyPlotGeometry'

defineProps<{
  /** What the plot shows, for screen readers. */
  accessibleLabel: string
}>()

defineSlots<{
  /** SVG content drawn over the rings and under the cardinal labels. */
  default?: () => unknown
}>()

// How far the cardinal labels sit in from the edge.
const LABEL_INSET = 12
</script>

<template>
  <div class="spp-polar">
    <svg
      :viewBox="`0 0 ${SIZE} ${SIZE}`"
      class="spp-polar-svg"
      role="img"
      :aria-label="accessibleLabel"
    >
      <circle
        :cx="CENTRE"
        :cy="CENTRE"
        :r="elevationRadius(0)"
        class="spp-polar-ring spp-polar-ring--horizon"
      />
      <circle :cx="CENTRE" :cy="CENTRE" :r="elevationRadius(30)" class="spp-polar-ring" />
      <circle :cx="CENTRE" :cy="CENTRE" :r="elevationRadius(60)" class="spp-polar-ring" />
      <line
        :x1="CENTRE"
        :y1="CENTRE - HORIZON"
        :x2="CENTRE"
        :y2="CENTRE + HORIZON"
        class="spp-polar-axis"
      />
      <line
        :x1="CENTRE - HORIZON"
        :y1="CENTRE"
        :x2="CENTRE + HORIZON"
        :y2="CENTRE"
        class="spp-polar-axis"
      />

      <slot />

      <text :x="CENTRE" :y="LABEL_INSET" class="spp-polar-label">N</text>
      <text :x="SIZE - LABEL_INSET" :y="CENTRE + 3" class="spp-polar-label" text-anchor="end">
        E
      </text>
      <text :x="CENTRE" :y="SIZE - LABEL_INSET + 6" class="spp-polar-label">S</text>
      <text :x="LABEL_INSET" :y="CENTRE + 3" class="spp-polar-label" text-anchor="start">W</text>
    </svg>
  </div>
</template>

<style scoped>
.spp-polar {
  display: flex;
  justify-content: center;
  padding: 4px 0 2px 0;
}

.spp-polar-svg {
  width: 100%;
  max-width: 220px;
  height: auto;
}

.spp-polar-ring {
  fill: none;
  stroke: rgba(var(--ink-rgb), 0.12);
  stroke-width: 1;
}

.spp-polar-ring--horizon {
  stroke: rgba(var(--ink-rgb), 0.25);
}

.spp-polar-axis {
  stroke: rgba(var(--ink-rgb), 0.08);
  stroke-width: 1;
}

.spp-polar-label {
  fill: rgba(var(--ink-rgb), 0.4);
  font-family: var(--font-primary);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-anchor: middle;
}
</style>
