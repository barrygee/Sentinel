<script setup lang="ts">
/**
 * The known-frequency markers along the top of the spectrum: a dot on each saved
 * frequency in view, or — where they sit too close to draw one by one — a run
 * with a full dot on the first and last frequency and a dotted line between. A
 * name tag marks the one the radio is tuned to, and a popover names the marker
 * on click or hover (a run's names summarised into channel ranges). The popover
 * state lives in `useKnownFrequencyMarkers`; this renders it and reports the
 * presses.
 */
import './SdrKnownFrequencyMarkers.css'
import type { StyleValue } from 'vue'
import type { KnownFreqMarker } from './composables/useKnownFrequencyMarkers'
import SdrKnownFrequencyDotGlyph from './SdrKnownFrequencyDotGlyph.vue'

defineProps<{
  markers: KnownFreqMarker[]
  /** The marker whose popover is pinned open by a click, if any. */
  openKey: string | null
  isPopoverShown: (key: string) => boolean
  /** Insets matching the spectrum's data box. */
  overlayStyle: StyleValue
}>()

const emit = defineEmits<{
  toggle: [key: string]
  pointerEnter: [event: PointerEvent, key: string]
  pointerLeave: [key: string]
}>()

/** A dot is centred on its frequency; a run stretches from its first frequency to its last. */
function markerPositionStyle(marker: KnownFreqMarker): StyleValue {
  if (marker.kind === 'dot') return { left: `${marker.leftPct}%` }
  return {
    left: `${marker.leftPct}%`,
    width: `calc(${marker.spanPct}% + var(--sdr-wf-known-target))`,
    '--sdr-wf-known-tuned-fraction': String(marker.tunedFraction),
  }
}
</script>

<template>
  <div class="sdr-wf-known-overlay" :style="overlayStyle">
    <div
      v-for="marker in markers"
      :key="marker.key"
      class="sdr-wf-known-marker"
      :class="{
        'sdr-wf-known-marker--run': marker.kind === 'run',
        'sdr-wf-known-marker--open': openKey === marker.key,
        'sdr-wf-known-marker--tuned': marker.tunedLabel !== null,
      }"
      :style="markerPositionStyle(marker)"
    >
      <button
        type="button"
        class="sdr-wf-known-marker-dot"
        :aria-label="marker.label"
        :aria-expanded="openKey === marker.key"
        @click="emit('toggle', marker.key)"
        @pointerenter="emit('pointerEnter', $event, marker.key)"
        @pointerleave="emit('pointerLeave', marker.key)"
      >
        <template v-if="marker.kind === 'run'">
          <SdrKnownFrequencyDotGlyph />
          <span class="sdr-wf-known-marker-run-dots" aria-hidden="true"></span>
          <SdrKnownFrequencyDotGlyph />
        </template>
        <template v-else>
          <SdrKnownFrequencyDotGlyph />
          <span v-if="marker.count > 1" class="sdr-wf-known-marker-badge">{{ marker.count }}</span>
        </template>
      </button>
      <span
        v-if="marker.tunedLabel !== null && !isPopoverShown(marker.key)"
        class="sdr-wf-known-marker-tag"
        >{{ marker.tunedLabel }}</span
      >
      <div v-if="isPopoverShown(marker.key)" class="sdr-wf-known-marker-pop" role="tooltip">
        <span
          v-for="line in marker.popoverLines"
          :key="line"
          class="sdr-wf-known-marker-pop-line"
          >{{ line }}</span
        >
      </div>
    </div>
  </div>
</template>
