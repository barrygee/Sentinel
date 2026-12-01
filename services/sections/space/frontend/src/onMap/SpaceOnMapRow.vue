<script setup lang="ts">
/**
 * One satellite in the FILTER pane's ON MAP section, drawn like the pane's
 * own result rows (name, then its category and NORAD id). The name block is a
 * button that selects the satellite and flies to it. Pointing at the row (or
 * focusing it) hands it the ground track, and × takes it off the map.
 */
import BaseIconAction from '@sentinel/ui/base/BaseIconAction.vue'

const props = defineProps<{
  noradId: string
  name: string
  /** The line under the name, e.g. `STATION · NORAD 25544`. */
  secondary: string
}>()

const emit = defineEmits<{
  /** The operator picked the satellite. */
  select: [noradId: string]
  /** The operator pressed ×. */
  remove: [noradId: string]
  /** The pointer or focus moved onto the row (an id) or off it (null). */
  hover: [noradId: string | null]
}>()

const enter = (): void => emit('hover', props.noradId)
const leave = (): void => emit('hover', null)
</script>

<template>
  <li class="space-on-map-row" @mouseenter="enter" @mouseleave="leave">
    <button
      type="button"
      class="space-on-map-row-info"
      :aria-label="`${name}, ${secondary}. Select and fly to it`"
      @click="emit('select', noradId)"
      @focus="enter"
      @blur="leave"
    >
      <span class="space-on-map-row-primary">{{ name }}</span>
      <span class="space-on-map-row-secondary">{{ secondary }}</span>
    </button>
    <!-- The SDR Frequency Manager's row ✕. Its tooltip opens to the left
         rather than below, so the scrolling list can't clip it on the last row. -->
    <BaseIconAction
      class="space-on-map-row-remove"
      :accessible-name="`Remove ${name} from map`"
      tooltip="Remove"
      tooltip-side="left"
      @click="emit('remove', noradId)"
    >
      &#x2715;
    </BaseIconAction>
  </li>
</template>

<style scoped>
/* The FILTER result row's look (BaseFilterPanel's .bfp-result-*): 24px inset,
   13px name, 10px dim secondary line. */
.space-on-map-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-right: 16px;
}

.space-on-map-row:hover,
.space-on-map-row:focus-within {
  background: rgba(var(--ink-rgb), 0.04);
}

.space-on-map-row-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 13px 0 13px 24px;
  background: none;
  border: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.space-on-map-row-info:focus-visible {
  outline: 1px solid rgba(var(--accent-rgb), 0.4);
  outline-offset: -1px;
}

.space-on-map-row-primary {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--ink-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.space-on-map-row-secondary {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: rgba(var(--ink-rgb), 0.4);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The SDR Frequency Manager's row ✕ (.sdr-freq-row-del in SdrPanel.css): a
   bare 12px glyph, dim until hovered, in a 24px target (WCAG 2.5.8) that also
   anchors BaseIconAction's tooltip. */
.space-on-map-row-remove {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  min-height: 24px;
  padding: 0;
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(var(--ink-rgb), 0.35);
  font-family: var(--font-primary);
  font-size: 12px;
  font-weight: 400;
  transition: color 0.2s;
}

.space-on-map-row-remove:hover {
  color: rgba(var(--ink-rgb), 0.85);
}

.space-on-map-row-remove:focus-visible {
  outline: 1px solid rgba(var(--accent-rgb), 0.4);
  outline-offset: -1px;
}
</style>
