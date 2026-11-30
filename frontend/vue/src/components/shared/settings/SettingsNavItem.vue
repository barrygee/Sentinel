<template>
  <!-- A link out of Settings (`to`): never pressed, never the active section. -->
  <RouterLink v-if="to" v-slot="{ href, navigate }" :to="to" custom>
    <a class="settings-nav-item" :href="href" @click="navigate">
      <SectionIcon :section-key="sectionKey" class="settings-nav-icon" />
      <span class="settings-nav-item-label">{{ label }}</span>
    </a>
  </RouterLink>
  <button
    v-else
    type="button"
    class="settings-nav-item"
    :class="{ 'settings-nav-item--active': active }"
    :aria-pressed="active"
    @click="emit('select')"
  >
    <SectionIcon :section-key="sectionKey" class="settings-nav-icon" />
    <span class="settings-nav-item-label">{{ label }}</span>
    <SettingsAttentionDot v-if="needsAttention" />
  </button>
</template>

<script setup lang="ts">
/**
 * `SettingsNavItem` — one Settings section in the nav: its icon and name, an
 * accent bar while it is the section showing, and a dot while one of its
 * settings needs attention. Given `to`, it is instead a link to another page
 * in the same look (GETTING STARTED), which leaves Settings when followed.
 */
import SectionIcon from '../SectionIcon.vue'
import SettingsAttentionDot from './SettingsAttentionDot.vue'

defineProps<{
  /** The section's key, which picks its icon. */
  sectionKey: string
  /** The section's name as the nav shows it. */
  label: string
  /** Whether this is the section showing. */
  active?: boolean
  /** Whether one of the section's settings needs attention. */
  needsAttention?: boolean
  /** Makes the item a link to this path instead of a section button. */
  to?: string
}>()
const emit = defineEmits<{ select: [] }>()
</script>

<style scoped>
.settings-nav-item {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  margin: 0;
  padding: 0 16px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  font-family: var(--font-primary);
  font-size: var(--settings-text-small);
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  white-space: nowrap;
  color: var(--rail-ink-muted);
  text-decoration: none;
  cursor: pointer;
}

.settings-nav-item:hover {
  color: var(--rail-ink);
  background: rgba(var(--rail-ink-rgb), 0.04);
}

.settings-nav-item--active {
  color: var(--rail-ink);
  border-bottom-color: var(--accent);
}

.settings-nav-item--active .settings-nav-icon {
  color: var(--accent);
}

.settings-nav-item:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.settings-nav-icon {
  flex-shrink: 0;
}

/* Beside the content (wider screens) the nav is a column: the accent bar moves
   to the item's left edge, and the icons line up under the logo's ring, as
   the map rails' icons do (3px bar + 9px puts the icon’s centre on the ring’s, 21px in). */
@media (min-width: 769px) {
  .settings-nav-item {
    width: 100%;
    padding: 0 20px 0 9px;
    border-bottom: 0;
    border-left: 3px solid transparent;
    text-align: left;
  }

  .settings-nav-item--active {
    border-left-color: var(--accent);
    background: rgba(var(--rail-ink-rgb), 0.06);
  }
}
</style>
