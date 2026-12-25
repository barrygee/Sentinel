<template>
  <form class="mesh-sending-sign-in" @submit.prevent="signIn">
    <p :id="noteId" class="mesh-sending-sign-in-note">
      Sign in to transmit from this browser. You’re asked only once.
    </p>
    <BaseTextField
      v-model="username"
      label="Username"
      maxlength="32"
      autocomplete="username"
      autocapitalize="none"
      spellcheck="false"
      :described-by="noteId"
    />
    <BaseTextField
      ref="passwordField"
      v-model="password"
      label="Password"
      input-type="password"
      maxlength="128"
      autocomplete="current-password"
      :error="signInError"
      error-alert
    />
    <MeshLogButton type="submit" class="mesh-sending-sign-in-button" :disabled="!canSignIn">
      {{ isChecking ? 'Checking…' : 'Sign in' }}
    </MeshLogButton>
  </form>
</template>

<script setup lang="ts">
/** Asks for the sending username and password, which let this browser send from then on. */
import { computed, nextTick, ref, useId } from 'vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import { MeshApiError, type MeshApi } from '../api/meshApi'
import MeshLogButton from '../log/MeshLogButton.vue'

const props = defineProps<{ api: Pick<MeshApi, 'signInToSend'> }>()
const emit = defineEmits<{
  /** The username and password were right. */
  signedIn: []
}>()

const noteId = useId()
const username = ref('')
const password = ref('')
const signInError = ref('')
const isChecking = ref(false)
const passwordField = ref<{ focus: () => void } | null>(null)

const canSignIn = computed(
  () => !isChecking.value && username.value.trim() !== '' && password.value !== '',
)

async function signIn(): Promise<void> {
  if (!canSignIn.value) return
  isChecking.value = true
  signInError.value = ''
  try {
    await props.api.signInToSend(username.value, password.value)
    emit('signedIn')
  } catch (error) {
    const reason = error instanceof MeshApiError ? error.reason : null
    signInError.value = reason ?? 'Sentinel could not check them.'
    password.value = ''
    await nextTick()
    passwordField.value?.focus()
  } finally {
    isChecking.value = false
  }
}
</script>

<style scoped>
.mesh-sending-sign-in {
  display: grid;
  flex: none;
  gap: 12px;
  padding: 16px 24px 24px;
}

.mesh-sending-sign-in-note {
  margin: 0 0 4px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-sending-sign-in-button {
  justify-self: start;
}
</style>
