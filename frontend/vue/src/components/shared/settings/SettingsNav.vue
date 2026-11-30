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
    <!-- The getting-started guide: a link out of Settings, under the sections.
         Absent when the deployment leaves the optional docs service out. -->
    <SettingsNavItem
      v-if="docsDeployment.deployed"
      class="settings-nav-guide"
      section-key="docs"
      label="Getting started"
      to="/docs/"
    />
  </nav>
</template>

<script setup lang="ts">
/**
 * `SettingsNav` — the Settings page's nav: every section by icon and name,
 * with the showing section's groups listed under it as jump links, then a
 * GETTING STARTED link to the guide. Beside the content on wider screens; a
 * scrolling row of sections above it on a phone.
 */
import { useDocsDeploymentStore } from '@sentinel/shell-api/stores/docsDeployment'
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

const docsDeployment = useDocsDeploymentStore()
</script>

<style scoped>
.settings-nav {
  display: flex;
  overflow-x: auto;
  scrollbar-width: none;
  background: var(--rail-bg);
}

/* Set off from the sections by a hairline: it leaves Settings rather than
   showing one of its sections. Each layout keeps its own edge for the item's
   accent bar (the bottom in the phone row, the left in the column). */
@media (max-width: 768px) {
  .settings-nav-guide {
    border-left: 1px solid var(--rail-border);
  }
}

@media (min-width: 769px) {
  .settings-nav-guide {
    border-top: 1px solid var(--rail-border);
  }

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
