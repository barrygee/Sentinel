<script setup lang="ts">
/**
 * The Space rail's view switch: MAP (the flat map) and GLOBE (the 3D globe)
 * as two icon buttons, exactly one selected — the view showing — so the rail
 * says which view is on rather than only where a press would go.
 */
import type { SpaceViewMode } from './stores/space'
import SpaceViewModeOption from './SpaceViewModeOption.vue'

defineProps<{
  /** The view now showing. */
  mode: SpaceViewMode
}>()

const emit = defineEmits<{
  /** The operator picked the other view. */
  select: [mode: SpaceViewMode]
}>()
</script>

<template>
  <SpaceViewModeOption
    id="space-view-map-btn"
    label="MAP"
    :active="mode === '2d'"
    @select="emit('select', '2d')"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <!-- A folded flat map. -->
      <path
        d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
      <path d="M9 4 V18 M15 6 V20" stroke="currentColor" stroke-width="1.4" />
    </svg>
  </SpaceViewModeOption>
  <SpaceViewModeOption
    id="space-view-globe-btn"
    label="GLOBE"
    :active="mode === '3d'"
    @select="emit('select', '3d')"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <!-- A plain sphere: an outline and one meridian. -->
      <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.6" />
      <ellipse cx="12" cy="12" rx="3.5" ry="8" stroke="currentColor" stroke-width="1.6" />
    </svg>
  </SpaceViewModeOption>
</template>
