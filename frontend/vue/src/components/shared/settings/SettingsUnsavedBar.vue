<template>
  <div
    class="settings-unsaved-bar"
    :class="{ 'settings-unsaved-bar--dirty': changedLabels.length > 0 }"
  >
    <p class="settings-unsaved-summary" role="status">
      <span v-if="changedLabels.length > 0" class="settings-unsaved-dot" aria-hidden="true" />
      <span>{{ summary }}</span>
      <span v-if="changedLabels.length > 0" class="settings-unsaved-names">
        · {{ changedLabels.join(', ') }}
      </span>
    </p>
    <span id="settings-apply-status" :class="statusClass">{{ statusMessage }}</span>
    <div class="settings-unsaved-actions">
      <BaseButton
        v-if="changedLabels.length > 0"
        id="settings-discard-btn"
        variant="ghost"
        @click="emit('discard')"
        >DISCARD</BaseButton
      >
      <BaseButton id="settings-apply-btn" variant="primary" @click="emit('apply')"
        >APPLY CHANGES</BaseButton
      >
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * `SettingsUnsavedBar` — the Settings page's foot: how many changes are
 * waiting and which settings they are in, with DISCARD and APPLY CHANGES.
 * It lifts onto the card surface under a lime rule while anything is
 * waiting, so unsaved work is hard to miss (and says nothing while nothing is),
 * and shows APPLY CHANGES' outcome (SAVED, ERROR, NO CHANGES) beside them.
 */
import { computed } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'

const props = defineProps<{
  /** The titles of the settings with changes waiting, in no set order. */
  changedLabels: string[]
  /** APPLY CHANGES' last outcome, or empty. */
  statusMessage: string
  /** The outcome's look: `settings-apply-status--ok` or `--error`. */
  statusClass: string
}>()
const emit = defineEmits<{ apply: []; discard: [] }>()

const summary = computed(() => {
  const count = props.changedLabels.length
  // Nothing to say while nothing is waiting. The status element stays (empty)
  // so the first change is still announced.
  if (count === 0) return ''
  return count === 1 ? '1 unsaved change' : `${count} unsaved changes`
})
</script>

<style scoped>
.settings-unsaved-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  /* The same gap above as the header leaves under the search field (20px,
     32px from 769px), so content scrolls between two equal margins. */
  margin-top: 20px;
  padding: 12px 16px;
  background: var(--canvas);
  transition: background-color 0.2s;
}

.settings-unsaved-bar--dirty {
  background: var(--surface-card);
  box-shadow: inset 0 2px 0 var(--accent);
}

.settings-unsaved-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
  font-family: var(--font-primary);
  font-size: var(--settings-text-body);
  color: var(--ink-secondary);
}

.settings-unsaved-bar--dirty .settings-unsaved-summary {
  color: var(--ink-strong);
}

.settings-unsaved-names {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink-secondary);
}

.settings-unsaved-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
}

.settings-unsaved-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

#settings-apply-status {
  font-family: var(--font-primary);
  font-size: var(--settings-text-caption);
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: transparent;
  transition: color 0.2s;
}

#settings-apply-status.settings-apply-status--ok {
  color: var(--accent-text);
}

#settings-apply-status.settings-apply-status--error {
  color: var(--danger);
}

@media (min-width: 769px) {
  .settings-unsaved-bar {
    margin-top: 32px;
    /* Full width, but APPLY CHANGES lines up with the cards' right edge: the
       cards stop at 1120px less the 44px gutter. */
    padding: 14px max(44px, calc(100% - 1076px)) 14px 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings-unsaved-bar,
  #settings-apply-status {
    transition: none;
  }
}
</style>
