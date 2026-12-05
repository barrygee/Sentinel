<template>
  <!-- A banner, never the full-screen card: the repeaters layer works whatever
       APRS is doing, so the map stays usable. -->
  <MapNoticeBanner v-if="message" class="land-source-notice" :message="message" />
</template>

<script setup lang="ts">
/**
 * Says why the Land map's APRS layer is empty or going stale, when the reason
 * is one the operator can act on. Online the traffic comes from APRS-IS, which
 * needs a centre with a position (this machine or an SDR host) and usable
 * APRS-IS settings, and can drop and
 * reconnect; off grid the designated SDR is the source, and the sidebar
 * already disables the APRS tab until one is chosen. Rendered by `LandView`
 * only while APRS is the layer on show; a live feed needs no announcement.
 */
import { computed } from 'vue'
import MapNoticeBanner from '@sentinel/ui/overlays/MapNoticeBanner.vue'
import type { AprsFeedInfo } from './stores/land'

const props = defineProps<{ feed: AprsFeedInfo | null }>()

/** The banner text, or null when there is nothing to say. */
const message = computed<string | null>(() => {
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
