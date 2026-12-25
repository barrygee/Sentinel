<template>
  <MeshRadioPane v-slot="{ read }" :api="api" heading="SCOPES">
    <MeshPaneNote>
      A scope limits a channel’s messages to the repeaters set to pass it on. Add the ones used near
      you here, then choose one in each channel. Capitals count, so type a scope just as the
      repeaters have it.
    </MeshPaneNote>
    <form class="mesh-scopes-form" @submit.prevent="add(read)">
      <BaseTextField
        ref="nameField"
        v-model="newName"
        label="New scope"
        placeholder="e.g. northeast"
        maxlength="31"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        :error="changeError"
        error-alert
      />
      <MeshLogButton type="submit" class="mesh-scopes-add" :disabled="!canAdd">Add</MeshLogButton>
    </form>
    <ul v-if="scopes.length > 0" class="mesh-scopes-list" aria-label="Scopes">
      <MeshScopeRow
        v-for="scope in scopes"
        :key="scope"
        :scope="scope"
        :used-by="channelsUsing(scope)"
        @remove="remove(scope, read)"
      />
    </ul>
    <MeshPaneNote v-else>No scopes yet.</MeshPaneNote>
  </MeshRadioPane>
</template>

<script setup lang="ts">
/** The scopes a channel can be limited to: add one, or remove one. */
import { computed, ref } from 'vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import type { MeshApi } from '../api/meshApi'
import { useRadioChange } from '../composables/useRadioChange'
import MeshLogButton from '../log/MeshLogButton.vue'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import MeshPaneNote from './MeshPaneNote.vue'
import MeshRadioPane from './MeshRadioPane.vue'
import MeshScopeRow from './MeshScopeRow.vue'

const props = defineProps<{
  api: Pick<MeshApi, 'listMessages' | 'getSending' | 'signInToSend' | 'addScope' | 'removeScope'>
}>()

const store = useMeshMessagesStore()
const newName = ref('')
const nameField = ref<{ focus: () => void } | null>(null)
const { isSaving, changeError, change } = useRadioChange()

/* v8 ignore start -- the pane shows this list only once `sending` has been read */
const scopes = computed(() => store.sending?.scopes ?? [])
/* v8 ignore stop */
const canAdd = computed(() => !isSaving.value && newName.value.trim() !== '')

function channelsUsing(scope: string): string[] {
  const channels = store.sending?.radio?.channels ?? []
  return channels.filter((channel) => channel.scope === scope).map(({ name }) => name)
}

async function add(read: () => Promise<void>): Promise<void> {
  if (!canAdd.value) return
  const name = newName.value
  if (await change(() => props.api.addScope(name), 'The scope could not be added.')) {
    newName.value = ''
    await read()
  }
}

async function remove(scope: string, read: () => Promise<void>): Promise<void> {
  if (await change(() => props.api.removeScope(scope), 'The scope could not be removed.')) {
    await read()
  }
  // The row's buttons have gone, and the keyboard would go with them.
  nameField.value?.focus()
}
</script>

<style scoped>
.mesh-scopes-form {
  display: grid;
  gap: 12px;
}

.mesh-scopes-add {
  justify-self: start;
}

.mesh-scopes-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
