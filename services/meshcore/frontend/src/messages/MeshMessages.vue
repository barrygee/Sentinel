<template>
  <MeshConversationView
    v-if="store.openConversation"
    :key="store.openConversation.key"
    :api="api"
    :conversation="store.openConversation"
    @close="close"
    @changed="read"
  />
  <MeshConversationList
    v-else
    ref="listRef"
    :search-text="searchText"
    @open="store.openKey = $event"
  />
</template>

<script setup lang="ts">
/** The messages: a list of conversations, or the one that is open. */
import { nextTick, ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { useMeshMessages } from '../composables/useMeshMessages'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import MeshConversationList from './MeshConversationList.vue'
import MeshConversationView from './MeshConversationView.vue'

const props = defineProps<{
  api: Pick<
    MeshApi,
    'listMessages' | 'getSending' | 'sendMessage' | 'signInToSend' | 'setChannelScope'
  >
  /** Lists only the conversations with this in their name. */
  searchText: string
}>()

const store = useMeshMessagesStore()
const { read } = useMeshMessages(props.api)
const listRef = ref<InstanceType<typeof MeshConversationList> | null>(null)

/** Back to the list, with the keyboard where it was. */
async function close(): Promise<void> {
  const closedKey = store.openKey
  store.openKey = null
  await nextTick()
  listRef.value?.focusConversation(closedKey)
}
</script>
