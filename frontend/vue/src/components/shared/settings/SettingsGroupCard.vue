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
      :class="{ 'settings-group-card-heading--folded': collapsible && !open }"
      :tabindex="collapsible ? undefined : -1"
    >
      <!-- A folding card's heading is the button that opens it, chevron on the
           right like every folding row's. -->
      <button
        v-if="collapsible"
        type="button"
        class="settings-group-card-toggle"
        :aria-expanded="open"
        :aria-controls="bodyId"
        @click="emit('toggle')"
      >
        <span>{{ label }}</span>
        <ChevronIcon :open="open" />
      </button>
      <template v-else>{{ label }}</template>
    </h3>
    <!-- v-show, not v-if: a folded card's rows stay mounted, so a change staged
         in one survives folding the card until APPLY CHANGES. -->
    <div v-show="!collapsible || open" :id="bodyId" class="settings-group-card-body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * `SettingsGroupCard` — one Settings group (GENERAL, MAP, DATA SOURCES…) as a
 * card: its heading, then its settings as rows. Settings listed before a
 * section's first group heading get a card with no heading.
 *
 * With `collapsible`, the heading is a button that shows and hides the rows;
 * the parent owns `open`, so the nav and attention notices can open the card
 * they jump to. Otherwise the heading takes focus (tabindex -1) when the nav
 * jumps to the card.
 */
import { computed } from 'vue'
import ChevronIcon from '@sentinel/ui/icons/ChevronIcon.vue'

const props = withDefaults(
  defineProps<{
    /** The group's heading, or undefined for settings above the first heading. */
    label: string | undefined
    /** The card's id: what the nav's jump links point at. */
    cardId: string
    /** Fold the rows away under the heading. Needs a `label` to fold under. */
    collapsible?: boolean
    /** Whether a collapsible card's rows are showing. */
    open?: boolean
  }>(),
  { collapsible: false, open: false },
)
const emit = defineEmits<{ toggle: [] }>()

const headingId = computed(() => `${props.cardId}-heading`)
const bodyId = computed(() => `${props.cardId}-body`)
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

/* Folded, the heading is all the card shows: as much space under it as over. */
.settings-group-card-heading--folded {
  padding-bottom: 18px;
}

.settings-group-card-heading:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}

.settings-group-card-toggle {
  /* The heading's full width, chevron at the right edge, lined up with the
     chevrons of the folding rows below it. */
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 10px;
  /* 24px: the AA target minimum. */
  min-height: 24px;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  text-align: left;
  cursor: pointer;
}

.settings-group-card-toggle:hover {
  color: var(--ink);
}

.settings-group-card-toggle:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 4px;
}

@media (prefers-reduced-motion: reduce) {
  .settings-group-card-toggle :deep(.chevron-icon) {
    transition: none;
  }
}

@media (min-width: 769px) {
  .settings-group-card-heading {
    padding: 22px 28px 6px;
  }

  .settings-group-card-heading--folded {
    padding-bottom: 22px;
  }
}
</style>
