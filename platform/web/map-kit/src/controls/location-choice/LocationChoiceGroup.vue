<template>
  <div
    class="location-choice-group"
    role="radiogroup"
    :aria-label="groupLabel"
    @keydown="onGroupKey"
  >
    <RingOriginOption
      v-for="(choice, index) in choices"
      :key="choice.key"
      :name="choice.name"
      :detail="choice.detail"
      :selected="choice.selected"
      :disabled="choice.disabled"
      :tabindex="index === focusedIndex ? 0 : -1"
      @select="pick(index)"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * A single-select list of places (from `useLocationChoices`): a radio group
 * with a roving tabindex, arrow/Home/End keys that choose as they move, and
 * disabled rows that are listed but refuse the pick. Shared by the range-ring
 * origin picker and Land's APRS-IS centre, which each decide what a pick does
 * and what to announce.
 */
import { ref, watch } from 'vue'
import RingOriginOption from '@sentinel/map-kit/controls/range-rings/RingOriginOption.vue'
import type { LocationChoice } from '@sentinel/map-kit/composables/useLocationChoices'

const props = defineProps<{
  choices: LocationChoice[]
  /** The group's accessible name, e.g. "Centre range rings on". */
  groupLabel: string
}>()

const emit = defineEmits<{ select: [choice: LocationChoice] }>()

/**
 * Roving tabindex: the group is one tab stop, landing on the current choice.
 * With nothing selected (a pinned host that has left the fleet) the first row
 * takes the stop rather than leaving the group unreachable by keyboard.
 */
const focusedIndex = ref(0)
watch(
  () => props.choices,
  (current) => {
    const selected = current.findIndex((choice) => choice.selected)
    focusedIndex.value = selected === -1 ? 0 : selected
  },
  { immediate: true },
)

function pick(index: number): void {
  const choice = props.choices[index]
  /* v8 ignore start -- the index comes from the rendered list */
  if (!choice) return
  /* v8 ignore stop */
  // A place with no position can't be centred on; the row says so.
  if (choice.disabled) return
  emit('select', choice)
}

/** Move focus to a row and, radio-group style, choose it as you arrive. */
function moveTo(index: number, group: HTMLElement): void {
  focusedIndex.value = index
  const rows = group.querySelectorAll<HTMLElement>('[role="radio"]')
  rows[index]?.focus()
  pick(index)
}

function onGroupKey(event: KeyboardEvent): void {
  const group = event.currentTarget as HTMLElement
  const count = props.choices.length
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
    event.preventDefault()
    moveTo((focusedIndex.value + 1) % count, group)
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
    event.preventDefault()
    moveTo((focusedIndex.value - 1 + count) % count, group)
  } else if (event.key === 'Home') {
    event.preventDefault()
    moveTo(0, group)
  } else if (event.key === 'End') {
    event.preventDefault()
    moveTo(count - 1, group)
  }
}
</script>

<style scoped>
.location-choice-group {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 320px;
}
</style>
