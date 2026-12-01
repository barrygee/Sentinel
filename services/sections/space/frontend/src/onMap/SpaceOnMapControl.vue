<script setup lang="ts">
/**
 * The FILTER pane's ON THE MAP section, wired to the Space store: it lists the
 * added satellites (`spaceStore.mapSatellites`).
 * Pointing at a row hands that satellite the ground track
 * (`setHoveredSatellite`), × takes it off (`removeMapSatellite`) and "Remove
 * all" clears them (`clearMapSatellites`). Opening a row is the caller's job
 * (`toggle`, with the open row as `expandedNoradId` and its body in the
 * `accordion` slot), since the FILTER pane owns the one open satellite.
 */
import { computed, onBeforeUnmount } from 'vue'
import { useSpaceStore } from '../stores/space'
import SpaceOnMapSection, { type OnMapSatellite } from './SpaceOnMapSection.vue'

const props = defineProps<{
  /** The line shown under a satellite's name (its category and NORAD id). */
  describe: (noradId: string) => string
  /** The NORAD id of the row whose accordion is open here, or ''. */
  expandedNoradId: string
}>()

defineSlots<{
  /** The open row's accordion body. */
  accordion?: () => unknown
}>()

const emit = defineEmits<{
  /** The operator opened or shut a satellite's row. */
  toggle: [noradId: string, name: string]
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

function toggle(satellite: OnMapSatellite): void {
  emit('toggle', satellite.noradId, satellite.name)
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
    :expanded-norad-id="expandedNoradId"
    @toggle="toggle"
    @remove="remove"
    @clear-all="clearAll"
    @hover="hover"
  >
    <template #accordion><slot name="accordion" /></template>
  </SpaceOnMapSection>
</template>
