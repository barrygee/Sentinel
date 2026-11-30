<template>
  <MapRailLayerButton
    :tooltip="locator ? `GRID LOCATOR — YOU: ${locator}` : 'GRID LOCATOR'"
    :accessible-name="
      locator ? `Maidenhead grid locator, your square ${locator}` : 'Maidenhead grid locator'
    "
    :active="active"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" stroke="currentColor" stroke-width="1.5" />
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="currentColor" stroke-width="1" />
      <rect x="9" y="9" width="6" height="6" fill="currentColor" />
    </svg>
  </MapRailLayerButton>
</template>

<script setup lang="ts">
/**
 * `MapRailGridLocatorButton` — the Maidenhead grid switch. Its tooltip and
 * accessible name carry the operator's own locator, so the square is
 * available to screen-reader users without reading it off the map. The
 * click falls through to the button.
 */
import MapRailLayerButton from '@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue'

defineProps<{
  /** The grid is on. */
  active: boolean
  /** The operator's locator (e.g. `IO91pm`), or null when their position is unknown. */
  locator: string | null
}>()
</script>
