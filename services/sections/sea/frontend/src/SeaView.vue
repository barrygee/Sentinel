<template>
  <div id="map-wrap" data-domain="sea">
    <h1 class="sr-only">Sea — live vessel tracking</h1>
    <SeaMap ref="seaMapRef" />
    <SeaSideMenu
      :zoom-in="zoomIn"
      :zoom-out="zoomOut"
      :go-to-location="goToLocation"
      :toggle-range-rings="toggleRangeRings"
      :range-rings-active="seaStore.overlayStates.rangeRings"
      :location-active="locationActive"
    />
    <NoMapTilesOverlay domain="sea" />
    <SeaSourceNotice v-if="!mapTilesMissing" :feed="seaStore.feed" />
    <!-- msb-pane-search lives in MapSidebar, a sibling of <RouterView> in
         App.vue — see useSidebarPaneTarget for why this waits rather than
         teleporting unconditionally. -->
    <Teleport v-if="searchPaneReady" :to="sidebarPaneSelector('search')">
      <SeaFilter />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import SeaMap from './SeaMap.vue'
import SeaSideMenu from './SeaSideMenu.vue'
import SeaFilter from './SeaFilter.vue'
import SeaSourceNotice from './SeaSourceNotice.vue'
import NoMapTilesOverlay from '@sentinel/shell-api/overlays/NoMapTilesOverlay.vue'
import { useMapTilesMissing } from '@sentinel/shell-api/overlays/useMapTilesMissing'
import { sidebarPaneSelector } from '@sentinel/shell-api/constants/sidebarPanes'
import { useSidebarPaneTarget } from '@sentinel/shell-api/composables/useSidebarPaneTarget'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import { useOffgridAisDecode } from './composables/useOffgridAisDecode'
import { useSeaStore } from './stores/sea'

/** Zoom level the map flies to when centring on the user's location. */
const LOCATE_ZOOM = 10

const seaStore = useSeaStore()
// With no map tiles, the map-tiles card comes first and the source notice waits.
const mapTilesMissing = useMapTilesMissing()
const seaMapRef = ref<InstanceType<typeof SeaMap> | null>(null)
const { ready: searchPaneReady } = useSidebarPaneTarget('search')
const { location: userLocation } = useUserLocation()
const locationActive = computed(() => userLocation.value !== null)
// The vessels come from an SDR: opening Sea tunes the designated radio to the
// AIS channels and starts decoding. It keeps
// running after this view unmounts — see the composable for why.
useOffgridAisDecode()

function getMap() {
  return seaMapRef.value?.getMap() ?? null
}

// ── side-menu handlers ─────────────────────────────────────────────────────
function zoomIn() {
  getMap()?.zoomIn()
}
function zoomOut() {
  getMap()?.zoomOut()
}
function goToLocation() {
  const map = getMap()
  const location = userLocation.value
  if (!map || !location) return
  map.flyTo({
    center: [location.lon, location.lat],
    zoom: Math.max(map.getZoom(), LOCATE_ZOOM),
    duration: 800,
  })
}
// The overlay is store-driven: the rail writes the store and the map's control
// follows it, so Settings › SEA › Map Layers and the rail can never disagree.
function toggleRangeRings() {
  seaStore.setOverlay('rangeRings', !seaStore.overlayStates.rangeRings)
}
</script>
