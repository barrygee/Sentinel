<template>
  <!-- The data layers (APRS, repeaters) are chosen as lists from the left sidebar's
       FILTER sub-tabs and switched on/off in Settings › COMMS › Map Layers, and place
       names are a Settings switch too, so this rail holds only map navigation and
       annotation (range rings, the coordinate grid). Buttons drive the map via handlers passed from CommsView. -->
  <MapSideRail
    container-id="comms-side-menu"
    accessible-name="Comms map controls"
    layers-button-id="comms-layers-btn"
    layers-panel-id="comms-layers-panel"
    :location-active="locationActive"
    @zoom-in="zoomIn"
    @zoom-out="zoomOut"
    @go-to-location="goToLocation"
  >
    <template #layers>
      <MapRailRangeRingsButton :active="rangeRingsActive" @click="toggleRangeRings" />
      <MapRailGridMenu
        button-id="comms-grid-btn"
        panel-id="comms-grid-panel"
        :selected-grid="selectedGrid"
        :position="userPosition"
        @select="selectGrid"
      />
    </template>
  </MapSideRail>
</template>

<script setup lang="ts">
import MapRailGridMenu from '@sentinel/map-kit/controls/map-rail/MapRailGridMenu.vue'
import MapRailRangeRingsButton from '@sentinel/map-kit/controls/map-rail/MapRailRangeRingsButton.vue'
import MapSideRail from '@sentinel/map-kit/controls/map-rail/MapSideRail.vue'
import type { GridSystemId } from '@sentinel/map-kit/utils/grids/gridSystem'

defineProps<{
  zoomIn: () => void
  zoomOut: () => void
  goToLocation: () => void
  toggleRangeRings: () => void
  rangeRingsActive: boolean
  /** Show a grid, or turn it off when it is the one showing. */
  selectGrid: (id: GridSystemId) => void
  /** The coordinate grid showing, or null when the grid is off. */
  selectedGrid: GridSystemId | null
  /** The operator's position as [longitude, latitude], or null when unknown. */
  userPosition: [number, number] | null
  locationActive: boolean
}>()
</script>
