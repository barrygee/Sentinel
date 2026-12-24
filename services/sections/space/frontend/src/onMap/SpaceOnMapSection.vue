<script setup lang="ts">
/**
 * The ON THE MAP section folded under the FILTER pane's search box, drawn like
 * Comms's REPEATER FILTERS (`BaseAccordionSection`): the header shows how many
 * satellites have been added; the body lists each with a ✕, then the
 * caller's `skyPlot` slot under the list. It also reports (`cramped`) when
 * it has grown so tall that the FILTER results below have no useful room. A row opens like a FILTER result row, with the caller's
 * `accordion` slot under it. With nothing added it says how to add a satellite. It only lays
 * the list out and reports what the operator did; `SpaceOnMapControl` acts on
 * it.
 *
 * After a removal (✕ then ✓) focus moves to the row that took the removed one's place (or the
 * one above when the last went), so a keyboard user can keep removing. When
 * no added row is left, focus goes to the section header.
 */
import { nextTick, ref, watch } from 'vue'
import BaseAccordionSection from '@sentinel/ui/base/BaseAccordionSection.vue'
import { MAX_MAP_SATELLITES } from '../stores/space'
import SpaceOnMapRow from './SpaceOnMapRow.vue'
import { useResultsRoom } from './useResultsRoom'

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
  /** Shown under the list while it has satellites: the sky plot. */
  skyPlot?: () => unknown
}>()

const expanded = defineModel<boolean>('expanded', { required: true })

const emit = defineEmits<{
  /** A row was opened or shut: the whole satellite, so the caller has its name too. */
  toggle: [satellite: OnMapSatellite]
  remove: [noradId: string]
  hover: [noradId: string | null]
  /**
   * Whether the FILTER results under this section have too little room left
   * to show (see `useResultsRoom`): the caller hides them while true.
   */
  cramped: [cramped: boolean]
}>()

const root = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)

// The body is always in the DOM (folded is v-show), and the room is only
// measured after mount, so the root is there to search.
const { cramped } = useResultsRoom(
  root,
  () => root.value!.querySelector<HTMLElement>(`#${BODY_ID}`),
  content,
)
watch(cramped, (isCramped) => emit('cramped', isCramped))

/** Moves focus to the section's header button. */
function focusHeader(): void {
  root.value?.querySelector<HTMLButtonElement>('.base-accordion-toggle')?.focus()
}

// Read from the DOM, in list order: a v-for template ref array doesn't promise
// to keep the source order.
async function removeAt(index: number, noradId: string): Promise<void> {
  emit('remove', noradId)
  await nextTick()
  const removeButtons = root.value?.querySelectorAll<HTMLButtonElement>('.ba-armed-remove-trigger')
  if (!removeButtons?.length) focusHeader()
  else removeButtons[Math.min(index, removeButtons.length - 1)]?.focus()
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
      <div ref="content" class="space-on-map-content">
        <ul v-if="added.length > 0" class="space-on-map-list" aria-label="Added satellites">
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
        <slot v-if="added.length > 0" name="skyPlot" />
      </div>
    </BaseAccordionSection>
  </div>
</template>

<style scoped>
/* The same spacing as Comms's REPEATER FILTERS (CommsRepeaterFilters.vue).
   The FILTER pane puts this section above its results, outside their scroll,
   and the results take the height it leaves (flex: 1 on .bfp-results). It
   takes its natural height until that would overrun the pane, then shrinks
   with its body scrolling; its header never shrinks. When too little is
   left for the results, SpaceFilter hides them (useResultsRoom) and this
   section has the whole pane. */
.space-on-map {
  flex: 0 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding-top: 8px;
}

/* :deep because BaseAccordionSection renders the header as one of its two
   root nodes. A squashed header pushed its absolutely placed chevron below
   the bar. */
.space-on-map :deep(.base-accordion-toggle) {
  flex-shrink: 0;
}

.space-on-map-count {
  margin-left: auto;
  font-family: var(--font-primary);
  font-size: 9px;
  letter-spacing: 0.1em;
  color: rgba(var(--ink-rgb), 0.35);
}

/* :deep because BaseAccordionSection renders the body as one of its two root
   nodes, which this component's scope attribute doesn't reach. The list, an
   open row and the sky plot scroll here as one box. */
.space-on-map :deep(.space-on-map-body) {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: 8px;
  /* No scrollbar, like the results under it (BaseFilterPanel's .bfp-results). */
  scrollbar-width: none;
}

.space-on-map :deep(.space-on-map-body)::-webkit-scrollbar {
  display: none;
}

/* The content keeps its full height and the body scrolls, rather than the
   parts squashing to fit; useResultsRoom measures it. */
.space-on-map-content {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}

.space-on-map-list {
  list-style: none;
  margin: 0;
  padding: 0;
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
