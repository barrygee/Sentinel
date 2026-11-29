<template>
  <BaseWarningNotice
    v-if="auth.isUnprotected"
    message="This machine’s SDR Manager has no password. Anyone who can reach it on the network can change its SDRs."
  >
    <template #action>
      <BaseButton type="button" variant="ghost" class="sdr-devices-btn" @click="focusPasswordField">
        SET A PASSWORD
      </BaseButton>
    </template>
  </BaseWarningNotice>
</template>

<script setup lang="ts">
/**
 * `UnprotectedConsoleNotice` — the standing warning while no console password
 * is set. It has no dismissal: an open console is a condition, not news. Its
 * action moves focus to the SDR MANAGER PASSWORD card's new-password field —
 * on this page in SDR Manager-only mode, on App Settings in the full app (the
 * notice then sits on Settings › SDR), so it goes there first.
 */
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseWarningNotice from '@sentinel/ui/base/BaseWarningNotice.vue'
import { nextTick } from 'vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useLocalAuthStore } from '../../stores/localAuthStore'
import { NEW_PASSWORD_FIELD_ID } from '../auth/consolePasswordField'

const auth = useLocalAuthStore()
const settingsStore = useSettingsStore()

/**
 * Opens the password card if it is folded, then brings the new-password field
 * into view and focuses it; false if the field isn't on the page.
 */
async function focusFieldIfShown(): Promise<boolean> {
  const field = document.getElementById(NEW_PASSWORD_FIELD_ID)
  // Another page's cards aren't rendered at all, so absent means elsewhere.
  if (!field) return false
  const cardToggle = field
    .closest('.settings-item')
    ?.querySelector<HTMLButtonElement>('.settings-item-toggle[aria-expanded="false"]')
  if (cardToggle) {
    cardToggle.click()
    // A folded card's body is display:none, and nothing in it takes focus.
    await nextTick()
  }
  field.scrollIntoView({ block: 'center' })
  field.focus()
  return true
}

async function focusPasswordField(): Promise<void> {
  if (await focusFieldIfShown()) return
  settingsStore.openPanel('app')
  // The panel switches section in a watcher, so the card renders a tick after
  // that: wait for the next frame, by which both have run.
  await nextTick()
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await focusFieldIfShown()
}
</script>
