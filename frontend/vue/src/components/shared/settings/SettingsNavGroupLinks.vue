<template>
  <ul
    class="settings-nav-groups"
    :class="{ 'settings-nav-groups--row': asRow }"
    :aria-label="`${sectionLabel} groups`"
  >
    <li v-for="group in groups" :key="group.key">
      <a
        :href="`#${group.cardId}`"
        class="settings-nav-group-link"
        :class="{ 'settings-nav-group-link--current': group.key === currentGroupKey }"
        :aria-current="group.key === currentGroupKey ? 'location' : undefined"
        @click.prevent="emit('jump', group.key)"
      >
        <span>{{ group.label }}</span>
        <SettingsAttentionDot v-if="group.needsAttention" />
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
/**
 * `SettingsNavGroupLinks` — the showing section's groups, listed under it in
 * the Settings nav as links that jump to each group's card. The group in view
 * is marked, and a group holding a setting that needs attention gets a dot.
 * For a section with pages, the links are its pages instead.
 */
import SettingsAttentionDot from './SettingsAttentionDot.vue'

/** One group as the nav lists it. */
export interface SettingsNavGroup {
  /** The group's key (`<section>:<groupLabel>`). */
  key: string
  /** The group's heading. */
  label: string
  /** The id of the group's card, which the link points at. */
  cardId: string
  /** Whether one of the group's settings needs attention. */
  needsAttention: boolean
}

defineProps<{
  /** The section's name, which names the list for screen readers. */
  sectionLabel: string
  groups: SettingsNavGroup[]
  /** The group in view, or null. */
  currentGroupKey: string | null
  /** A row of links for phones, where the nav has no room to list them. */
  asRow?: boolean
}>()
const emit = defineEmits<{ jump: [groupKey: string] }>()
</script>

<style scoped>
.settings-nav-groups {
  display: none;
  margin: 0;
  /* Under the section’s name: bar 3 + 9 + icon 19 + gap 10. */
  padding: 2px 0 10px 41px;
  list-style: none;
}

/* Its own ground is the page's, not the nav's rail. */
.settings-nav-groups--row {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 0 24px;
  padding: 0 16px 12px;
}

.settings-nav-groups--row .settings-nav-group-link {
  min-height: 44px;
  padding-right: 0;
  color: var(--ink-secondary);
}

.settings-nav-groups--row .settings-nav-group-link--current {
  color: var(--ink-strong);
  box-shadow: inset 0 -2px var(--accent);
}

/* Only beside the content: on a phone the nav is one row of sections. */
@media (min-width: 769px) {
  .settings-nav-groups {
    display: block;
  }

  .settings-nav-groups--row {
    display: none;
  }
}

.settings-nav-group-link {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding-right: 20px;
  font-family: var(--font-primary);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--rail-ink-muted);
  text-decoration: none;
}

.settings-nav-group-link:hover {
  color: var(--rail-ink);
}

.settings-nav-group-link--current {
  color: var(--accent);
}

.settings-nav-group-link:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>
