<template>
  <!-- Off grid with no APRS source set, the APRS layer gets the no-data card
       AIR and SEA use for the same state — but only while APRS is on show,
       and with the rails kept up: REPEATERS, the grid locator, range rings and
       location need no radio or internet, so the rest of LAND stays usable and
       the operator can switch to it. Anything else is a banner over APRS. -->
  <NoDataOverlay
    v-if="aprsShown && offgridReceiverMissing"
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
 * is one the operator can act on. Online the traffic comes from APRS-IS, which
 * needs a centre with a position (this machine or the APRS receiver SDR) and usable
 * APRS-IS settings, and can drop and
 * reconnect; off grid the designated SDR or KISS TNC is the source. Until one
 * is chosen, choosing APRS shows the card AIR and SEA use for the same state,
 * with the rails left up. Nothing shows unless `aprsShown`, so REPEATERS
 * (which needs no radio or internet) is never covered; a live feed needs no
 * announcement.
 */
import { computed } from 'vue'
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'
import SettingsLinkedNoticeBanner from '@sentinel/shell-api/overlays/SettingsLinkedNoticeBanner.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { readAprsSource } from './composables/aprsSource'
import type { AprsFeedInfo, AprsKissInfo } from './stores/land'

const props = defineProps<{
  feed: AprsFeedInfo | null
  kiss?: AprsKissInfo | null
  /** Whether an APRS layer is on show; feed banners are hidden otherwise. */
  aprsShown: boolean
}>()

const settingsStore = useSettingsStore()

/** The card's wording, matched by AIR's and SEA's missing-receiver cards. */
const NO_RECEIVER_TITLE = 'No Off Grid SDR configured.'
const NO_RECEIVER_MESSAGE =
  'Off Grid stations come from an SDR Manager device tuned to APRS, or a KISS TNC. Choose one under Settings › LAND › Off Grid APRS SDR to continue.'

/**
 * Off grid with no APRS SDR designated. Read from the settings rather than the
 * feed's `no-receiver` status so the dim appears (and clears) the moment the
 * setting changes, not at the next stations poll.
 */
const offgridReceiverMissing = computed(() => {
  const source = readAprsSource()
  return source.isOffgrid && !source.hasSource
})

/** Off grid, what to say about the KISS TNC connection, if anything. */
function kissMessage(kiss: AprsKissInfo | null): string | null {
  if (kiss?.status === 'invalid-config') {
    return `The KISS TNC address can't be used${kiss.error ? ` — ${kiss.error}` : ''}. Check Settings › LAND › APRS.`
  }
  if (kiss?.status === 'reconnecting') {
    return `Can't reach the KISS TNC${kiss.server ? ` at ${kiss.server}` : ''}${kiss.error ? ` — ${kiss.error}` : ''}. Retrying.`
  }
  return null
}

/** The banner text, or null when there is nothing to say. */
const message = computed<string | null>(() => {
  const feed = props.feed
  if (feed?.mode === 'offgrid') return kissMessage(props.kiss ?? null)
  if (!feed || feed.mode !== 'online') return null
  switch (feed.status) {
    case 'no-location':
      // One message for every centre: the advice covers this machine and the receiver.
      return "The Range Origin has no position yet. Set this machine's location under Settings › App Settings › NAME & LOCATION, or choose another centre under Settings › LAND › Range Origin."
    case 'invalid-config':
      return `An APRS-IS setting can't be used${feed.error ? ` — ${feed.error}` : ''}. Check Settings › LAND › APRS.`
    case 'reconnecting':
      return `Reconnecting to APRS-IS (attempt ${feed.reconnectAttempt})${feed.error ? ` — ${feed.error}` : ''}. Stations shown may be stale.`
    default:
      return null
  }
})
</script>
