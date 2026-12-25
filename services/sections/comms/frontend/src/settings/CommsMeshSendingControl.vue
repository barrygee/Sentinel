<template>
  <form class="mesh-sending" @submit.prevent="saveLogin">
    <p class="mesh-sending-state" role="status">{{ stateText }}</p>
    <template v-if="sending !== null">
      <BaseTextField
        v-if="sending.loginSet"
        v-model="currentPassword"
        v-bind="PASSWORD_FIELD"
        label="Current password"
        autocomplete="current-password"
        :error="currentPasswordError"
        error-alert
      />
      <BaseTextField
        v-model="username"
        density="settings"
        layout="inline"
        maxlength="32"
        autocomplete="username"
        autocapitalize="none"
        spellcheck="false"
        :label="sending.loginSet ? 'New username' : 'Username'"
        :error="usernameError"
      />
      <BaseTextField
        v-model="newPassword"
        v-bind="PASSWORD_FIELD"
        autocomplete="new-password"
        :label="sending.loginSet ? 'New password' : 'Password'"
        hint="At least 8 characters"
        :error="newPasswordError"
      />
      <p v-if="saveError" class="mesh-sending-error" role="alert">{{ saveError }}</p>
      <div class="mesh-sending-actions">
        <BaseButton type="submit" variant="ghost" :disabled="isSaving">
          {{ sending.loginSet ? 'CHANGE LOGIN' : 'TURN ON TRANSMIT' }}
        </BaseButton>
        <BaseButton v-if="sending.loginSet" variant="ghost" :disabled="isSaving" @click="turnOff">
          TURN OFF TRANSMIT
        </BaseButton>
      </div>
    </template>
  </form>
</template>

<script setup lang="ts">
/**
 * Settings › COMMS › MESH › Transmit — the username and password a browser signs in with once before
 * it can send messages. Without them, nothing can be sent. Saved at once rather than with APPLY
 * CHANGES, because a change is checked against the current password, which is never shown again.
 */
import { computed, ref, watch } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { MeshApiError } from '@sentinel/meshcore/api/meshApi'
import type { MeshSending } from '@sentinel/meshcore/api/meshTypes'
import { commsMeshApi } from '../composables/commsMesh'

const PASSWORD_FIELD = {
  density: 'settings',
  layout: 'inline',
  inputType: 'password',
  maxlength: '128',
} as const
const MIN_PASSWORD_LENGTH = 8
const WRONG_PASSWORD_STATUS = 403

const settingsStore = useSettingsStore()
const sending = ref<MeshSending | null>(null)
const hasFailed = ref(false)
const currentPassword = ref('')
const username = ref('')
const newPassword = ref('')
const currentPasswordError = ref('')
const usernameError = ref('')
const newPasswordError = ref('')
const saveError = ref('')
const isSaving = ref(false)

const stateText = computed(() => {
  if (sending.value === null) return hasFailed.value ? 'Can’t be read just now.' : 'Checking…'
  return sending.value.loginSet
    ? 'Transmit is on. Each browser signs in once. Changing the login signs out the others.'
    : 'Transmit is off. Choose a username and password to turn it on.'
})

async function read(): Promise<void> {
  try {
    sending.value = await commsMeshApi.getSending()
    hasFailed.value = false
  } catch {
    hasFailed.value = true
  }
}

function clearErrors(): void {
  currentPasswordError.value = ''
  usernameError.value = ''
  newPasswordError.value = ''
  saveError.value = ''
}

async function change(wantedUsername: string, wantedPassword: string): Promise<void> {
  if (sending.value?.loginSet && currentPassword.value === '') {
    currentPasswordError.value = 'Enter the current password'
    return
  }
  isSaving.value = true
  try {
    await commsMeshApi.saveSendingLogin(currentPassword.value, wantedUsername, wantedPassword)
    currentPassword.value = ''
    username.value = ''
    newPassword.value = ''
    await read()
  } catch (error) {
    const reason = error instanceof MeshApiError ? error.reason : null
    if (error instanceof MeshApiError && error.status === WRONG_PASSWORD_STATUS) {
      currentPasswordError.value = reason ?? 'Wrong password.'
    } else {
      saveError.value = reason ?? 'The login could not be saved.'
    }
  } finally {
    isSaving.value = false
  }
}

async function saveLogin(): Promise<void> {
  clearErrors()
  if (username.value.trim() === '') usernameError.value = 'Enter a username'
  if (newPassword.value.length < MIN_PASSWORD_LENGTH) {
    newPasswordError.value = `Use at least ${MIN_PASSWORD_LENGTH} characters`
  }
  if (usernameError.value || newPasswordError.value) return
  await change(username.value, newPassword.value)
}

async function turnOff(): Promise<void> {
  clearErrors()
  await change('', '')
}

watch(
  () => settingsStore.open,
  (isOpen) => {
    if (isOpen) void read()
  },
  { immediate: true },
)
</script>

<style scoped>
.mesh-sending {
  display: grid;
  gap: 12px;
}

.mesh-sending-state,
.mesh-sending-error {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-body);
  color: var(--ink);
}

.mesh-sending-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
