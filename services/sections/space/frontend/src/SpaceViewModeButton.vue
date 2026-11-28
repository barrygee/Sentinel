<script setup lang="ts">
/**
 * The Space rail's 2D / 3D switch: swaps the flat map for the 3D globe and
 * back. A toggle button (`aria-pressed` while the globe shows); its glyph is
 * a plain sphere in 2D and a flat map in 3D, so it always shows where a
 * press takes you.
 */
import { computed } from 'vue'
import BaseIconButton from '@sentinel/ui/base/BaseIconButton.vue'
import type { SpaceViewMode } from './stores/space'

const props = defineProps<{
  /** The view now showing. */
  mode: SpaceViewMode
}>()

const emit = defineEmits<{
  /** The operator pressed the switch. */
  toggle: []
}>()

const globeShowing = computed(() => props.mode === '3d')
const tooltip = computed(() => (globeShowing.value ? 'FLAT MAP' : '3D GLOBE'))
</script>

<template>
  <BaseIconButton
    id="space-view-mode-btn"
    class="sm-btn"
    style="--ba-rail-transition: color 0.15s ease"
    :class="{ active: globeShowing }"
    :active="globeShowing"
    :aria-pressed="globeShowing"
    tooltip-side="left"
    :tooltip="tooltip"
    accessible-name="3D globe"
    @click="emit('toggle')"
  >
    <svg
      v-if="globeShowing"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <!-- A folded flat map. -->
      <path
        d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
      <path d="M9 4 V18 M15 6 V20" stroke="currentColor" stroke-width="1.4" />
    </svg>
    <svg
      v-else
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <!-- A plain sphere: an outline and one meridian. -->
      <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.6" />
      <ellipse cx="12" cy="12" rx="3.5" ry="8" stroke="currentColor" stroke-width="1.6" />
    </svg>
  </BaseIconButton>
</template>
