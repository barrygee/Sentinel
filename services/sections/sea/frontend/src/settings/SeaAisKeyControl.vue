<template>
  <div class="settings-location-wrap">
    <p class="settings-location-status sea-key-status" aria-live="polite">{{ statusText }}</p>

    <p v-if="errorText" class="settings-location-notice" role="alert">{{ errorText }}</p>

    <div class="settings-location-fields sea-key-fields">
      <BaseTextField
        v-model="keyDraft"
        density="settings"
        label="Token"
        input-type="password"
        :hint="TIER_HELP"
        :disabled="keyLocked"
        spellcheck="false"
        autocomplete="off"
        @input="onInput"
        @keydown.enter="emit('commit')"
      />
    </div>

    <!-- One action: GET a token while none is saved, FORGET it once one is. A
         token from the server .env is neither — nothing to get, nothing here
         to forget. -->
    <div class="settings-location-actions sea-key-actions">
      <BaseButton
        v-if="keyStatus.configured && keyStatus.source === 'settings'"
        variant="ghost"
        bordered
        @click="stageForget"
        >FORGET TOKEN</BaseButton
      >
      <BaseButton v-else-if="!keyStatus.configured" variant="ghost" bordered @click="openKeyPage"
        >GET A TOKEN</BaseButton
      >
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › SEA › Open Waters Token (optional).
 *
 * Open Waters works without a token (anonymous, the smallest area cap); a free
 * personal token raises the cap. The token is a secret, so — unlike every other Sea setting — it never passes
 * through the generic settings API or the exported config: the staged write
 * goes to the key's own endpoint. Like the other cards it is staged into
 * APPLY CHANGES rather than saved on its own button. The card only ever
 * reports that a key is configured and where it came from (this panel, or the
 * server's `.env`), plus a short fingerprint so one key can be told from
 * another.
 */
import { ref, computed, onMounted } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import * as seaApi from '../services/seaApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import '@sentinel/shell-api/settings/styles/locationFields.css'

const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

const keyDraft = ref('')
const errorText = ref<string | null>(null)
const keyStatus = ref<seaApi.AisKeyStatus>({ configured: false, source: null, fingerprint: null })
/** What a token buys, from Open Waters' published tiers (area caps per stream). */
const TIER_HELP =
  'Without a token: 10°×10° area. Free personal token: 20°×20°, non-commercial only.'

/** A terse status label: the token's fingerprint (and its origin only when it
 *  came from the server .env, which the panel cannot forget), or none. */
const statusText = computed(() => {
  if (!keyStatus.value.configured) return 'No token · anonymous access'
  const fingerprint = `Token ${keyStatus.value.fingerprint ?? ''}`.trim()
  return keyStatus.value.source === 'env' ? `${fingerprint} · from server .env` : fingerprint
})

/** The field is locked while a token saved here is in force: replace it by
 *  forgetting it first, so a key is never overwritten by accident. */
const keyLocked = computed(
  () => keyStatus.value.configured && keyStatus.value.source === 'settings',
)

/** Open Waters' self-service token page, in a new tab. Its API route needs
 *  Ed25519 signing, so Sentinel sends the operator to the page instead. */
const AIS_KEY_PAGE = 'https://openwaters.io/ais/token/'
function openKeyPage(): void {
  window.open(AIS_KEY_PAGE, '_blank', 'noopener,noreferrer')
}

async function refresh(): Promise<void> {
  keyStatus.value = await seaApi.getAisKeyStatus()
}

onMounted(refresh)
// APPLY CHANGES closes the panel; re-read so a reopened card shows the new token.
useDocumentEvent('settings-panel-closed', () => void refresh())

/** Stage the typed token for APPLY CHANGES; a cleared field stages nothing. */
function onInput(): void {
  errorText.value = null
  const key = keyDraft.value.trim()
  emit('stage', async () => {
    if (key.length < 8) return
    const result = await seaApi.putAisKey(key)
    if (!result.ok) {
      errorText.value = result.error
      return
    }
    keyDraft.value = ''
    await refresh()
  })
}

/** Stage forgetting the saved token; the `.env` token, if any, applies again. */
function stageForget(): void {
  errorText.value = null
  emit('stage', async () => {
    const result = await seaApi.deleteAisKey()
    if (!result.ok) {
      errorText.value = result.error
      return
    }
    await refresh()
  })
}
</script>

<style scoped>
/* Status as a small caps label, matching the field labels beneath it. */
.sea-key-status {
  font-size: var(--settings-text-caption);
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
/* Left-aligned under the field, unlike the shared right-aligned row. */
.sea-key-actions {
  justify-content: flex-start;
}
/* A single token, not a coordinate pair: one full-width field rather than the
   location card's two columns. */
.sea-key-fields {
  grid-template-columns: minmax(0, 1fr);
  /* The same measure as the data-source URL field above it. */
  max-width: var(--settings-control-measure);
  /* A token is ~80 characters, not a coordinate: the whole measure, not the
     location card's 220px rule. */
  --ba-text-field-max-width: 100%;
}
</style>
