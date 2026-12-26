<template>
  <div class="mesh-node-picker">
    <label :id="labelId" class="mesh-node-picker-label" :for="inputId">{{ label }}</label>
    <div class="mesh-node-picker-control">
      <div class="mesh-node-picker-field" :class="{ 'mesh-node-picker-field--open': isOpen }">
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
          @click="open"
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
        <!-- For the mouse only: the arrow keys open the list from the input. -->
        <span
          class="mesh-node-picker-arrow"
          aria-hidden="true"
          @mousedown.prevent
          @click="isOpen ? close() : openFromArrow()"
        >
        </span>
      </div>
      <ul
        v-show="isOpen"
        :id="listId"
        ref="listRef"
        class="mesh-node-picker-options"
        role="listbox"
        :aria-labelledby="labelId"
      >
        <!-- mousedown, not click: the input's blur closes the list before a click lands. -->
        <li
          v-for="(node, index) in options"
          :id="optionId(index)"
          :key="node?.publicKey ?? 'any'"
          class="mesh-node-picker-option"
          :class="{
            'mesh-node-picker-option--active': index === activeIndex,
            'mesh-node-picker-option--selected': (node?.publicKey ?? null) === modelValue,
          }"
          role="option"
          :aria-selected="index === activeIndex"
          @mousedown.prevent="choose(node)"
        >
          <span>{{ node ? nodeLabel(node) : 'Any node' }}</span>
          <span v-if="node" class="mesh-node-picker-role">{{
            MESH_NODE_SYMBOLS[node.role].label
          }}</span>
        </li>
      </ul>
    </div>
    <p class="mesh-node-picker-empty" role="status">
      {{ searchText && options.length === 0 ? 'No node matches.' : '' }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * Choose one node from a dropdown of them all, latest active first, or type part
 * of its name or the start of its key to narrow the list.
 */
import { computed, nextTick, ref, shallowRef, useId } from 'vue'
import CloseIcon from '@sentinel/ui/icons/CloseIcon.vue'
import { MESH_NODE_SYMBOLS } from '../map/meshSymbols'
import type { MeshNode } from '../api/meshTypes'
import { searchNodes } from '../nodes/nodeSearch'
import { useMeshStore } from '../stores/meshStore'
import { nodeLabel } from './packetText'

/** Enough to scroll through; a bigger mesh is searched by typing. */
const MAX_NODES = 200

defineProps<{ label: string }>()
/** The chosen node's public key, or null for any node. */
const modelValue = defineModel<string | null>({ required: true })

const store = useMeshStore()
const inputRef = ref<HTMLInputElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const inputId = useId()
const labelId = useId()
const listId = useId()

/** What is being typed, or null while the field shows the choice. */
const searchText = ref<string | null>(null)
const activeIndex = ref(-1)

/**
 * The nodes on offer, null being any node. Fixed when the list opens or the text
 * changes, and not worked out again as nodes come and go: the options would
 * change places under the operator's choice.
 */
const options = shallowRef<readonly (MeshNode | null)[]>([])
const isOpen = computed(() => options.value.length > 0)
const chosenLabel = computed(() => {
  if (modelValue.value === null) return ''
  const node = store.nodes.get(modelValue.value)
  return nodeLabel(node ?? { name: null, publicKey: modelValue.value })
})

const optionId = (index: number): string => `${listId}-${index}`

function offer(text: string): void {
  const found = searchNodes(store.nodes.values(), text).slice(0, MAX_NODES)
  options.value = text ? found : [null, ...found]
}

function search(text: string): void {
  searchText.value = text
  offer(text)
  activeIndex.value = -1
}

/** Show every node, pointing at the current choice. The text is selected, so typing replaces it. */
function open(): void {
  if (isOpen.value) return
  offer('')
  // A frame later: a click on text already selected clears the selection after this runs.
  requestAnimationFrame(() => inputRef.value?.select())
  pointAt(options.value.findIndex((node) => (node?.publicKey ?? null) === modelValue.value))
}

function openFromArrow(): void {
  inputRef.value?.focus()
  open()
}

/** Make an option the active one and scroll it into view. */
function pointAt(index: number): void {
  activeIndex.value = index
  void nextTick(() => {
    const list = listRef.value
    const option = list?.children[index] as HTMLElement | undefined
    if (!list || !option) return
    const lowestTop = option.offsetTop + option.offsetHeight - list.clientHeight
    list.scrollTop = Math.min(option.offsetTop, Math.max(list.scrollTop, lowestTop))
  })
}

/** Stop searching; the field goes back to showing the choice. */
function close(): void {
  searchText.value = null
  options.value = []
  activeIndex.value = -1
}

function choose(node: MeshNode | null): void {
  modelValue.value = node?.publicKey ?? null
  close()
}

function clear(): void {
  modelValue.value = null
  close()
  inputRef.value?.focus()
}

function moveActive(step: 1 | -1): void {
  const count = options.value.length
  // From no option, down goes to the first and up to the last.
  const from = activeIndex.value === -1 && step === -1 ? 0 : activeIndex.value
  pointAt((from + step + count) % count)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && (isOpen.value || searchText.value !== null)) {
    event.stopPropagation()
    close()
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (isOpen.value) moveActive(event.key === 'ArrowDown' ? 1 : -1)
    // With text that matches nothing there is no list to open.
    else if (searchText.value === null) open()
  } else if (isOpen.value && event.key === 'Enter') {
    event.preventDefault()
    choose(options.value[Math.max(0, activeIndex.value)]!)
  }
}
</script>

<style scoped>
/* Drawn as SettingsDropdown, which can't be typed in, is drawn in MeshScopeMenu:
   change one with the other. */
.mesh-node-picker {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  align-items: center;
}

.mesh-node-picker-label {
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--mesh-ink, #ffffff);
}

.mesh-node-picker-control {
  position: relative;
  min-width: 0;
}

.mesh-node-picker-field {
  display: flex;
  background: var(--mesh-select-bg, #26292e);
}

.mesh-node-picker-field--open {
  background: var(--mesh-control-bg, rgb(255 255 255 / 6%));
}

/* While open, the list under the field shows where the focus is. */
.mesh-node-picker-field:not(.mesh-node-picker-field--open):has(
    .mesh-node-picker-input:focus-visible
  ) {
  outline: 2px solid var(--mesh-focus-ring, #ffffff);
  outline-offset: -2px;
}

/* The field around it shows the focus (the app-wide ring is !important). */
.mesh-node-picker-input:focus-visible {
  outline: none !important;
}

.mesh-node-picker-input,
.mesh-node-picker-option {
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.06em;
  color: var(--mesh-ink, #ffffff);
}

.mesh-node-picker-input {
  flex: 1;
  min-width: 0;
  height: 37px;
  padding: 0 0 0 12px;
  border: 0;
  background: none;
  text-overflow: ellipsis;
  cursor: pointer;
}

.mesh-node-picker-input::placeholder {
  color: inherit;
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

.mesh-node-picker-arrow {
  flex: none;
  width: 32px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5' viewBox='0 0 8 5'%3E%3Cpath d='M0 0l4 5 4-5z' fill='rgba(140,144,152,0.9)'/%3E%3C/svg%3E")
    center no-repeat;
  cursor: pointer;
  transition: transform 0.15s;
}

.mesh-node-picker-field--open .mesh-node-picker-arrow {
  transform: rotate(180deg);
}

.mesh-node-picker-options {
  position: absolute;
  z-index: 99999;
  right: 0;
  left: 0;
  max-height: 240px;
  margin: 6px 0 0;
  padding: 4px;
  overflow-y: auto;
  background: var(--mesh-menu-bg, #13171f);
  box-shadow: 0 10px 30px rgb(0 0 0 / 16%);
  list-style: none;
  scrollbar-width: thin;
}

.mesh-node-picker-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.mesh-node-picker-option:hover,
.mesh-node-picker-option--active {
  background: var(--mesh-select-bg, #26292e);
}

.mesh-node-picker-option--selected {
  font-weight: 600;
}

.mesh-node-picker-role {
  flex: none;
  font-size: 10px;
  font-weight: 400;
  letter-spacing: 0.08em;
}

.mesh-node-picker-empty {
  grid-column: 2;
  margin: 0;
  font-size: 13px;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-node-picker-empty:not(:empty) {
  padding: 10px 12px;
}

@media (pointer: coarse) {
  .mesh-node-picker-input,
  .mesh-node-picker-option {
    min-height: 44px;
  }

  .mesh-node-picker-clear,
  .mesh-node-picker-arrow {
    width: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mesh-node-picker-arrow {
    transition: none;
  }
}
</style>
