<script setup lang="ts">
/**
 * The Space rail's AUTO-ROTATE switch, shown while the 3D globe is up: turns
 * the globe slowly on its own. A toggle button (`aria-pressed` while it
 * turns), so it is also the way to stop the motion.
 */
import BaseIconButton from '@sentinel/ui/base/BaseIconButton.vue'

defineProps<{
  /** True while the globe is turning. */
  active: boolean
}>()

const emit = defineEmits<{
  /** The operator pressed the switch. */
  toggle: []
}>()
</script>

<template>
  <BaseIconButton
    id="space-globe-rotate-btn"
    class="sm-btn"
    style="--ba-rail-transition: color 0.15s ease"
    :class="{ active }"
    :active="active"
    :aria-pressed="active"
    tooltip-side="left"
    tooltip="AUTO-ROTATE"
    accessible-name="Auto-rotate globe"
    @click="emit('toggle')"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <!-- An arrow curving round: three-quarters of a circle and its head. -->
      <path
        d="M19.5 12 A7.5 7.5 0 1 1 15.2 5.2"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      />
      <path
        d="M14.2 2.8 L17.6 5.6 L14 8.2"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </BaseIconButton>
</template>
