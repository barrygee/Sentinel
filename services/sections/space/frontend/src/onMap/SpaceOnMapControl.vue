<script setup lang="ts">
/**
 * The FILTER pane's ON THE MAP section, wired to the Space store: it lists the
 * added satellites (`spaceStore.mapSatellites`).
 * Pointing at a row hands that satellite the ground track
 * (`setHoveredSatellite`) and × takes it off (`removeMapSatellite`). Under the
 * list a sky plot shows the next pass of every satellite on the map (the
 * selected one too), highlighting the one pointed at on the map, globe or
 * list, else the selected one. Opening a row is the caller's job
 * (`toggle`, with the open row as `expandedNoradId` and its body in the
 * `accordion` slot), since the FILTER pane owns the one open satellite.
 */
import { computed, onBeforeUnmount } from 'vue'
import { useSelectedSatellite } from '../composables/useSelectedSatellite'
import type { SatelliteControl } from '../controls/satellite/SatelliteControl'
import { useSpaceStore } from '../stores/space'
import {
  currentOrNextPass,
  highlightedNoradId,
  isPassUnderWay,
  liveSkyPointOnPass,
} from './onMapSkyPlot'
import SpaceOnMapSection, { type OnMapSatellite } from './SpaceOnMapSection.vue'
import SpaceOnMapSkyPlot, { type SkyPlotSatellite } from './SpaceOnMapSkyPlot.vue'
import { useOnMapPasses } from './useOnMapPasses'

const props = defineProps<{
  /** The line shown under a satellite's name (its category and NORAD id). */
  describe: (noradId: string) => string
  /** The NORAD id of the row whose accordion is open here, or ''. */
  expandedNoradId: string
  /** The map's satellite control (null until the map is up): says which satellite is selected. */
  satelliteControl: SatelliteControl | null
  /** The observer's `[lon, lat]`, or null when unset: passes are computed from it. */
  getUserLocation: () => [number, number] | null
}>()

defineSlots<{
  /** The open row's accordion body. */
  accordion?: () => unknown
}>()

const emit = defineEmits<{
  /** The operator opened or shut a satellite's row. */
  toggle: [noradId: string, name: string]
  /** Whether the FILTER results below have too little room to show (see `useResultsRoom`). */
  cramped: [cramped: boolean]
}>()

const spaceStore = useSpaceStore()

const added = computed<OnMapSatellite[]>(() =>
  Object.entries(spaceStore.mapSatellites).map(([noradId, name]) => ({
    noradId,
    name,
    secondary: props.describe(noradId),
  })),
)

const selected = useSelectedSatellite(() => props.satelliteControl)

// Every satellite drawn on the map: the selected one first, then the added ones.
const plotCandidates = computed<{ noradId: string; name: string }[]>(() => {
  const candidates = selected.value ? [selected.value] : []
  for (const satellite of added.value) {
    if (satellite.noradId !== selected.value?.noradId) candidates.push(satellite)
  }
  return candidates
})

const { passesByNoradId, now, locationKnown } = useOnMapPasses(
  computed(() => plotCandidates.value.map((satellite) => satellite.noradId)),
  () => props.getUserLocation(),
)

const skyPlotSatellites = computed<SkyPlotSatellite[]>(() =>
  plotCandidates.value.flatMap((satellite) => {
    const pass = currentOrNextPass(passesByNoradId.value.get(satellite.noradId) ?? [], now.value)
    if (!pass?.sky_track || pass.sky_track.length < 2) return []
    return [
      {
        ...satellite,
        pass,
        underWay: isPassUnderWay(pass, now.value),
        live: liveSkyPointOnPass(pass, now.value),
      },
    ]
  }),
)

const skyPlotHighlighted = computed(() => {
  const noradId = highlightedNoradId(
    plotCandidates.value.map((satellite) => satellite.noradId),
    spaceStore.hoveredNoradId,
    selected.value?.noradId ?? null,
  )
  /* v8 ignore start -- the plot only renders with at least one satellite added, so
     there is always a candidate to highlight and the find cannot miss. */
  return plotCandidates.value.find((satellite) => satellite.noradId === noradId) ?? null
  /* v8 ignore stop */
})

const skyPlotEmptyMessage = computed(() => {
  if (!locationKnown.value) return 'SET LOCATION TO PLOT PASSES'
  const fetched = plotCandidates.value.some((satellite) =>
    passesByNoradId.value.has(satellite.noradId),
  )
  return fetched ? 'NO UPCOMING PASSES TO PLOT' : 'COMPUTING ARCS…'
})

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
    @hover="hover"
    @cramped="emit('cramped', $event)"
  >
    <template #accordion><slot name="accordion" /></template>
    <template #skyPlot>
      <SpaceOnMapSkyPlot
        :satellites="skyPlotSatellites"
        :highlighted="skyPlotHighlighted"
        :empty-message="skyPlotEmptyMessage"
      />
    </template>
  </SpaceOnMapSection>
</template>
