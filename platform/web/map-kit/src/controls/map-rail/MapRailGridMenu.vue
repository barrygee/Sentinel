<template>
  <IconRailAccordion :panel-id="panelId">
    <template #trigger="{ open: gridPanelOpen, toggle: toggleGridPanel }">
      <MapRailLayerButton
        :id="buttonId"
        tooltip="GRID"
        :accessible-name="triggerName"
        :active="selectedGrid !== null"
        :aria-controls="panelId"
        :aria-expanded="gridPanelOpen"
        @click="toggleGridPanel"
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
    <template #panel>
      <MapRailGridOptionButton
        v-for="gridSystem in GRID_SYSTEMS"
        :key="gridSystem.id"
        :grid-system="gridSystem"
        :active="gridSystem.id === selectedGrid"
        :reference="position && gridSystem.referenceForPosition(position[0], position[1])"
        @click="emit('select', gridSystem.id)"
      />
    </template>
  </IconRailAccordion>
</template>

<script setup lang="ts">
/**
 * `MapRailGridMenu` — the GRID button in a map rail's MAP LAYERS panel. It opens
 * a sub-panel with one button per coordinate grid, of which at most one is on.
 * The button lights up while a grid is on, and its accessible name says which.
 */
import { computed, onMounted } from 'vue'
import type { GridSystemId } from '@sentinel/map-kit/utils/grids/gridSystem'
import { GRID_SYSTEMS, gridSystemForId } from '@sentinel/map-kit/utils/grids/gridSystems'
import MapRailGridOptionButton from '@sentinel/map-kit/controls/map-rail/MapRailGridOptionButton.vue'
import MapRailLayerButton from '@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue'
import IconRailAccordion from '@sentinel/ui/base/IconRailAccordion.vue'

/** The option buttons' font (`.grid-option-glyph` in MapRailGridOptionButton). */
const OPTION_FONT = "500 12px 'Barlow Condensed'"

const props = defineProps<{
  /** The GRID button's `id`. */
  buttonId: string
  /** The sub-panel's `id`. */
  panelId: string
  /** The grid showing, or null when the grid is off. */
  selectedGrid: GridSystemId | null
  /** The operator's position as [longitude, latitude], or null when unknown. */
  position: [number, number] | null
}>()

const emit = defineEmits<{
  /** The operator pressed a grid (pressing the one showing means "turn it off"). */
  select: [id: GridSystemId]
}>()

const triggerName = computed(
  () => `Grid: ${gridSystemForId(props.selectedGrid)?.accessibleLabel ?? 'off'}`,
)

// Browsers fetch a font only once text in it is shown, and the panel starts hidden:
// without this the names open in a wider fallback font and then visibly shrink.
// A font that fails to load leaves the fallback, so there is nothing to handle.
// (jsdom has no `document.fonts`.)
onMounted(() => {
  document.fonts?.load(OPTION_FONT).catch(() => undefined)
})
</script>
