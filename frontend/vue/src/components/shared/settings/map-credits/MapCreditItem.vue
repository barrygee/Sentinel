<script setup lang="ts">
import type { MapCredit } from './mapCredits'

/**
 * One map data credit: who to credit, linked to their licence details, and
 * what Sentinel uses from them. Rendered as a list item by MapCreditsFootnote.
 */
defineProps<{ credit: MapCredit }>()
</script>

<template>
  <li class="map-credit-item">
    <a class="map-credit-item-name" :href="credit.href" target="_blank" rel="noopener">{{
      credit.name
    }}</a>
    <span class="map-credit-item-covers">{{ credit.covers }}</span>
  </li>
</template>

<style scoped>
.map-credit-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  line-height: 1.5;
}

.map-credit-item-name {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.map-credit-item-name:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.map-credit-item-covers {
  color: var(--ink-secondary);
}
</style>
