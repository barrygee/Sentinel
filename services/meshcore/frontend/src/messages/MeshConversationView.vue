<template>
  <div class="mesh-conversation">
    <MeshChannelScope
      v-if="channel"
      :api="api"
      :channel="channel"
      :scopes="store.sending!.scopes"
      @changed="emit('changed')"
    />
    <!-- A log: a screen reader reads out what is added at its end. -->
    <div
      ref="messagesRef"
      class="mesh-conversation-messages"
      role="log"
      tabindex="0"
      :aria-label="`Messages, ${conversation.label}`"
    >
      <p v-if="conversation.messages.length === 0" class="mesh-conversation-empty">
        No messages yet.
      </p>
      <ol v-else class="mesh-conversation-entries">
        <MeshMessageEntry
          v-for="message in conversation.messages"
          :key="message.id"
          :message="message"
        />
      </ol>
    </div>
    <MeshMessageComposer :api="api" :conversation="conversation" @changed="emit('changed')" />
  </div>
</template>

<script setup lang="ts">
/** One conversation, with the box to write in it. */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import type { MeshConversation } from './conversations'
import MeshChannelScope from './MeshChannelScope.vue'
import MeshMessageComposer from './MeshMessageComposer.vue'
import MeshMessageEntry from './MeshMessageEntry.vue'

const props = defineProps<{
  api: Pick<MeshApi, 'sendMessage' | 'signInToSend' | 'setChannelScope' | 'addScope'>
  conversation: MeshConversation
}>()
const emit = defineEmits<{
  /** What the store holds is out of date. */
  changed: []
}>()

const store = useMeshMessagesStore()
/** The radio's channel this is, when this browser may change it. */
const channel = computed(() => {
  const { target } = props.conversation
  if (!store.sending?.signedIn || target === null || !('channelIndex' in target)) return undefined
  return store.sending.radio?.channels.find(
    ({ index, name }) => index === target.channelIndex && name === target.channelName,
  )
})
const messagesRef = ref<HTMLElement | null>(null)

function showLatest(list: HTMLElement): void {
  list.scrollTop = list.scrollHeight
}

onMounted(() => showLatest(messagesRef.value!))
watch(
  () => props.conversation.messages.at(-1)?.id,
  async () => {
    const list = messagesRef.value!
    // Someone reading further up is left where they are.
    const isAtEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 60
    await nextTick()
    if (isAtEnd) showLatest(list)
  },
)
</script>

<style scoped>
.mesh-conversation {
  display: grid;
  gap: 16px;
}

/* A long conversation scrolls by itself, so the box to write in stays near. */
.mesh-conversation-messages {
  max-height: 40vh;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--mesh-muted-ink, rgb(255 255 255 / 70%)) transparent;
}

.mesh-conversation-entries {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-conversation-messages:focus-visible {
  outline: 2px solid var(--mesh-focus-bg, #ffffff);
  outline-offset: -2px;
}

.mesh-conversation-empty {
  margin: 0;
  font-size: 11px;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
</style>
