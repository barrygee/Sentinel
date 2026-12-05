<script setup lang="ts">
/**
 * The Space section's 3D view: the globe laid over the flat map, with the
 * selected satellite and any added ones at their real altitude.
 *
 * The flat map stays mounted underneath, so everything that hangs off its
 * satellite control keeps working in 3D: the FILTER and PASSES panes, follow,
 * pass alerts, auto-tune and alert click-through. Clicking a satellite on the
 * globe selects it, as a click in the FILTER list does. Only one ground track
 * shows: the satellite under the pointer's, otherwise the selected one's.
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import BaseWarningNotice from '@sentinel/ui/base/BaseWarningNotice.vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import type { SatelliteControl } from './controls/satellite/SatelliteControl'
import type { MapSatellite } from './composables/useMapSatellites'
import { useGlobeViewInsets } from './composables/useGlobeViewInsets'
import type { GlobeStatus } from './composables/useGlobeScene'
import SpaceGlobeStage from './globe/SpaceGlobeStage.vue'
import { useSpaceStore } from './stores/space'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'

const props = defineProps<{
  /** The map's satellite control (null until the map is up). */
  satelliteControl: SatelliteControl | null
  /** Every satellite to draw: the selected one first, then the added ones. */
  satellites: MapSatellite[]
  /** The one satellite whose ground track shows (hovered, else selected), or null. */
  trackOwnerNoradId: string | null
  trackVisible: boolean
  footprintVisible: boolean
  /** The satellite the map is following (the globe follows it too), or null. */
  followedNoradId: string | null
}>()

const spaceStore = useSpaceStore()
const stage = ref<InstanceType<typeof SpaceGlobeStage> | null>(null)
const themeStore = useThemeStore()
const root = ref<HTMLElement | null>(null)
// The side panel and rails sit over the globe: centre it in what they leave.
const viewInsets = useGlobeViewInsets(root)
const status = ref<GlobeStatus>('loading')

const { location } = useUserLocation()
const home = computed(() =>
  location.value ? { lat: location.value.lat, lon: location.value.lon } : null,
)

// A satellite picked anywhere (the FILTER list, an alert, a click here) is
// flown to: the scene waits for its first position itself, so the camera sets
// off the moment it is drawn, not on the next poll.
useDocumentEvent('satellite-selected', (event: Event) => {
  const { noradId } = (event as CustomEvent<{ noradId?: string }>).detail ?? {}
  if (noradId) stage.value?.flyToSatellite(noradId)
})

function onSelect(noradId: string | null): void {
  if (!noradId) return
  const satellite = props.satellites.find((each) => each.noradId === noradId)
  if (!satellite) return
  if (!satellite.active) props.satelliteControl?.switchSatellite(noradId, satellite.name)
  stage.value?.flyToSatellite(noradId)
}

// Pointing at a marker hands it the ground track until the pointer leaves it.
function onHover(noradId: string | null): void {
  if (spaceStore.hoveredNoradId !== noradId) spaceStore.setHoveredSatellite(noradId)
}

// Leaving the globe (back to the flat map) must not leave a hover behind.
onBeforeUnmount(() => onHover(null))

defineExpose({
  zoomIn: () => stage.value?.zoomIn(),
  zoomOut: () => stage.value?.zoomOut(),
  goHome: () => stage.value?.goHome(),
  flyToSatellite: (noradId: string) => stage.value?.flyToSatellite(noradId) ?? false,
})
</script>

<template>
  <div id="space-globe" ref="root" class="theme-dark">
    <!-- Keyed on the map style: the globe reads its palette when it is built
         (earthTexture.ts), so a style change builds it again. -->
    <SpaceGlobeStage
      :key="themeStore.mapTheme"
      ref="stage"
      :home="home"
      :satellites="satellites"
      :track-visible="trackVisible"
      :track-owner-norad-id="trackOwnerNoradId"
      :footprint-visible="footprintVisible"
      :auto-rotate="spaceStore.globeAutoRotate"
      :followed-norad-id="followedNoradId"
      :view-insets="viewInsets"
      @status-change="status = $event"
      @select="onSelect"
      @hover="onHover"
    />
    <div v-if="status === 'unavailable'" class="space-globe-unavailable">
      <BaseWarningNotice
        message="The 3D globe needs WebGL, which this browser or device doesn't provide. Switch back to the flat map from the right-hand rail."
      />
    </div>
  </div>
</template>

<style scoped>
/* Over the flat map, under the map's rails and panels (which sit above the
   map canvas at their own z-index). The globe's own space colour, so there
   is no flash of map while it fades in. */
#space-globe {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  background: #0d0f14;
}

.space-globe-unavailable {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 0 16px;
}
</style>
