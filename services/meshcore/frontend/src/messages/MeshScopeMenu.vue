<template>
  <div ref="menuRef" class="mesh-scope-menu">
    <span
      :class="captionIsName ? 'mesh-scope-menu-name' : 'mesh-scope-menu-caption'"
      aria-hidden="true"
    >
      {{ caption }}
    </span>
    <SettingsDropdown
      class="mesh-scope-menu-choice"
      :model-value="scope"
      :options="options"
      :disabled="isSaving"
      :accessible-name="accessibleName"
      @update:model-value="choose"
    />
    <MeshNewScopeForm
      v-if="isAdding"
      ref="newScopeForm"
      class="mesh-scope-menu-new"
      :error="changeError"
      :is-saving="isSaving"
      :add="addAndChoose"
    >
      <template #actions>
        <MeshLogButton @click="stopAdding">Cancel</MeshLogButton>
      </template>
    </MeshNewScopeForm>
    <p v-else-if="changeError" class="mesh-scope-menu-error" role="alert">{{ changeError }}</p>
  </div>
</template>

<script setup lang="ts">
/** Chooses one scope, or none, or adds one to choose. The choice is saved at once. */
import { computed, nextTick, ref } from 'vue'
import SettingsDropdown from '@sentinel/ui/base/SettingsDropdown.vue'
import { useRadioChange } from '../composables/useRadioChange'
import MeshLogButton from '../log/MeshLogButton.vue'
import MeshNewScopeForm from './MeshNewScopeForm.vue'

// No scope can have a space in its name.
const ADD_SCOPE = 'add scope'

const props = defineProps<{
  /** The one in use, or '' for none. */
  scope: string
  /** The scopes to choose from. */
  scopes: string[]
  /** What choosing none is called. */
  noneLabel: string
  caption: string
  /** Set the caption as a name, in a list where the menus line up. */
  captionIsName?: boolean
  accessibleName: string
  save: (scope: string) => Promise<void>
  /** Add a scope to the ones to choose from. */
  addScope: (name: string) => Promise<void>
}>()
const emit = defineEmits<{
  /** What the store holds is out of date. */
  changed: []
}>()

const { isSaving, changeError, change } = useRadioChange()
const menuRef = ref<HTMLElement | null>(null)
const isAdding = ref(false)
const newScopeForm = ref<{ focus: () => void } | null>(null)

const options = computed(() => {
  // One set elsewhere, as in the MeshCore app, needn't be in the list.
  const isListed = props.scope === '' || props.scopes.includes(props.scope)
  const names = isListed ? props.scopes : [props.scope, ...props.scopes]
  return [
    { value: '', label: props.noneLabel },
    ...names.map((name) => ({ value: name, label: name })),
    { value: ADD_SCOPE, label: 'Add a scope…' },
  ]
})

async function choose(scope: string): Promise<void> {
  if (scope === ADD_SCOPE) {
    changeError.value = ''
    isAdding.value = true
    await nextTick()
    newScopeForm.value?.focus()
    return
  }
  isAdding.value = false
  await change(() => props.save(scope), 'The scope could not be saved.')
  emit('changed')
}

async function addAndChoose(name: string): Promise<boolean> {
  const isChosen = await change(async () => {
    await props.addScope(name)
    // The list keeps it without the "#" some write in front.
    await props.save(name.trim().replace(/^#/, ''))
  }, 'The scope could not be added.')
  // Even when choosing it failed, it may be in the list now.
  emit('changed')
  if (isChosen) await stopAdding()
  return isChosen
}

async function stopAdding(): Promise<void> {
  isAdding.value = false
  changeError.value = ''
  await nextTick()
  // The form had the keyboard, and has gone.
  menuRef.value?.querySelector('button')?.focus()
}
</script>

<style scoped>
.mesh-scope-menu {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
}

.mesh-scope-menu-name {
  /* One width for all, so the menus of a list line up. */
  flex: 0 0 110px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mesh-scope-menu-caption {
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--mesh-ink, #ffffff);
}

/* A scope's capitals count, so its name is shown as it is written. */
.mesh-scope-menu-choice :deep(.settings-dropdown-text),
.mesh-scope-menu-choice :deep(.settings-dropdown-item) {
  font-size: 13px;
  letter-spacing: 0.06em;
  text-transform: none;
}

/* The dropdown's own ink is too faint in a night-vision theme. */
.mesh-scope-menu-choice :deep(.settings-dropdown-text),
.mesh-scope-menu-choice :deep(.settings-dropdown-item) {
  color: var(--mesh-ink, #ffffff);
}

/* So is any ink on its own ground while it is open; the list under it shows that it is. */
.mesh-scope-menu-choice.settings-dropdown--open :deep(.settings-dropdown-trigger) {
  background-color: var(--mesh-control-bg, rgb(255 255 255 / 6%));
}

.mesh-scope-menu-new {
  flex-basis: 100%;
}

.mesh-scope-menu-error {
  flex-basis: 100%;
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
}
</style>
