<template>
  <LocalAuthGate :sign-in-here="signInHere">
    <form
      class="sdr-devices-accordion sdr-devices-accordion--flat"
      novalidate
      @submit.prevent="save"
    >
      <p class="console-password-note sdr-devices-note">
        <template v-if="auth.passwordSet">
          Last changed {{ lastChanged }}. Changing it signs out every other browser, including one
          you no longer have.
        </template>
        <template v-else>
          No password is set: anyone who can reach this machine can change its SDRs. Other Sentinels
          that manage this machine sign in with it too.
        </template>
      </p>
      <BaseTextField
        v-if="auth.passwordSet"
        ref="currentInput"
        v-model="currentPassword"
        label="CURRENT"
        :input-id="CURRENT_FIELD_ID"
        :error="errors.current ?? ''"
        density="settings"
        layout="inline"
        input-type="password"
        autocomplete="current-password"
      />
      <BaseTextField
        ref="newInput"
        v-model="newPassword"
        label="NEW PASSWORD"
        :input-id="NEW_PASSWORD_FIELD_ID"
        :hint="`At least ${auth.minimumPasswordLength} characters.`"
        :error="errors.new ?? ''"
        density="settings"
        layout="inline"
        input-type="password"
        autocomplete="new-password"
      />
      <BaseTextField
        ref="repeatInput"
        v-model="repeatPassword"
        label="REPEAT IT"
        :input-id="REPEAT_FIELD_ID"
        :error="errors.repeat ?? ''"
        density="settings"
        layout="inline"
        input-type="password"
        autocomplete="new-password"
      />
      <p v-if="auth.errorMessage" class="sdr-devices-form-error" role="alert">
        {{ auth.errorMessage }}
      </p>
      <div class="sdr-devices-form-actions">
        <BaseButton
          v-if="auth.passwordSet"
          type="button"
          variant="ghost"
          class="sdr-devices-btn"
          @click="auth.signOut()"
        >
          SIGN OUT
        </BaseButton>
        <BaseButton
          type="submit"
          variant="primary"
          class="sdr-devices-btn"
          :disabled="auth.submitting"
        >
          {{ auth.submitting ? 'SAVING…' : 'SAVE PASSWORD' }}
        </BaseButton>
      </div>
    </form>
  </LocalAuthGate>
</template>

<script setup lang="ts">
/**
 * `ConsolePasswordControl` — the SDR MANAGER PASSWORD card: set this
 * machine's SDR Manager password, or change it, and sign this browser in or
 * out. In the full app it is where App Settings signs in (`signInHere`).
 *
 * The password protects the SDR Manager API on both its addresses: this
 * Sentinel's own screens and other Sentinels managing this machine. The
 * fields are cleared the moment it is sent; nothing keeps it.
 */
import { computed, nextTick, reactive, ref } from 'vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import { useLocalAuthStore } from '../../stores/localAuthStore'
import { useLocalSdrStore } from '../../stores/localSdrStore'
import LocalAuthGate from './LocalAuthGate.vue'
import { NEW_PASSWORD_FIELD_ID } from './consolePasswordField'
import '@sentinel/shell-api/settings/styles/deviceList.css'

withDefaults(
  defineProps<{
    /** Show the sign-in form here while signed out (the page has no SDR list to hold it). */
    signInHere?: boolean
  }>(),
  { signInHere: false },
)

const CURRENT_FIELD_ID = 'sdr-manager-local-current-password'
const REPEAT_FIELD_ID = 'sdr-manager-local-repeat-password'

const auth = useLocalAuthStore()
const devices = useLocalSdrStore()
const currentPassword = ref('')
const newPassword = ref('')
const repeatPassword = ref('')
const errors = reactive<{ current: string | null; new: string | null; repeat: string | null }>({
  current: null,
  new: null,
  repeat: null,
})
const currentInput = ref<{ focus: () => void } | null>(null)
const newInput = ref<{ focus: () => void } | null>(null)
const repeatInput = ref<{ focus: () => void } | null>(null)

const lastChanged = computed(() => new Date(auth.updatedAt).toLocaleString())

function validate(): boolean {
  errors.current =
    auth.passwordSet && currentPassword.value === '' ? 'Enter the current password.' : null
  errors.new =
    newPassword.value.length < auth.minimumPasswordLength
      ? `Use at least ${auth.minimumPasswordLength} characters.`
      : null
  errors.repeat =
    errors.new === null && repeatPassword.value !== newPassword.value
      ? 'The two passwords don’t match.'
      : null
  return errors.current === null && errors.new === null && errors.repeat === null
}

async function focusFirstError(): Promise<void> {
  await nextTick()
  if (errors.current) currentInput.value?.focus()
  else if (errors.new) newInput.value?.focus()
  else if (errors.repeat) repeatInput.value?.focus()
  else (auth.passwordSet ? currentInput : newInput).value?.focus()
}

async function save(): Promise<void> {
  auth.clearError()
  if (!validate()) {
    await focusFirstError()
    return
  }
  const wasSet = auth.passwordSet
  const saved = await auth.setPassword(newPassword.value, wasSet ? currentPassword.value : null)
  currentPassword.value = ''
  newPassword.value = ''
  repeatPassword.value = ''
  if (saved) {
    devices.announce(
      wasSet ? 'Password changed. Every other browser has been signed out.' : 'Password set.',
    )
  } else {
    await focusFirstError()
  }
}
</script>
