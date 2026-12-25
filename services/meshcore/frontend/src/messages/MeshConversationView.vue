<template>
  <div class="mesh-conversation">
    <div class="mesh-conversation-head">
      <MeshLogButton @click="emit('close')">Back</MeshLogButton>
      <h3 ref="headingRef" class="mesh-conversation-name" tabindex="-1">
        {{ conversation.label }}
      </h3>
    </div>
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
import { nextTick, onMounted, ref, watch } from 'vue'
import type { MeshApi } from '../api/meshApi'
import MeshLogButton from '../log/MeshLogButton.vue'
import type { MeshConversation } from './conversations'
import MeshMessageComposer from './MeshMessageComposer.vue'
import MeshMessageEntry from './MeshMessageEntry.vue'

const props = defineProps<{
  api: Pick<MeshApi, 'sendMessage' | 'signInToSend'>
  conversation: MeshConversation
}>()
const emit = defineEmits<{
  close: []
  /** What the store holds is out of date. */
  changed: []
}>()

const headingRef = ref<HTMLElement | null>(null)
const messagesRef = ref<HTMLElement | null>(null)

function showLatest(list: HTMLElement): void {
  list.scrollTop = list.scrollHeight
}

onMounted(() => {
  // The row that was pressed is gone, so the keyboard goes to what replaced it.
  headingRef.value?.focus()
  showLatest(messagesRef.value!)
})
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
  display: flex;
  flex-direction: column;
  height: 100%;
}

.mesh-conversation-head {
  display: flex;
  flex: none;
  gap: 14px;
  align-items: center;
  padding: 4px 24px 14px;
}

.mesh-conversation-name {
  margin: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mesh-conversation-name:focus {
  outline: none;
}

.mesh-conversation-messages {
  flex: 1;
  min-height: 80px;
  padding: 0 24px 8px;
  overflow-y: auto;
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
  font-size: 13px;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}
</style>
