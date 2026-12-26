<template>
  <template v-for="(part, index) in parts" :key="index">
    <button
      v-if="part.kind === 'settings-path'"
      type="button"
      class="settings-path-link"
      @click="settingsStore.openPanel(part.sectionKey, part.page)"
    >
      {{ part.text }}
    </button>
    <template v-else>{{ part.text }}</template>
  </template>
</template>

<script setup lang="ts">
/**
 * A message with every "Settings → SECTION …" path in it turned into a link
 * that opens the Settings panel on that section (see `splitSettingsPaths`).
 * The rest of the message is plain text, so it sits inline in any notice.
 *
 * A button rather than an anchor: it opens a panel in place, with no URL of
 * its own to visit.
 */
import { computed } from 'vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { getSettingsSections } from '@sentinel/shell-api/shell/settingsRegistry'
import { splitSettingsPaths } from '@sentinel/shell-api/settings/settingsPathLinks'

const props = defineProps<{
  /** The notice text, e.g. "… Choose one in Settings → AIR." */
  message: string
}>()

const settingsStore = useSettingsStore()
const parts = computed(() => splitSettingsPaths(props.message, getSettingsSections()))
</script>

<style scoped>
.settings-path-link {
  display: inline;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  /* Map notices are click-through; the link takes pointer events back. */
  pointer-events: auto;
}

.settings-path-link:hover {
  text-decoration-thickness: 2px;
}

.settings-path-link:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
</style>
