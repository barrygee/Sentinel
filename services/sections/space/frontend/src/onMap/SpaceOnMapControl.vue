<script setup lang="ts">
/**
 * The FILTER pane's ON MAP section, wired to the Space store: it lists the
 * added satellites (`spaceStore.mapSatellites`).
 * Pointing at a row hands that satellite the ground track
 * (`setHoveredSatellite`), × takes it off (`removeMapSatellite`) and "Remove
 * all" clears them (`clearMapSatellites`). Selecting is the caller's job
 * (`select`), since it needs the map's satellite control.
 */
import { computed, onBeforeUnmount } from 'vue'
import { useSpaceStore } from '../stores/space'
import SpaceOnMapSection, { type OnMapSatellite } from './SpaceOnMapSection.vue'

const props = defineProps<{
  /** The line shown under a satellite's name (its category and NORAD id). */
  describe: (noradId: string) => string
}>()

const emit = defineEmits<{
  /** The operator picked a satellite: select it and fly to it. */
  select: [noradId: string, name: string]
}>()

const spaceStore = useSpaceStore()

const added = computed<OnMapSatellite[]>(() =>
  Object.entries(spaceStore.mapSatellites).map(([noradId, name]) => ({
    noradId,
    name,
    secondary: props.describe(noradId),
  })),
)

// Whether this section set the current hover, so going away never clears a
// hover the map or globe set.
let sectionHovered = false

function hover(noradId: string | null): void {
  sectionHovered = noradId !== null
  spaceStore.setHoveredSatellite(noradId)
}

function select(satellite: OnMapSatellite): void {
  emit('select', satellite.noradId, satellite.name)
}

function remove(noradId: string): void {
  spaceStore.removeMapSatellite(noradId)
  sectionHovered = false
}

function clearAll(): void {
  spaceStore.clearMapSatellites()
  sectionHovered = false
}

onBeforeUnmount(() => {
  if (sectionHovered) hover(null)
})
</script>

<template>
  <SpaceOnMapSection
    v-model:expanded="spaceStore.onMapSectionExpanded"
    :added="added"
    @select="select"
    @remove="remove"
    @clear-all="clearAll"
    @hover="hover"
  />
</template>
