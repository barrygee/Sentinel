<template>
  <nav class="settings-nav" aria-label="Settings sections">
    <template v-for="section in sections" :key="section.key">
      <SettingsNavItem
        :section-key="section.key"
        :label="section.label"
        :active="section.key === activeSection"
        :needs-attention="section.needsAttention"
        @select="emit('select', section.key)"
      />
      <SettingsNavGroupLinks
        v-if="section.key === activeSection && groups.length > 0"
        :section-label="section.label"
        :groups="groups"
        :current-group-key="currentGroupKey"
        @jump="(groupKey) => emit('jump', groupKey)"
      />
    </template>
  </nav>
</template>

<script setup lang="ts">
/**
 * `SettingsNav` — the Settings page's nav: every section by icon and name,
 * with the showing section's groups listed under it as jump links. Beside the
 * content on wider screens; a scrolling row of sections above it on a phone.
 */
import SettingsNavItem from './SettingsNavItem.vue'
import SettingsNavGroupLinks, { type SettingsNavGroup } from './SettingsNavGroupLinks.vue'

/** One section as the nav lists it. */
export interface SettingsNavSection {
  key: string
  /** The section's name as the nav shows it. */
  label: string
  /** Whether one of the section's settings needs attention. */
  needsAttention: boolean
}

defineProps<{
  sections: SettingsNavSection[]
  activeSection: string
  /** The showing section's groups (none while searching). */
  groups: SettingsNavGroup[]
  /** The group in view, or null. */
  currentGroupKey: string | null
}>()
const emit = defineEmits<{ select: [sectionKey: string]; jump: [groupKey: string] }>()
</script>

<style scoped>
.settings-nav {
  display: flex;
  overflow-x: auto;
  scrollbar-width: none;
  background: var(--rail-bg);
}

@media (min-width: 769px) {
  .settings-nav {
    flex-direction: column;
    width: 220px;
    flex-shrink: 0;
    padding: 20px 0;
    overflow-x: hidden;
    overflow-y: auto;
  }
}
</style>
