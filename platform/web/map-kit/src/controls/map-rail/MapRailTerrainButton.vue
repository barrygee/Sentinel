<template>
  <MapRailLayerButton
    :tooltip="basemapStore.terrainAvailable ? 'TERRAIN' : TERRAIN_UNAVAILABLE_TOOLTIP"
    accessible-name="Terrain contour lines"
    :active="basemapStore.layers.terrain"
    :disabled="!basemapStore.terrainAvailable"
    @click="toggleTerrain"
  >
    <TerrainIcon />
  </MapRailLayerButton>
</template>

<script setup lang="ts">
/**
 * `MapRailTerrainButton` — contour lines from the local elevation archive. A
 * shared base-map layer, so the choice follows the operator to the other maps.
 * Disabled when the server has no terrain tiles, with the tooltip saying where
 * to get them: a fresh install has none until a terrain area is downloaded.
 */
import { useBasemapStore } from '@sentinel/shell-api/stores/basemap'
import TerrainIcon from '@sentinel/ui/icons/TerrainIcon.vue'
import MapRailLayerButton from '@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue'

/** Says what to do, not just what is wrong: "not installed" left people stuck. */
const TERRAIN_UNAVAILABLE_TOOLTIP = 'NO TERRAIN — DOWNLOAD IN SETTINGS › OFFLINE MAPS'

const basemapStore = useBasemapStore()

/** Flip the shared terrain layer; every map watches the store and follows. */
function toggleTerrain(): void {
  basemapStore.setLayer('terrain', !basemapStore.layers.terrain)
}
</script>
