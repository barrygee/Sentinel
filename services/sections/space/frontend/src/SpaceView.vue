<template>
  <div id="map-wrap" data-domain="space">
    <h1 class="sr-only">Space — satellite tracking</h1>
    <!-- Maps first, then satellite data (the getting-started order). The globe
         needs no tiles, so the tiles card stands in for the flat map only.
         Either card replaces the section: nothing behind it is mounted. -->
    <MapTilesGate domain="space" :needs-tiles="spaceStore.viewMode !== '3d'">
      <SpaceTleGate>
        <SpaceMap
          ref="spaceMapRef"
          :satellites="live.satellites.value"
          :track-owner-norad-id="live.trackOwnerNoradId.value"
          :track-visible="live.trackVisible.value"
          :footprint-visible="live.footprintVisible.value"
        />
        <SpaceGlobeView
          v-if="spaceStore.viewMode === '3d'"
          ref="spaceGlobeRef"
          :satellite-control="satelliteControl"
          :satellites="live.satellites.value"
          :track-owner-norad-id="live.trackOwnerNoradId.value"
          :track-visible="live.trackVisible.value"
          :footprint-visible="live.footprintVisible.value"
          :followed-norad-id="live.followedNoradId.value"
        />
        <SpaceSideMenu :map-ref="spaceMapProxy" :globe-ref="spaceGlobeProxy" />
        <SatInfoPanel :satellite-control="satelliteControl" />
        <Teleport v-if="searchPaneReady" :to="sidebarPaneSelector('search')">
          <SpaceFilter
            ref="spaceFilterRef"
            :satellite-control="satelliteControl"
            :get-user-location="getUserLocation"
          />
        </Teleport>
        <Teleport v-if="passesPaneReady" :to="sidebarPaneSelector('passes')">
          <SpacePasses
            ref="spacePassesRef"
            :satellite-control="satelliteControl"
            :get-user-location="getUserLocation"
            :is-visible="true"
          />
        </Teleport>
      </SpaceTleGate>
    </MapTilesGate>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, markRaw, watch, onBeforeUnmount } from 'vue'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import SpaceMap from './SpaceMap.vue'
import SpaceGlobeView from './SpaceGlobeView.vue'
import { useSpaceStore } from './stores/space'
import SpaceSideMenu from './SpaceSideMenu.vue'
import SpaceFilter from './SpaceFilter.vue'
import SpacePasses from './SpacePasses.vue'
import SatInfoPanel from './SatInfoPanel.vue'
import MapTilesGate from '@sentinel/shell-api/overlays/MapTilesGate.vue'
import { useMapTilesState } from '@sentinel/shell-api/overlays/useMapTilesState'
import SpaceTleGate from './SpaceTleGate.vue'
import { sidebarPaneSelector } from '@sentinel/shell-api/constants/sidebarPanes'
import { useSidebarPaneTarget } from '@sentinel/shell-api/composables/useSidebarPaneTarget'
import type { SatelliteControl } from './controls/satellite/SatelliteControl'
import { useMapSatellites } from './composables/useMapSatellites'

const spaceMapRef = ref<InstanceType<typeof SpaceMap> | null>(null)
const spaceFilterRef = ref<InstanceType<typeof SpaceFilter> | null>(null)
const spacePassesRef = ref<InstanceType<typeof SpacePasses> | null>(null)
const spaceGlobeRef = ref<InstanceType<typeof SpaceGlobeView> | null>(null)
const spaceStore = useSpaceStore()
const mapTilesState = useMapTilesState()

/** Whether the gates let the section show: tiles for the flat map (the globe
 *  needs none) and satellite data for both. */
const sectionShown = computed(
  () =>
    spaceStore.tleDataState === 'present' &&
    (spaceStore.viewMode === '3d' || mapTilesState.value === 'available'),
)

// msb-pane-search / msb-pane-passes live in MapSidebar, a sibling of
// <RouterView> in App.vue — see useSidebarPaneTarget for why this waits
// rather than teleporting unconditionally.
const { ready: searchPaneReady } = useSidebarPaneTarget('search')
const { ready: passesPaneReady } = useSidebarPaneTarget('passes')

// Stable proxy — markRaw prevents Vue tracking mutations, so unmounting SpaceMap
// never triggers re-renders of sibling/child components via prop change.
const spaceMapProxy = markRaw({
  get current() {
    return spaceMapRef.value
  },
})

// The same kind of proxy for the 3D globe, null while the flat map is showing.
const spaceGlobeProxy = markRaw({
  get current() {
    return spaceGlobeRef.value
  },
})

// satelliteControl is updated imperatively (not via computed) so it never
// re-renders children during teardown when spaceMapRef goes null.
const satelliteControl = shallowRef<SatelliteControl | null>(null)

// Watch for satelliteControl becoming available, then stop watching so unmount
// of SpaceMap (which nulls spaceMapRef) never triggers a child re-render.
const stopWatch = watch(
  () => spaceMapRef.value?.satelliteControlReactive ?? null,
  (ctrl) => {
    // The source is only ever a truthy control or null (coerced via `?? null`),
    // and the watch stops on the first truthy value, so the callback never runs
    // with a falsy ctrl — the guard is defensive.
    /* v8 ignore start */
    if (ctrl) {
      satelliteControl.value = ctrl
      stopWatch()
    }
    /* v8 ignore stop */
  },
)
onBeforeUnmount(() => {
  stopWatch()
})

// The selected and added satellites, shared by the flat map and the globe so
// they are polled once while the section is open, whichever view shows — and
// not at all while a card stands in for the section.
const live = useMapSatellites(satelliteControl, sectionShown)

const { location: userLocation } = useUserLocation()

function getUserLocation(): [number, number] | null {
  const loc = userLocation.value
  return loc ? [loc.lon, loc.lat] : null
}

function onOpenSpaceSearch(): void {
  spaceFilterRef.value?.focus()
}

useDocumentEvent('open-space-search', onOpenSpaceSearch)
</script>
