<script setup lang="ts">
/**
 * One satellite in the FILTER pane's ON THE MAP section, drawn like the pane's
 * own result rows (name, then its category and NORAD id, then a chevron). The
 * name block is a disclosure button: like a result row, it opens the
 * satellite's accordion (the `accordion` slot) under the row, or shuts it.
 * Pointing at the row (or focusing it) hands it the ground track, and × then
 * ✓ takes it off the map.
 */
import BaseArmedRemoveAction from '@sentinel/ui/base/BaseArmedRemoveAction.vue'
import ChevronIcon from '@sentinel/ui/icons/ChevronIcon.vue'

const props = defineProps<{
  noradId: string
  name: string
  /** The line under the name, e.g. `STATION · NORAD 25544`. */
  secondary: string
  /** Whether this row's accordion is open. */
  expanded: boolean
}>()

defineSlots<{
  /** The open satellite's accordion body. */
  accordion?: () => unknown
}>()

const emit = defineEmits<{
  /** The operator opened or shut the row. */
  toggle: [noradId: string]
  /** The operator pressed ×. */
  remove: [noradId: string]
  /** The pointer or focus moved onto the row (an id) or off it (null). */
  hover: [noradId: string | null]
}>()

const enter = (): void => emit('hover', props.noradId)
const leave = (): void => emit('hover', null)

const bodyId = `space-on-map-row-body-${props.noradId}`
</script>

<template>
  <li
    class="space-on-map-row"
    :class="{ 'space-on-map-row--expanded': expanded }"
    @mouseenter="enter"
    @mouseleave="leave"
  >
    <div class="space-on-map-row-header">
      <button
        type="button"
        class="space-on-map-row-info"
        :aria-label="`${name}, ${secondary}`"
        :aria-expanded="expanded"
        :aria-controls="expanded ? bodyId : undefined"
        @click="emit('toggle', noradId)"
        @focus="enter"
        @blur="leave"
      >
        <span class="space-on-map-row-primary">{{ name }}</span>
        <span class="space-on-map-row-secondary">{{ secondary }}</span>
      </button>
      <!-- The SDR Frequency Manager's row ✕: one click arms it, ✓ removes. Its
         tooltips open to the left rather than below, so the scrolling list
         can't clip them on the last row. -->
      <BaseArmedRemoveAction
        class="space-on-map-row-remove"
        :subject="`${name} from map`"
        tooltip-side="left"
        @confirm="emit('remove', noradId)"
      />
      <!-- The chevron opens and shuts the row too, as a bigger pointer target at
         the row's end. Keyboard and screen-reader users have the name button,
         which does the same, so the chevron stays out of the tab order and the
         accessibility tree. -->
      <span class="space-on-map-row-chevron" aria-hidden="true" @click="emit('toggle', noradId)"
        ><ChevronIcon
      /></span>
    </div>
    <div v-if="expanded" :id="bodyId" class="space-on-map-row-body">
      <slot name="accordion" />
    </div>
  </li>
</template>

<style scoped>
/* The FILTER result row's look (BaseFilterPanel's .bfp-result-*): 24px inset,
   13px name, 10px dim secondary line, a chevron that turns down when open. */
.space-on-map-row {
  display: flex;
  flex-direction: column;
}

.space-on-map-row-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-right: 16px;
}

/* The header and the open body are tinted separately (as BaseFilterPanel
   does), so the two translucent layers never stack. */
.space-on-map-row-header:hover,
.space-on-map-row-header:focus-within,
.space-on-map-row--expanded > .space-on-map-row-header,
.space-on-map-row--expanded > .space-on-map-row-body {
  background: rgba(var(--ink-rgb), 0.04);
}

/* BaseFilterPanel's .bfp-item-chevron: dim, pointing right; accent and down
   when open. A 24px square, like the ×, so it is easy to hit (WCAG 2.5.8). */
.space-on-map-row-chevron {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  min-height: 24px;
  color: rgba(var(--ink-rgb), 0.25);
  transform: rotate(-90deg);
  transition:
    transform 0.2s ease,
    color 0.15s;
  cursor: pointer;
}

.space-on-map-row-header:hover .space-on-map-row-chevron,
.space-on-map-row--expanded .space-on-map-row-chevron {
  color: var(--accent);
}

.space-on-map-row--expanded .space-on-map-row-chevron {
  transform: rotate(0deg);
}

/* BaseFilterPanel's .bfp-accordion-body, so SatelliteAccordion.css lays it
   out the same, but with no fade-in: opening it swaps the results out of the
   pane, and the swap should be instant. */
.space-on-map-row-body {
  display: flex;
  flex-direction: column;
}

@media (prefers-reduced-motion: reduce) {
  .space-on-map-row-chevron {
    transition: none;
  }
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
</style>
