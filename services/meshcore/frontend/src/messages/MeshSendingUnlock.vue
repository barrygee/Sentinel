<template>
  <form class="mesh-sending-unlock" @submit.prevent="unlock">
    <p :id="noteId" class="mesh-sending-unlock-note">
      Enter the sending PIN to write from this browser. You’re asked only once.
    </p>
    <BaseTextField
      ref="pinField"
      v-model="pin"
      label="Sending PIN"
      input-type="password"
      inputmode="numeric"
      maxlength="12"
      autocomplete="off"
      :described-by="noteId"
      :error="pinError"
      error-alert
    />
    <MeshLogButton
      type="submit"
      class="mesh-sending-unlock-button"
      :disabled="pin === '' || isChecking"
    >
      {{ isChecking ? 'Checking…' : 'Continue' }}
    </MeshLogButton>
  </form>
</template>

<script setup lang="ts">
/** Asks for the sending PIN, which lets this browser send from then on. */
import { nextTick, ref, useId } from 'vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import { MeshApiError, type MeshApi } from '../api/meshApi'
import MeshLogButton from '../log/MeshLogButton.vue'

const props = defineProps<{ api: Pick<MeshApi, 'unlockSending'> }>()
const emit = defineEmits<{
  /** The PIN was right. */
  unlocked: []
}>()

const noteId = useId()
const pin = ref('')
const pinError = ref('')
const isChecking = ref(false)
const pinField = ref<{ focus: () => void } | null>(null)

async function unlock(): Promise<void> {
  isChecking.value = true
  pinError.value = ''
  try {
    await props.api.unlockSending(pin.value)
    emit('unlocked')
  } catch (error) {
    const reason = error instanceof MeshApiError ? error.reason : null
    pinError.value = reason ?? 'The PIN could not be checked.'
    pin.value = ''
    await nextTick()
    pinField.value?.focus()
  } finally {
    isChecking.value = false
  }
}
</script>

<style scoped>
.mesh-sending-unlock {
  display: grid;
  flex: none;
  gap: 10px;
  padding: 14px 24px 20px;
}

.mesh-sending-unlock-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-sending-unlock-button {
  justify-self: start;
}
</style>
