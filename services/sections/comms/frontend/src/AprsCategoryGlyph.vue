<template>
  <!-- One glyph per APRS type on the FILTER rail, at the rail's 19px and in
       currentColor. Decorative: the rail button carries the name. ALL uses the
       four-square grid every section's "everything" button shares. -->
  <AllCategoriesGlyph v-if="category === 'all'" />
  <svg
    v-else
    width="19"
    height="19"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="category === 'station'">
      <!-- Handheld transceiver: antenna, body, display, keypad. -->
      <path d="M5.5 5.5V1.5" />
      <rect x="3.5" y="5.5" width="9" height="9" rx="1" />
      <rect x="5.5" y="7.5" width="5" height="2.5" rx="0.4" />
      <path d="M6 12.2h4" />
    </template>
    <template v-else-if="category === 'weather'">
      <!-- Cloud with rain beneath. -->
      <path d="M4.5 9.5a2.5 2.5 0 0 1 .4-5 3.2 3.2 0 0 1 6.1.9 2.1 2.1 0 0 1 .5 4.1z" />
      <path d="M6 11.5l-.7 2M9 11.5l-.7 2M12 11.5l-.7 2" />
    </template>
    <template v-else-if="category === 'object'">
      <!-- A flag planted on a pole: something placed on the map. -->
      <path d="M4 14.5V1.5" />
      <path d="M4 2h8l-2 3 2 3H4" />
    </template>
    <template v-else>
      <!-- Telemetry: a gauge dial with its needle. -->
      <path d="M2.5 11.5a5.5 5.5 0 1 1 11 0" />
      <path d="M8 11.5l2.6-3.4" />
      <path d="M2.5 11.5h11" />
    </template>
  </svg>
</template>

<script setup lang="ts">
/** A glyph for one APRS type (`utils/aprsCategory`) on Comms's FILTER rail. */
import AllCategoriesGlyph from '@sentinel/ui/icons/AllCategoriesGlyph.vue'
import type { AprsCategory } from './utils/aprsCategory'

defineProps<{ category: AprsCategory }>()
</script>
