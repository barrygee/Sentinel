<template>
  <!-- Land FILTER rail sub-tab glyphs: one per APRS type, then the repeater mast. Decorative: the parent rail
       button carries the accessible name, so every glyph is aria-hidden.
       Colour/size follow the rail's other icons via currentColor + 19px. -->
  <!-- APRS type buttons, ids `aprs:<type>` (see landSidebarFilter). -->
  <AprsCategoryGlyph v-if="aprsCategory" :category="aprsCategory" />
  <svg
    v-else-if="category === 'repeaters'"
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
    <!-- Mast on splayed legs with RX/TX arcs either side of the antenna. -->
    <path d="M8 1.8v12.7" />
    <path d="M8 7.4l-3.6 7.1M8 7.4l3.6 7.1" />
    <path d="M5.4 1.6a3.4 3.4 0 0 0 0 5.2M10.6 1.6a3.4 3.4 0 0 1 0 5.2" />
  </svg>
  <UnknownCategoryGlyph v-else />
</template>

<script setup lang="ts">
// Registered with the shell's sidebar registry as Land's sub-tab icon
// (components/land/landSidebarFilter.ts).
import { computed } from 'vue'
import UnknownCategoryGlyph from '@sentinel/ui/icons/UnknownCategoryGlyph.vue'
import AprsCategoryGlyph from './AprsCategoryGlyph.vue'
import { aprsCategoryOfTab } from './utils/aprsCategory'

const props = defineProps<{ category: string }>()

/** The APRS type an `aprs:<type>` tab id names, or null for any other tab. */
const aprsCategory = computed(() => aprsCategoryOfTab(props.category))
</script>
