<template>
  <MeshRadioPane v-slot="{ read }" :api="api" heading="SCOPES">
    <MeshPaneNote>
      A scope limits a channel’s messages to the repeaters set to pass it on. Add the ones used near
      you, then choose one for each channel below. Capitals count, so type a scope just as the
      repeaters have it.
    </MeshPaneNote>
    <MeshNewScopeForm
      ref="newScopeForm"
      :error="changeError"
      :is-saving="isSaving"
      :add="(name) => add(name, read)"
    />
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
    <MeshDetailSection heading="Channels">
      <MeshPaneNote v-if="channels.length === 0">
        Connect the companion radio to choose scopes for its channels.
      </MeshPaneNote>
      <ul v-else class="mesh-scopes-channels">
        <li v-for="channel in channels" :key="channel.index">
          <MeshChannelScope named :api="api" :channel="channel" :scopes="scopes" @changed="read" />
        </li>
      </ul>
    </MeshDetailSection>
    <MeshDefaultScope
      v-if="store.sending?.radio"
      :api="api"
      :default-scope="store.sending.radio.defaultScope"
      :scopes="scopes"
      @changed="read"
    />
  </MeshRadioPane>
</template>

<script setup lang="ts">
/** The scopes a channel can be limited to, which one each of the radio's channels uses, and the radio's own. */
import { computed, ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { useRadioChange } from '../composables/useRadioChange'
import MeshDetailSection from '../log/MeshDetailSection.vue'
import MeshChannelScope from '../messages/MeshChannelScope.vue'
import MeshNewScopeForm from '../messages/MeshNewScopeForm.vue'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import MeshDefaultScope from './MeshDefaultScope.vue'
import MeshPaneNote from './MeshPaneNote.vue'
import MeshRadioPane from './MeshRadioPane.vue'
import MeshScopeRow from './MeshScopeRow.vue'

const props = defineProps<{
  api: Pick<
    MeshApi,
    | 'listMessages'
    | 'getSending'
    | 'signInToSend'
    | 'addScope'
    | 'removeScope'
    | 'setChannelScope'
    | 'setDefaultScope'
  >
}>()

const store = useMeshMessagesStore()
const newScopeForm = ref<{ focus: () => void } | null>(null)
const { isSaving, changeError, change } = useRadioChange()

/* v8 ignore start -- the pane shows this list only once `sending` has been read */
const scopes = computed(() => store.sending?.scopes ?? [])
/* v8 ignore stop */

const channels = computed(() => store.sending?.radio?.channels ?? [])

function channelsUsing(scope: string): string[] {
  return channels.value.filter((channel) => channel.scope === scope).map(({ name }) => name)
}

async function add(name: string, read: () => Promise<void>): Promise<boolean> {
  const isAdded = await change(() => props.api.addScope(name), 'The scope could not be added.')
  if (isAdded) await read()
  return isAdded
}

async function remove(scope: string, read: () => Promise<void>): Promise<void> {
  if (await change(() => props.api.removeScope(scope), 'The scope could not be removed.')) {
    await read()
  }
  // The row's buttons have gone, and the keyboard would go with them.
  newScopeForm.value?.focus()
}
</script>

<style scoped>
.mesh-scopes-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-scopes-channels {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
