<script setup lang="ts">
/**
 * One of the Space rail's view buttons (MAP or GLOBE): an icon (the default
 * slot), highlighted with the rail's active style while its view shows, with
 * its label as the hover tooltip and accessible name. `aria-pressed` says
 * which one is on. Pressing the one already showing does nothing, so exactly
 * one of the pair is ever selected.
 */
import BaseIconButton from '@sentinel/ui/base/BaseIconButton.vue'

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
  <BaseIconButton
    class="sm-btn"
    style="--ba-rail-transition: color 0.15s ease"
    :class="{ active }"
    :active="active"
    :aria-pressed="active"
    tooltip-side="left"
    :tooltip="label"
    :accessible-name="label"
    @click="choose"
  >
    <slot />
  </BaseIconButton>
</template>
