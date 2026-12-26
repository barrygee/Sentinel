<template>
  <div class="mesh-conversation-list">
    <p class="mesh-conversation-list-note" role="status">{{ note }}</p>
    <div class="mesh-conversation-groups">
      <MeshDetailSection
        v-for="{ heading, conversations } in groups"
        :key="heading"
        class="mesh-conversation-group"
        :heading="heading"
      >
        <ul class="mesh-conversation-rows">
          <MeshConversationRow
            v-for="conversation in conversations"
            :key="conversation.key"
            :conversation="conversation"
            :api="api"
            :open="conversation.key === store.openKey"
            @toggle="toggle(conversation.key)"
            @changed="emit('changed')"
          />
        </ul>
      </MeshDetailSection>
    </div>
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
/** Every channel, then every contact, there is something from or that can be written to. */
import { computed, ref, shallowRef, watch } from 'vue'
import type { MeshApi } from '../api/meshApi'
import MeshDetailSection from '../log/MeshDetailSection.vue'
import MeshLogButton from '../log/MeshLogButton.vue'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import MeshConversationRow from './MeshConversationRow.vue'

const ROWS_AT_A_TIME = 100

const props = defineProps<{
  api: Pick<MeshApi, 'sendMessage' | 'signInToSend' | 'setChannelScope' | 'addScope'>
  /** Lists only the conversations with this in their name. */
  searchText: string
}>()
const emit = defineEmits<{
  /** What the store holds is out of date. */
  changed: []
}>()

const store = useMeshMessagesStore()
const rowLimit = ref(ROWS_AT_A_TIME)
/**
 * The order when a conversation was opened. A new message would otherwise move rows about, and
 * take the keyboard from someone writing.
 */
const heldOrder = shallowRef<ReadonlyMap<string, number> | null>(null)
watch(
  () => store.openKey,
  (openKey) => {
    heldOrder.value =
      openKey === null ? null : new Map(store.conversations.map(({ key }, index) => [key, index]))
  },
  { immediate: true },
)

const matches = computed(() => {
  const wanted = props.searchText.trim().toLowerCase()
  const order = heldOrder.value
  const matching = store.conversations.filter(({ label }) => label.toLowerCase().includes(wanted))
  if (order) {
    const place = (key: string) => order.get(key) ?? order.size
    matching.sort((first, second) => place(first.key) - place(second.key))
  }
  return [
    ...matching.filter(({ isChannel }) => isChannel),
    ...matching.filter(({ isChannel }) => !isChannel),
  ]
})
const listed = computed(() => matches.value.slice(0, rowLimit.value))
const groups = computed(() =>
  [
    { heading: 'Channels', conversations: listed.value.filter(({ isChannel }) => isChannel) },
    { heading: 'Direct', conversations: listed.value.filter(({ isChannel }) => !isChannel) },
  ].filter(({ conversations }) => conversations.length > 0),
)
const note = computed(() => {
  if (listed.value.length > 0) return ''
  if (store.conversations.length > 0) return 'No channel or contact matches.'
  if (store.readState === 'reading') return 'Reading the messages…'
  if (store.readState === 'failed') return 'The messages can’t be read.'
  return 'No messages yet.'
})

function toggle(conversationKey: string): void {
  store.openKey = store.openKey === conversationKey ? null : conversationKey
}
</script>

<style scoped>
.mesh-conversation-list {
  display: grid;
}

.mesh-conversation-groups {
  display: grid;
  gap: 20px;
}

/* The rows have their own padding, so their focus fill reaches the panel's edges. */
.mesh-conversation-group {
  gap: 0;
}

.mesh-conversation-group :deep(.mesh-detail-section-heading) {
  padding: 4px 24px;
}

.mesh-conversation-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-conversation-list-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.mesh-conversation-list-note:not(:empty) {
  padding: 18px 24px;
}

.mesh-conversation-list > .mesh-conversation-list-more {
  justify-self: start;
  margin: 20px 24px;
}
</style>
