<template>
  <!-- With no APRS source set, the APRS layer gets the no-data card
       AIR and SEA use for the same state — but only while APRS is on show,
       and with the rails kept up: REPEATERS, the grid locator, range rings and
       location need no radio or internet, so the rest of LAND stays usable and
       the operator can switch to it. Anything else is a banner over APRS. -->
  <NoDataOverlay
    v-if="aprsShown && receiverMissing"
    domain="land"
    keep-map-chrome
    :title="NO_RECEIVER_TITLE"
    :message="NO_RECEIVER_MESSAGE"
    @open-settings="settingsStore.openPanel('land')"
  />
  <SettingsLinkedNoticeBanner
    v-else-if="aprsShown && message"
    class="land-source-notice"
    :message="message"
  />
</template>

<script setup lang="ts">
/**
 * Says why the Land map's APRS layer is empty or going stale, when the reason
 * is one the operator can act on. APRS comes from the designated SDR or a KISS
 * TNC; until one is chosen, choosing APRS shows the card AIR and SEA use for
 * the same state, with the rails left up. Nothing shows unless `aprsShown`, so
 * REPEATERS (which needs no radio or internet) is never covered; a live source
 * needs no announcement.
 */
import { computed } from 'vue'
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'
import SettingsLinkedNoticeBanner from '@sentinel/shell-api/overlays/SettingsLinkedNoticeBanner.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { hasAprsSource } from './composables/aprsSource'
import type { AprsKissInfo } from './stores/land'

const props = defineProps<{
  kiss?: AprsKissInfo | null
  /** Whether an APRS layer is on show; the notice is hidden otherwise. */
  aprsShown: boolean
}>()

const settingsStore = useSettingsStore()

/** The card's wording, matched by AIR's and SEA's missing-receiver cards. */
const NO_RECEIVER_TITLE = 'No Off Grid SDR configured.'
const NO_RECEIVER_MESSAGE =
  'Stations come from an SDR Manager device tuned to APRS, or a KISS TNC. Choose one under Settings › LAND › Off Grid APRS SDR to continue.'

/**
 * No SDR designated and no TNC set. Read from the settings so the card appears
 * (and clears) the moment a setting changes, not at the next stations poll.
 */
const receiverMissing = computed(() => !hasAprsSource())

/** What to say about the KISS TNC connection, or null when there is nothing to. */
const message = computed<string | null>(() => {
  const kiss = props.kiss
  if (kiss?.status === 'invalid-config') {
    return `The KISS TNC address can't be used${kiss.error ? ` — ${kiss.error}` : ''}. Check Settings › LAND › APRS.`
  }
  if (kiss?.status === 'reconnecting') {
    return `Can't reach the KISS TNC${kiss.server ? ` at ${kiss.server}` : ''}${kiss.error ? ` — ${kiss.error}` : ''}. Retrying.`
  }
  return null
})
</script>
