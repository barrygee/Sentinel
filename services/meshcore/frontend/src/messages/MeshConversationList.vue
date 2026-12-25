<template>
  <div class="mesh-conversation-list">
    <BaseSearchField
      v-model="searchText"
      label="Search conversations"
      placeholder="Search channels and contacts"
      :landmark="false"
    />
    <p class="mesh-conversation-list-note" role="status">{{ note }}</p>
    <ul
      v-if="listed.length > 0"
      ref="rowsRef"
      class="mesh-conversation-rows"
      aria-label="Conversations"
    >
      <MeshConversationRow
        v-for="conversation in listed"
        :key="conversation.key"
        :conversation="conversation"
        :data-conversation="conversation.key"
        @open="emit('open', conversation.key)"
      />
    </ul>
    <MeshLogButton
      v-if="listed.length < matches.length"
      class="mesh-conversation-list-more"
      @click="rowLimit += ROWS_AT_A_TIME"
    >
      Show more
    </MeshLogButton>
  </div>
</template>

<script setup lang="ts">
/** Every channel and contact there is something from, or that can be written to. */
import { computed, ref } from 'vue'
import BaseSearchField from '@sentinel/ui/base/BaseSearchField.vue'
import MeshLogButton from '../log/MeshLogButton.vue'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import MeshConversationRow from './MeshConversationRow.vue'

const ROWS_AT_A_TIME = 100

const emit = defineEmits<{ open: [conversationKey: string] }>()

const store = useMeshMessagesStore()
const searchText = ref('')
const rowLimit = ref(ROWS_AT_A_TIME)
const rowsRef = ref<HTMLElement | null>(null)

const matches = computed(() => {
  const wanted = searchText.value.trim().toLowerCase()
  return store.conversations.filter(({ label }) => label.toLowerCase().includes(wanted))
})
const listed = computed(() => matches.value.slice(0, rowLimit.value))
const note = computed(() => {
  if (listed.value.length > 0) return ''
  if (store.conversations.length > 0) return 'No channel or contact matches.'
  if (store.readState === 'reading') return 'Reading the messages…'
  if (store.readState === 'failed') return 'The messages can’t be read.'
  return 'No messages yet.'
})

defineExpose({
  /** Move the keyboard to a conversation's row, when it is listed. */
  focusConversation(conversationKey: string | null): void {
    const rows = [...(rowsRef.value?.querySelectorAll<HTMLElement>('[data-conversation]') ?? [])]
    rows
      .find((row) => row.dataset.conversation === conversationKey)
      ?.querySelector('button')
      ?.focus()
  },
})
</script>

<style scoped>
.mesh-conversation-list {
  display: grid;
}

.mesh-conversation-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-conversation-list-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-conversation-list-note:not(:empty) {
  padding: 16px 24px;
}

.mesh-conversation-list > .mesh-conversation-list-more {
  justify-self: start;
  margin: 20px 24px;
}
</style>
