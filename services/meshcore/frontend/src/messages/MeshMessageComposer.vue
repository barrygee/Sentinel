<template>
  <p v-if="obstacle" class="mesh-composer-obstacle">{{ obstacle }}</p>
  <MeshSendingSignIn v-else-if="!store.sending?.signedIn" :api="api" @signed-in="startWriting" />
  <form v-else class="mesh-composer" @submit.prevent="send">
    <BaseTextField
      ref="textField"
      v-model="draft"
      multiline
      rows="3"
      label="Message"
      :described-by="noteId"
      :error="textError"
    />
    <p :id="noteId" class="mesh-composer-note">
      {{ textBytes(draft) }} of {{ byteLimit }} bytes<template v-if="conversation.isChannel"
        >. Everyone on this channel can read it</template
      >
    </p>
    <p v-if="sendError" class="mesh-composer-error" role="alert">{{ sendError }}</p>
    <MeshLogButton type="submit" class="mesh-composer-send" :disabled="!canSend">
      {{ isSending ? 'Transmitting…' : 'Transmit' }}
    </MeshLogButton>
  </form>
</template>

<script setup lang="ts">
/** Writing a message, once this browser has signed in to send. */
import { computed, nextTick, ref, useId } from 'vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import { MeshApiError, type MeshApi } from '../api/meshApi'
import type { MeshMessageTarget } from '../api/meshTypes'
import MeshLogButton from '../log/MeshLogButton.vue'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import { textBytes, type MeshConversation } from './conversations'
import MeshSendingSignIn from './MeshSendingSignIn.vue'

const SIGN_IN_NEEDED_STATUS = 403

const props = defineProps<{
  api: Pick<MeshApi, 'sendMessage' | 'signInToSend'>
  conversation: MeshConversation
}>()
const emit = defineEmits<{
  /** A message was sent, or may have been, or this browser may now send: read it all again. */
  changed: []
}>()

const store = useMeshMessagesStore()
const noteId = useId()
const sendError = ref('')
const isSending = ref(false)
const textField = ref<{ focus: () => void } | null>(null)

const draft = computed({
  get: () => store.drafts[props.conversation.key] ?? '',
  set: (text: string) => {
    store.drafts[props.conversation.key] = text
  },
})

/** Why nothing can be written here, or '' when it can. */
const obstacle = computed(() => {
  if (store.sending === null) return 'Checking the companion radio…'
  if (!store.sending.loginSet)
    return 'Transmit is off. Set a username and password in Settings to turn it on.'
  if (store.sending.radio === null)
    return 'The companion radio isn’t connected, so you can’t reply.'
  if (props.conversation.target !== null) return ''
  return props.conversation.isChannel
    ? 'This channel isn’t set up on the companion radio, so you can’t reply.'
    : 'This node isn’t in the companion radio’s contacts, so you can’t reply.'
})
const byteLimit = computed(() => {
  const radio = store.sending?.radio
  /* v8 ignore start -- with no radio there is a reason instead of the box, so nothing asks this */
  if (!radio) return 0
  /* v8 ignore stop */
  return props.conversation.isChannel ? radio.channelTextBytes : radio.directTextBytes
})
const textError = computed(() =>
  textBytes(draft.value) > byteLimit.value ? 'Too long for one message' : '',
)
/** What pressing Transmit would send, or null while it can't be. */
const outgoing = computed<{ target: MeshMessageTarget; text: string } | null>(() => {
  const { target } = props.conversation
  const isReady = !isSending.value && textBytes(draft.value) > 0 && textError.value === ''
  return target !== null && isReady ? { target, text: draft.value } : null
})
const canSend = computed(() => outgoing.value !== null)

/** The sign-in fields give way to the message's, and the keyboard goes with it. */
async function startWriting(): Promise<void> {
  store.setSignedIn(true)
  // A read already on its way would still ask to sign in; this one replaces it.
  emit('changed')
  await nextTick()
  textField.value?.focus()
}

async function send(): Promise<void> {
  if (outgoing.value === null) return
  const { target, text } = outgoing.value
  const conversationKey = props.conversation.key
  isSending.value = true
  sendError.value = ''
  try {
    await props.api.sendMessage(target, text.trim())
    // Anything typed while it was going stays.
    if (store.drafts[conversationKey] === text) store.drafts[conversationKey] = ''
  } catch (error) {
    showFailure(error)
  } finally {
    isSending.value = false
    emit('changed')
  }
}

function showFailure(error: unknown): void {
  if (error instanceof MeshApiError && error.status === SIGN_IN_NEEDED_STATUS) {
    // The password was changed since: ask for the new one.
    store.setSignedIn(false)
    return
  }
  const reason = error instanceof MeshApiError ? error.reason : null
  sendError.value = reason ?? 'The message could not be transmitted.'
}
</script>

<style scoped>
.mesh-composer {
  display: grid;
  flex: none;
  gap: 12px;
  padding: 16px 24px 24px;
}

.mesh-composer-note,
.mesh-composer-error,
.mesh-composer-obstacle {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-composer-obstacle {
  flex: none;
  padding: 16px 24px 24px;
}

.mesh-composer-note {
  font-size: 10px;
  letter-spacing: 0.08em;
}

.mesh-composer-error {
  color: var(--mesh-ink, #ffffff);
}

.mesh-composer-send {
  justify-self: start;
}
</style>
