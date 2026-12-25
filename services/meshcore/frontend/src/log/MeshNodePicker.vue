<template>
  <div class="mesh-node-picker">
    <label :id="labelId" class="mesh-node-picker-label" :for="inputId">{{ label }}</label>
    <div class="mesh-node-picker-field">
      <input
        :id="inputId"
        ref="inputRef"
        class="mesh-node-picker-input"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="isOpen"
        :aria-controls="listId"
        :aria-activedescendant="isOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined"
        :value="searchText ?? chosenLabel"
        placeholder="Any node"
        autocomplete="off"
        spellcheck="false"
        @input="search(($event.target as HTMLInputElement).value)"
        @keydown="onKeydown"
        @blur="close"
      />
      <button
        v-if="modelValue !== null"
        type="button"
        class="mesh-node-picker-clear"
        :aria-label="`Clear ${label}`"
        @click="clear"
      >
        <CloseIcon />
      </button>
    </div>
    <ul
      v-show="isOpen"
      :id="listId"
      class="mesh-node-picker-options"
      role="listbox"
      :aria-labelledby="labelId"
    >
      <!-- mousedown, not click: the input's blur closes the list before a click lands. -->
      <li
        v-for="(node, index) in matches"
        :id="optionId(index)"
        :key="node.publicKey"
        class="mesh-node-picker-option"
        :class="{ 'mesh-node-picker-option--active': index === activeIndex }"
        role="option"
        :aria-selected="index === activeIndex"
        @mousedown.prevent="choose(node)"
      >
        <span>{{ nodeLabel(node) }}</span>
        <span class="mesh-node-picker-role">{{ MESH_NODE_SYMBOLS[node.role].label }}</span>
      </li>
    </ul>
    <p class="mesh-node-picker-empty" role="status">
      {{ searchText && matches.length === 0 ? 'No node matches.' : '' }}
    </p>
  </div>
</template>

<script setup lang="ts">
/** Choose one node by typing part of its name or the start of its key. */
import { computed, ref, shallowRef, useId } from 'vue'
import CloseIcon from '@sentinel/ui/icons/CloseIcon.vue'
import { MESH_NODE_SYMBOLS } from '../map/meshSymbols'
import type { MeshNode } from '../api/meshTypes'
import { searchNodes } from '../nodes/nodeSearch'
import { useMeshStore } from '../stores/meshStore'
import { nodeLabel } from './packetText'

const MAX_OPTIONS = 8

defineProps<{ label: string }>()
/** The chosen node's public key, or null for any node. */
const modelValue = defineModel<string | null>({ required: true })

const store = useMeshStore()
const inputRef = ref<HTMLInputElement | null>(null)
const inputId = useId()
const labelId = useId()
const listId = useId()

/** What is being typed, or null while the field shows the choice. */
const searchText = ref<string | null>(null)
const activeIndex = ref(-1)

/**
 * What the text found when it was typed. Not worked out again as nodes come and
 * go: the options would change places under the operator's choice.
 */
const matches = shallowRef<readonly MeshNode[]>([])
const isOpen = computed(() => matches.value.length > 0)
const chosenLabel = computed(() => {
  if (modelValue.value === null) return ''
  const node = store.nodes.get(modelValue.value)
  return nodeLabel(node ?? { name: null, publicKey: modelValue.value })
})

const optionId = (index: number): string => `${listId}-${index}`

function search(text: string): void {
  searchText.value = text
  matches.value = text ? searchNodes(store.nodes.values(), text).slice(0, MAX_OPTIONS) : []
  activeIndex.value = -1
}

/** Stop searching; the field goes back to showing the choice. */
function close(): void {
  searchText.value = null
  matches.value = []
  activeIndex.value = -1
}

function choose(node: MeshNode): void {
  modelValue.value = node.publicKey
  close()
}

function clear(): void {
  modelValue.value = null
  close()
  inputRef.value?.focus()
}

function moveActive(step: 1 | -1): void {
  const count = matches.value.length
  // From no option, down goes to the first and up to the last.
  const from = activeIndex.value === -1 && step === -1 ? 0 : activeIndex.value
  activeIndex.value = (from + step + count) % count
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && searchText.value !== null) {
    event.stopPropagation()
    close()
  } else if (event.key === 'Enter' && searchText.value === '') {
    // Emptied by hand: any node will do again.
    modelValue.value = null
    close()
  } else if (isOpen.value && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault()
    moveActive(event.key === 'ArrowDown' ? 1 : -1)
  } else if (isOpen.value && event.key === 'Enter') {
    event.preventDefault()
    choose(matches.value[Math.max(0, activeIndex.value)]!)
  }
}
</script>

<style scoped>
.mesh-node-picker {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  align-items: center;
  font-size: 13px;
  font-weight: 400;
}

.mesh-node-picker-label {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-node-picker-field {
  display: flex;
  background: var(--mesh-field-bg, rgb(0 0 0 / 30%));
}

/* Focus is the field filled, not ringed. */
.mesh-node-picker-field:has(.mesh-node-picker-input:focus) {
  background: var(--mesh-focus-bg, #ffffff);
  --mesh-ink: var(--mesh-focus-ink, #000000);
  --mesh-muted-ink: var(--mesh-focus-ink, #000000);
}

.mesh-node-picker-clear:focus-visible {
  outline: none !important;
  background: var(--mesh-focus-bg, #ffffff);
  color: var(--mesh-focus-ink, #000000);
}

.mesh-node-picker-input {
  flex: 1;
  min-width: 0;
  min-height: 38px;
  padding: 0 14px;
  border: 0;
  background: none;
  color: var(--mesh-ink, #ffffff);
  font: inherit;
}

/* The field around it shows the focus (the app-wide ring is !important). */
.mesh-node-picker-input:focus-visible {
  outline: none !important;
}

.mesh-node-picker-input::placeholder {
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  opacity: 1;
}

.mesh-node-picker-clear {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  border: 0;
  background: none;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  cursor: pointer;
}

.mesh-node-picker-options {
  grid-column: 2;
  margin: 0;
  padding: 0;
  background: var(--mesh-field-bg, rgb(0 0 0 / 30%));
  list-style: none;
}

.mesh-node-picker-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 38px;
  padding: 8px 14px;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.mesh-node-picker-option:hover {
  background: var(--mesh-control-hover-bg, rgb(255 255 255 / 12%));
}

.mesh-node-picker-role {
  flex: none;
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-node-picker-option--active {
  background: var(--mesh-focus-bg, #ffffff);
  color: var(--mesh-focus-ink, #000000);
}

.mesh-node-picker-option--active .mesh-node-picker-role {
  color: inherit;
}

.mesh-node-picker-empty {
  grid-column: 2;
  margin: 0;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-node-picker-empty:not(:empty) {
  padding: 10px 14px;
}

@media (pointer: coarse) {
  .mesh-node-picker-input,
  .mesh-node-picker-option {
    min-height: 44px;
  }

  .mesh-node-picker-clear {
    width: 44px;
  }
}
</style>
