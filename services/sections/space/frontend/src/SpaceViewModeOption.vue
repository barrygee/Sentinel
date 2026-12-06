<script setup lang="ts">
/**
 * One option in the Space rail's VIEW panel (MAP or GLOBE): an icon sub-button
 * (the default slot), drawn like MAP LAYERS' overlay switches and highlighted
 * while its view shows, with its label as the hover tooltip and accessible
 * name. `aria-pressed` says which one is on. Pressing the one already showing
 * does nothing, so exactly one of the pair is ever selected.
 */
import MapRailLayerButton from '@sentinel/map-kit/controls/map-rail/MapRailLayerButton.vue'

const props = defineProps<{
  /** The hover tooltip and accessible name, e.g. MAP. */
  label: string
  /** This option's view is showing. */
  active: boolean
}>()

const emit = defineEmits<{
  /** The operator picked this option while it was not already showing. */
  select: []
}>()

function choose(): void {
  if (!props.active) emit('select')
}
</script>

<template>
  <MapRailLayerButton
    :active="active"
    :aria-pressed="active"
    :tooltip="label"
    :accessible-name="label"
    @click="choose"
  >
    <slot />
  </MapRailLayerButton>
</template>
