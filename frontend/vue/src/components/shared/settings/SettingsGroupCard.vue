<template>
  <section
    :id="cardId"
    class="settings-group-card"
    :aria-labelledby="label === undefined ? undefined : headingId"
  >
    <h3
      v-if="label !== undefined"
      :id="headingId"
      class="settings-group-card-heading"
      tabindex="-1"
    >
      {{ label }}
    </h3>
    <slot />
  </section>
</template>

<script setup lang="ts">
/**
 * `SettingsGroupCard` — one Settings group (GENERAL, MAP, DATA SOURCES…) as a
 * card: its heading, then its settings as rows. Settings listed before a
 * section's first group heading get a card with no heading. The heading takes
 * focus (tabindex -1) when the nav jumps to the card.
 */
import { computed } from 'vue'

const props = defineProps<{
  /** The group's heading, or undefined for settings above the first heading. */
  label: string | undefined
  /** The card's id: what the nav's jump links point at. */
  cardId: string
}>()

const headingId = computed(() => `${props.cardId}-heading`)
</script>

<style scoped>
/* No border: a white card on the canvas, set apart by the gap between cards. */
.settings-group-card {
  container-type: inline-size;
  background: var(--surface-card);
  scroll-margin-top: 16px;
}

.settings-group-card-heading {
  margin: 0;
  padding: 18px 20px 6px;
  font-family: var(--font-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--ink-secondary);
}

.settings-group-card-heading:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}

@media (min-width: 769px) {
  .settings-group-card-heading {
    padding: 22px 28px 6px;
  }
}
</style>
