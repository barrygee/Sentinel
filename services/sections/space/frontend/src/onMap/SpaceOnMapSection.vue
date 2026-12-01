<script setup lang="ts">
/**
 * The ON THE MAP section folded under the FILTER pane's search box, drawn like
 * Land's REPEATER FILTERS (`BaseAccordionSection`): the header shows how many
 * satellites have been added; the body lists each with a ✕ and ends with
 * "Clear all". A row opens like a FILTER result row, with the caller's
 * `accordion` slot under it. With nothing added it says how to add a satellite. It only lays
 * the list out and reports what the operator did; `SpaceOnMapControl` acts on
 * it.
 *
 * After a ✕ focus moves to the row that took the removed one's place (or the
 * one above when the last went), so a keyboard user can keep removing. When
 * no added row is left, focus goes to the section header.
 */
import { nextTick, ref } from 'vue'
import BaseAccordionSection from '@sentinel/ui/base/BaseAccordionSection.vue'
import { MAX_MAP_SATELLITES } from '../stores/space'
import SpaceOnMapClearAll from './SpaceOnMapClearAll.vue'
import SpaceOnMapRow from './SpaceOnMapRow.vue'

/** A satellite as the section lists it. */
export interface OnMapSatellite {
  noradId: string
  name: string
  /** The line under the name, e.g. `STATION · NORAD 25544`. */
  secondary: string
}

const BODY_ID = 'space-on-map-body'

defineProps<{
  /** The added satellites. */
  added: OnMapSatellite[]
  /** The NORAD id of the row whose accordion is open here, or ''. */
  expandedNoradId: string
}>()

defineSlots<{
  /** The open row's accordion body. */
  accordion?: () => unknown
}>()

const expanded = defineModel<boolean>('expanded', { required: true })

const emit = defineEmits<{
  /** A row was opened or shut: the whole satellite, so the caller has its name too. */
  toggle: [satellite: OnMapSatellite]
  remove: [noradId: string]
  clearAll: []
  hover: [noradId: string | null]
}>()

const root = ref<HTMLElement | null>(null)

/** Moves focus to the section's header button. */
function focusHeader(): void {
  root.value?.querySelector<HTMLButtonElement>('.base-accordion-toggle')?.focus()
}

// Read from the DOM, in list order: a v-for template ref array doesn't promise
// to keep the source order.
async function removeAt(index: number, noradId: string): Promise<void> {
  emit('remove', noradId)
  await nextTick()
  const removeButtons = root.value?.querySelectorAll<HTMLButtonElement>('.space-on-map-row-remove')
  if (!removeButtons?.length) focusHeader()
  else removeButtons[Math.min(index, removeButtons.length - 1)]?.focus()
}

function clearAll(): void {
  emit('clearAll')
  focusHeader()
}
</script>

<template>
  <div ref="root" class="space-on-map">
    <BaseAccordionSection
      v-model:expanded="expanded"
      title="On the map"
      :body-id="BODY_ID"
      body-class="space-on-map-body"
    >
      <template #header-extra>
        <span class="space-on-map-count"
          >{{ added.length }} added · max {{ MAX_MAP_SATELLITES }}</span
        >
      </template>
      <ul
        v-if="added.length > 0"
        class="space-on-map-list"
        :class="{ 'space-on-map-list--expanded': expandedNoradId !== '' }"
        aria-label="Added satellites"
      >
        <SpaceOnMapRow
          v-for="(satellite, index) in added"
          :key="satellite.noradId"
          :norad-id="satellite.noradId"
          :name="satellite.name"
          :secondary="satellite.secondary"
          :expanded="expandedNoradId === satellite.noradId"
          @toggle="emit('toggle', satellite)"
          @remove="removeAt(index, $event)"
          @hover="emit('hover', $event)"
        >
          <template #accordion><slot name="accordion" /></template>
        </SpaceOnMapRow>
      </ul>
      <p v-else class="space-on-map-empty">
        No satellites added. Open a satellite below and press “Add to map”.
      </p>
      <SpaceOnMapClearAll v-if="added.length > 0" :count="added.length" @confirm="clearAll" />
    </BaseAccordionSection>
  </div>
</template>

<style scoped>
/* The same spacing as Land's REPEATER FILTERS (LandRepeaterFilters.vue). */
.space-on-map {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding-top: 8px;
}

.space-on-map-count {
  margin-left: auto;
  font-family: var(--font-primary);
  font-size: 9px;
  letter-spacing: 0.1em;
  color: rgba(var(--ink-rgb), 0.35);
}

/* :deep because BaseAccordionSection renders the body as one of its two root
   nodes, which this component's scope attribute doesn't reach. */
.space-on-map :deep(.space-on-map-body) {
  display: flex;
  flex-direction: column;
  padding-bottom: 8px;
}

/* A long list scrolls on its own so the satellite results stay in view below
   it. Only the list scrolls: Clear all sits outside it, so its tooltip is never
   clipped. */
.space-on-map-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 40vh;
  overflow-y: auto;
}

/* An open accordion (polar plot, passes) is too tall for the capped list: it
   grows instead, and the pane's own scroll takes over. */
.space-on-map-list--expanded {
  max-height: none;
  overflow-y: visible;
}

.space-on-map-empty {
  margin: 0;
  padding: 4px 24px 12px;
  font-family: var(--font-primary);
  font-size: 10px;
  letter-spacing: 0.08em;
  line-height: 1.5;
  color: rgba(var(--ink-rgb), 0.55);
}
</style>
