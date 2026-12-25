<template>
  <li>
    <button type="button" class="mesh-conversation-row" @click="emit('open')">
      <span class="mesh-conversation-row-head">
        <span class="mesh-conversation-row-name">{{ conversation.label }}</span>
        <span class="mesh-conversation-row-kind">{{
          conversation.isChannel ? 'Channel' : 'Direct'
        }}</span>
      </span>
      <span class="mesh-conversation-row-latest">{{ latestText }}</span>
    </button>
  </li>
</template>

<script setup lang="ts">
/** One conversation in the list, with its latest message. */
import { computed } from 'vue'
import type { MeshConversation } from './conversations'

const props = defineProps<{ conversation: MeshConversation }>()
const emit = defineEmits<{ open: [] }>()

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
.mesh-conversation-row {
  display: grid;
  gap: 1px;
  width: 100%;
  min-height: 44px;
  padding: 13px 24px;
  border: 0;
  background: none;
  color: var(--mesh-ink, #ffffff);
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.mesh-conversation-row-head {
  display: flex;
  gap: 12px;
  align-items: baseline;
  justify-content: space-between;
  min-width: 0;
}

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

.mesh-conversation-row-kind {
  flex: none;
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font-weight: 400;
}

.mesh-conversation-row-latest {
  font-size: 10px;
  font-weight: 400;
  letter-spacing: 0.08em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-conversation-row:focus-visible {
  outline: none !important;
  background: var(--mesh-focus-bg, #ffffff);
  color: var(--mesh-focus-ink, #000000);
}

/* On the focus fill, the quieter text takes its ink. */
.mesh-conversation-row:focus-visible * {
  color: inherit;
}
</style>
