<template>
  <MapRailLayerButton
    class="grid-option"
    :tooltip="tooltip"
    :accessible-name="accessibleName"
    :active="active"
    :aria-pressed="active"
  >
    <span class="grid-option-glyph">{{ gridSystem.glyph }}</span>
  </MapRailLayerButton>
</template>

<script setup lang="ts">
/**
 * `MapRailGridOptionButton` — one coordinate grid in the GRID sub-panel. Its
 * tooltip and accessible name carry the operator's own reference, so it is
 * available to screen-reader users without reading it off the map. Without one,
 * a grid of a single country says where it can be used. The click falls through
 * to the button.
 */
import { computed } from 'vue'
import type { GridSystem } from '@sentinel/map-kit/utils/grids/gridSystem'
import MapRailLayerButton from '@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue'

const props = defineProps<{
  gridSystem: GridSystem
  /** This grid is showing. */
  active: boolean
  /** The operator's reference in this grid, or null when unknown or not covered. */
  reference: string | null
}>()

const tooltip = computed(() => {
  const { label, coverageNote } = props.gridSystem
  if (props.reference) return `${label} — YOU: ${props.reference}`
  return coverageNote ? `${label} — ${coverageNote.toUpperCase()}` : label
})

const accessibleName = computed(() => {
  const { accessibleLabel, coverageNote } = props.gridSystem
  if (props.reference) return `${accessibleLabel}, your square ${props.reference}`
  return coverageNote ? `${accessibleLabel}, ${coverageNote}` : accessibleLabel
})
</script>

<style scoped>
/* Only the red night theme fills an active rail button. Its usual fill is made for
   icons; behind text this small it has to be darker to keep a 4.5:1 contrast. */
.grid-option {
  --ba-rail-active-bg: rgba(var(--accent-rgb), 0.11);
}

/* MapRailGridMenu loads this font early (OPTION_FONT): keep the two the same. */
.grid-option-glyph {
  font-family: 'Barlow Condensed', 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.04em;
}
</style>
