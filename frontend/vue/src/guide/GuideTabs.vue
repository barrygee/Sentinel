<template>
  <div class="guide-tabs" role="tablist" aria-label="Getting started guides">
    <button
      v-for="(guide, index) in GUIDES"
      :id="guideTabId(guide.key)"
      :key="guide.key"
      ref="tabRefs"
      type="button"
      role="tab"
      class="guide-tab"
      :class="{ 'guide-tab--selected': guide.key === selected }"
      :aria-selected="guide.key === selected"
      :aria-controls="panelId"
      :tabindex="guide.key === selected ? 0 : -1"
      @click="emit('select', guide.key)"
      @keydown="onKeydown($event, index)"
    >
      {{ guide.tabLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
/**
 * `GuideTabs` — the row of guide tabs (SENTINEL, SDR MANAGER ONLY): a
 * WAI-ARIA tablist. One tab is in the Tab order at a time; the arrow keys,
 * Home and End move between tabs and show the one they land on.
 */
import { ref } from 'vue'
import { GUIDES, guideTabId, type GuideKey } from './guides'

defineProps<{
  /** The guide showing. */
  selected: GuideKey
  /** The id of the tab panel every tab controls. */
  panelId: string
}>()
const emit = defineEmits<{ select: [guide: GuideKey] }>()

const tabRefs = ref<HTMLButtonElement[]>([])

function onKeydown(event: KeyboardEvent, index: number): void {
  const last = GUIDES.length - 1
  const targets: Record<string, number> = {
    ArrowRight: index === last ? 0 : index + 1,
    ArrowLeft: index === 0 ? last : index - 1,
    Home: 0,
    End: last,
  }
  const targetIndex = targets[event.key]
  if (targetIndex === undefined) return
  event.preventDefault()
  const target = GUIDES[targetIndex]
  if (!target) return
  emit('select', target.key)
  tabRefs.value[targetIndex]?.focus()
}
</script>

<style scoped>
/* Scrolls sideways on a narrow phone. */
.guide-tabs {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}

.guide-tab {
  flex-shrink: 0;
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
  color: var(--ink-secondary);
  cursor: pointer;
}

.guide-tab:hover {
  color: var(--ink);
}

.guide-tab--selected {
  color: var(--ink);
  /* Brand lime, as the app's other selected markers; the tab's dark text
     already says which is selected, so the rule needs no contrast of its own. */
  border-bottom-color: var(--accent);
}
</style>
