<template>
  <!-- Comms FILTER rail sub-tab glyphs: the MeshCore mesh, the APRS parent, one per APRS type, then the repeater mast. Decorative: the parent rail
       button carries the accessible name, so every glyph is aria-hidden.
       Colour/size follow the rail's other icons via currentColor + 19px. -->
  <!-- APRS type buttons, ids `aprs:<type>` (see commsSidebarFilter). -->
  <AprsCategoryGlyph v-if="aprsCategory" :category="aprsCategory" />
  <svg
    v-else-if="category === 'mesh'"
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
    <!-- A mesh: four nodes, each joined to its neighbours and across, so a packet
         has more than one way through. -->
    <circle cx="3" cy="3.4" r="1.6" />
    <circle cx="13" cy="4.6" r="1.6" />
    <circle cx="4.2" cy="12.8" r="1.6" />
    <circle cx="12.4" cy="12" r="1.6" />
    <path d="M4.6 3.6l6.8 0.8M3.3 5l0.6 6.2M11.6 5.9l-6 5.6M12.8 6.2l-0.3 4.2M5.8 12.6l5-0.5" />
  </svg>
  <svg
    v-else-if="category === 'mesh:legend'"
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
    <!-- A map's key: symbols, each with its line of text. -->
    <path d="M3.6 1.8l1.9 3.2H1.7zM8.4 3.6h5.6M8.4 8.4h5.6M8.4 13.2h5.6M2 11.6h3.2v3.2H2z" />
    <circle cx="3.6" cy="8.4" r="1.6" />
  </svg>
  <svg
    v-else-if="category === 'mesh:scopes'"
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
    <!-- An area marked off round one node: how far a message is passed on. -->
    <circle cx="8" cy="8" r="6.2" stroke-dasharray="2.6 2.3" />
    <circle cx="8" cy="8" r="1.8" />
  </svg>
  <svg
    v-else-if="category === 'mesh:location'"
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
    <!-- A map pin. -->
    <path d="M8 14.6C5 11 3.4 8.6 3.4 6.4a4.6 4.6 0 0 1 9.2 0C12.6 8.6 11 11 8 14.6z" />
    <circle cx="8" cy="6.4" r="1.6" />
  </svg>
  <svg
    v-else-if="category === APRS_PARENT_TAB_ID"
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
    <!-- APRS is a packet network: a station's beacon hops via a digipeater to a
         receiver — three nodes joined by two hops. -->
    <circle cx="2.6" cy="12.6" r="1.8" />
    <circle cx="8" cy="3.4" r="1.8" />
    <circle cx="13.4" cy="12.6" r="1.8" />
    <path d="M3.5 11l3.6-6M8.9 5l3.6 6" />
  </svg>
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
// Registered with the shell's sidebar registry as Comms's sub-tab icon
// (components/comms/commsSidebarFilter.ts).
import { computed } from 'vue'
import UnknownCategoryGlyph from '@sentinel/ui/icons/UnknownCategoryGlyph.vue'
import AprsCategoryGlyph from './AprsCategoryGlyph.vue'
import { APRS_PARENT_TAB_ID, aprsCategoryOfTab } from './utils/aprsCategory'

const props = defineProps<{ category: string }>()

/** The APRS type an `aprs:<type>` tab id names, or null for any other tab. */
const aprsCategory = computed(() => aprsCategoryOfTab(props.category))
</script>
