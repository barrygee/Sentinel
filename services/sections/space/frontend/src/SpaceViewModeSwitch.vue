<script setup lang="ts">
/**
 * The MAP / GLOBE options inside the Space rail's VIEW panel: two icon
 * sub-buttons, exactly one selected — the view showing.
 */
import type { SpaceViewMode } from './stores/space'
import SpaceGlobeViewIcon from './SpaceGlobeViewIcon.vue'
import SpaceMapViewIcon from './SpaceMapViewIcon.vue'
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
    <SpaceMapViewIcon />
  </SpaceViewModeOption>
  <SpaceViewModeOption
    id="space-view-globe-btn"
    label="GLOBE"
    :active="mode === '3d'"
    @select="emit('select', '3d')"
  >
    <SpaceGlobeViewIcon />
  </SpaceViewModeOption>
</template>
