<script setup lang="ts">
import { useId } from 'vue'
import { useDisclosure } from '@sentinel/ui/composables/useDisclosure'
import SettingItemToggle from '../SettingItemToggle.vue'
import MapCreditItem from './MapCreditItem.vue'
import { MAP_CREDITS } from './mapCredits'

/**
 * The quiet footnote at the foot of App Settings' MAP group that lists the full
 * map data credits, closed by default. The maps show a short credit only until
 * they are first moved, so this is where the credits stay findable, as
 * OpenStreetMap's attribution guidelines require. Its toggle is the settings
 * rows' own (chevron on the right), in its quiet size.
 */
const { open, toggle } = useDisclosure(false)
const listId = useId()
</script>

<template>
  <div class="settings-item map-credits-footnote">
    <!-- `settings-item` gives it the rows' padding at every width, so its label and
         chevron line up with the cards above it in the MAP group. -->
    <SettingItemToggle
      label="Map data credits"
      quiet
      :expanded="open"
      :controls-id="listId"
      @toggle="toggle"
    />
    <ul v-show="open" :id="listId" class="map-credits-footnote-list" aria-label="Map data credits">
      <MapCreditItem v-for="credit in MAP_CREDITS" :key="credit.href" :credit="credit" />
    </ul>
  </div>
</template>

<style scoped>
.map-credits-footnote {
  /* Tighter than a row's 16px: it is a footnote, not a setting. */
  gap: 8px;
  font-family: var(--font-primary);
  font-size: var(--settings-text-small);
  color: var(--ink-secondary);
}

.map-credits-footnote-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
