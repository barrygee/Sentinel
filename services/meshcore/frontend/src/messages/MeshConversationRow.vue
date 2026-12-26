<template>
  <MeshDisclosureRow :open="open" @toggle="emit('toggle')">
    <template #summary>
      <span class="mesh-conversation-row-name">{{ conversation.label }}</span>
      <span v-if="!open" class="mesh-conversation-row-latest">{{ latestText }}</span>
    </template>
    <MeshConversationView :api="api" :conversation="conversation" @changed="emit('changed')" />
  </MeshDisclosureRow>
</template>

<script setup lang="ts">
/** One conversation in the list: its latest message, or all of it when it is open. */
import { computed } from 'vue'
import type { MeshApi } from '../api/meshApi'
import MeshDisclosureRow from '../log/MeshDisclosureRow.vue'
import type { MeshConversation } from './conversations'
import MeshConversationView from './MeshConversationView.vue'

const props = defineProps<{
  api: Pick<MeshApi, 'sendMessage' | 'signInToSend' | 'setChannelScope' | 'addScope'>
  conversation: MeshConversation
  open: boolean
}>()
const emit = defineEmits<{
  toggle: []
  /** What the store holds is out of date. */
  changed: []
}>()

const latestText = computed(() => {
  const latest = props.conversation.messages.at(-1)
  if (latest === undefined) return 'No messages yet'
  const author = latest.direction === 'out' ? 'You' : latest.senderName
  // In a direct conversation the row's own name already says who.
  const showsAuthor =
    author !== null && (latest.direction === 'out' || props.conversation.isChannel)
  return showsAuthor ? `${author}: ${latest.text}` : latest.text
})
</script>

<style scoped>
.mesh-conversation-row-name,
.mesh-conversation-row-latest {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mesh-conversation-row-name {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.mesh-conversation-row-latest {
  font-size: 10px;
  font-weight: 400;
  letter-spacing: 0.08em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}
</style>
