<template>
  <MeshConversationList :api="api" :search-text="searchText" @changed="read" />
</template>

<script setup lang="ts">
/** The messages, by conversation, kept up to date while they are on show. */
import type { MeshApi } from '../api/meshApi'
import { useMeshMessages } from '../composables/useMeshMessages'
import MeshConversationList from './MeshConversationList.vue'

const props = defineProps<{
  api: Pick<
    MeshApi,
    'listMessages' | 'getSending' | 'sendMessage' | 'signInToSend' | 'setChannelScope' | 'addScope'
  >
  /** Lists only the conversations with this in their name. */
  searchText: string
}>()

const { read } = useMeshMessages(props.api)
</script>
