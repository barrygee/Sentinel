import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { MeshMessage, MeshSending } from '../api/meshTypes'
import { meshConversations } from '../messages/conversations'
import { useMeshStore } from './meshStore'

/**
 * The messages, whom the radio can write to, and what is being written. Kept here because the panel
 * comes and goes.
 */
export const useMeshMessagesStore = defineStore('mesh-messages', () => {
  const mesh = useMeshStore()
  /** Newest first. */
  const messages = ref<MeshMessage[]>([])
  const sending = ref<MeshSending | null>(null)
  const readState = ref<'reading' | 'read' | 'failed'>('reading')
  const openKey = ref<string | null>(null)
  /** What is written but not sent, by conversation. */
  const drafts = ref<Record<string, string>>({})

  const conversations = computed(() =>
    meshConversations(
      messages.value,
      sending.value?.radio ?? null,
      (publicKey) => mesh.nodes.get(publicKey)?.name ?? null,
    ),
  )
  const openConversation = computed(
    () => conversations.value.find(({ key }) => key === openKey.value) ?? null,
  )

  /** This browser turned out to be able to send, or not. */
  function setSignedIn(signedIn: boolean): void {
    if (sending.value !== null) sending.value = { ...sending.value, signedIn }
  }

  return {
    messages,
    sending,
    readState,
    openKey,
    drafts,
    conversations,
    openConversation,
    setSignedIn,
  }
})
