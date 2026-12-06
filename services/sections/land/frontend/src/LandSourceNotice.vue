<template>
  <!-- A banner, never the full-screen card: the repeaters layer works whatever
       APRS is doing, so the map stays usable. With no off-grid SDR set the map
       is dimmed too, as AIR and SEA do. -->
  <MapDimOverlay v-if="offgridReceiverMissing" class="land-source-dim" />
  <SettingsLinkedNoticeBanner v-if="message" class="land-source-notice" :message="message" />
</template>

<script setup lang="ts">
/**
 * Says why the Land map's APRS layer is empty or going stale, when the reason
 * is one the operator can act on. Online the traffic comes from APRS-IS, which
 * needs a centre with a position (this machine or an SDR host) and usable
 * APRS-IS settings, and can drop and
 * reconnect; off grid the designated SDR is the source. Until one is chosen
 * the map is dimmed under AIR's wording for the same state. Rendered by
 * `LandView` only while an APRS layer is on show, so REPEATERS (which needs no
 * radio) is never dimmed; a live feed needs no announcement.
 */
import { computed } from 'vue'
import MapDimOverlay from '@sentinel/ui/overlays/MapDimOverlay.vue'
import SettingsLinkedNoticeBanner from '@sentinel/shell-api/overlays/SettingsLinkedNoticeBanner.vue'
import { readAprsSource } from './composables/aprsSource'
import type { AprsFeedInfo } from './stores/land'

const props = defineProps<{ feed: AprsFeedInfo | null }>()

/** Worded like AIR's `no_source` message, so the sections read alike. */
const NO_RECEIVER_MESSAGE =
  'No SDR Manager device is set as the Off Grid APRS source. Choose one in Settings → LAND.'

/**
 * Off grid with no APRS SDR designated. Read from the settings rather than the
 * feed's `no-receiver` status so the dim appears (and clears) the moment the
 * setting changes, not at the next stations poll.
 */
const offgridReceiverMissing = computed(() => {
  const source = readAprsSource()
  return source.isOffgrid && !source.hasSource
})

/** The banner text, or null when there is nothing to say. */
const message = computed<string | null>(() => {
  if (offgridReceiverMissing.value) return NO_RECEIVER_MESSAGE
  const feed = props.feed
  if (!feed || feed.mode !== 'online') return null
  switch (feed.status) {
    case 'no-location':
      // One message for either centre: the advice covers this machine and a host.
      return "Online APRS comes from APRS-IS around the APRS-IS Centre, which has no position yet. Set this machine's location under Settings › App Settings › NAME & LOCATION, or choose another centre under Settings › LAND › APRS-IS Centre."
    case 'invalid-config':
      return `An APRS-IS setting can't be used${feed.error ? ` — ${feed.error}` : ''}. Check Settings › LAND › DATA SOURCES.`
    case 'reconnecting':
      return `Reconnecting to APRS-IS (attempt ${feed.reconnectAttempt})${feed.error ? ` — ${feed.error}` : ''}. Stations shown may be stale.`
    default:
      return null
  }
})
</script>
