<template>
  <button
    type="button"
    class="settings-item-toggle"
    :class="{ 'settings-item-toggle--quiet': quiet }"
    :aria-expanded="expanded"
    :aria-controls="controlsId"
    @click="emit('toggle')"
  >
    <span class="settings-item-label">{{ label }}</span>
    <span class="settings-item-toggle-end">
      <!-- A folded card's state at a glance, beside the chevron. -->
      <template v-if="summary">
        <!-- Keeps the title and the summary apart when the name is read out. -->
        <span class="sr-only">, </span>
        <span class="settings-item-summary">{{ summary }}</span>
      </template>
      <ChevronIcon :open="expanded" />
    </span>
  </button>
</template>

<script setup lang="ts">
/**
 * `SettingItemToggle` — a collapsible settings card's title, as the button
 * that opens and folds its control. It keeps the title's look, so a folded
 * card reads like any other card's heading.
 */
import ChevronIcon from '@sentinel/ui/icons/ChevronIcon.vue'

defineProps<{
  /** The card's title. */
  label: string
  /** Whether the card's control is showing. */
  expanded: boolean
  /** The id of the element the button shows and hides. */
  controlsId: string
  /** A few words of state shown while folded ("Currently using HTTP"), or empty. */
  summary?: string
  /** Small secondary text instead of a card title, for a footnote that opens. */
  quiet?: boolean
}>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<style scoped>
.settings-item-toggle {
  /* The whole row's width, chevron at the right edge, so a folded card reads
     as a list row that opens. */
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 10px;
  /* 24px: the AA target minimum, and no taller than a plain row's title, so
     folded and open rows space their descriptions alike. */
  min-height: 24px;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}

/* Quiet: a footnote's small grey label, not a card title; the chevron stays
   where every other row's is. */
.settings-item-toggle--quiet .settings-item-label {
  font-size: var(--settings-text-small);
  font-weight: 400;
  letter-spacing: normal;
  color: var(--ink-secondary);
}

.settings-item-toggle--quiet:hover .settings-item-label {
  color: var(--ink);
}

.settings-item-toggle-end {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
}

.settings-item-summary {
  font-family: var(--font-primary);
  font-size: var(--settings-text-small);
  font-weight: 500;
  color: var(--ink-secondary);
}

.settings-item-toggle:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 4px;
}

@media (prefers-reduced-motion: reduce) {
  .settings-item-toggle :deep(.chevron-icon) {
    transition: none;
  }
}
</style>
