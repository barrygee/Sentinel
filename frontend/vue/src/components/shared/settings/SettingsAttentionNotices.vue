<template>
  <div v-if="notices.length > 0" class="settings-attention-notices">
    <div v-for="notice in notices" :key="notice.id" class="settings-attention-notice" role="status">
      <span class="settings-attention-notice-icon" aria-hidden="true">!</span>
      <p class="settings-attention-notice-message">
        <span class="sr-only">Warning: </span>{{ notice.message }}
      </p>
      <button type="button" class="settings-attention-notice-action" @click="emit('go', notice.id)">
        Go to {{ notice.label }} <span aria-hidden="true">→</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * `SettingsAttentionNotices` — the warnings at the top of a Settings section,
 * one for each of its settings that needs attention (a setting's
 * `attention`), each with a button that takes the operator to that setting.
 * A quiet amber wash rather than the map's full warning strip: on a page of
 * settings it should be noticed, not shout over everything below it.
 */

/** One setting's warning. */
export interface SettingsAttentionNotice {
  /** The setting's id. */
  id: string
  /** The setting's title, named on the button. */
  label: string
  message: string
}

defineProps<{ notices: SettingsAttentionNotice[] }>()
const emit = defineEmits<{ go: [settingId: string] }>()
</script>

<style scoped>
.settings-attention-notices {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Phone first: the action wraps under the message when they don't fit. */
.settings-attention-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 12px 16px;
  background: rgba(var(--sev-caution-rgb), 0.1);
  font-family: var(--font-primary);
}

.settings-attention-notice-icon {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--sev-caution-text);
  color: var(--accent-ink);
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
}

.settings-attention-notice-message {
  flex: 1 1 220px;
  min-width: 0;
  margin: 0;
  font-size: var(--settings-text-body);
  line-height: 1.5;
  color: var(--ink);
}

.settings-attention-notice-action {
  flex-shrink: 0;
  min-height: 32px;
  margin-left: 32px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: var(--settings-text-small);
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--sev-caution-text);
  cursor: pointer;
}

.settings-attention-notice-action:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.settings-attention-notice-action:focus-visible {
  outline: 2px solid var(--sev-caution-text);
  outline-offset: 2px;
}

@media (min-width: 769px) {
  .settings-attention-notice {
    flex-wrap: nowrap;
    padding: 12px 20px;
  }

  .settings-attention-notice-action {
    margin-left: auto;
  }
}
</style>
