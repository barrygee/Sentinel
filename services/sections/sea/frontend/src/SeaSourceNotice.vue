<template>
  <!-- A feed that cannot deliver anything (rejected token, no coverage area,
       an area over the tier's cap, domain off, no off-grid receiver) takes the section over with the same full-screen
       card the URL gate uses; a feed that is merely degraded keeps the map —
       its cached vessels are still useful — and says so in a banner. -->
  <NoDataOverlay
    v-if="blocking"
    domain="sea"
    :title="blocking.title"
    :message="blocking.message"
    @open-settings="settingsStore.openPanel('sea')"
  />
  <SettingsLinkedNoticeBanner
    v-else-if="degradedMessage"
    class="sea-source-notice"
    :message="degradedMessage"
  />
</template>

<script setup lang="ts">
/**
 * Says why the Sea map is empty, when it is empty for a reason the operator
 * can act on. What those reasons ARE depends on where the vessels come from,
 * so the messages are split by `feed.mode`: online it is the Open Waters token,
 * the coverage area, or the upstream connection; off grid there is no key and no upstream at all,
 * and the answer is a missing receiver, a stopped decoder container, or a
 * radio that has been tuned away from the AIS channels. Only rendered when
 * there is something to say; a live feed needs no announcement.
 *
 * The missing receiver gets the same full-screen card as a coverage area
 * Open Waters refuses, as AIR and LAND do for their missing SDR, so every section says "no
 * off-grid source set" the same way in both connectivity modes.
 */
import { computed } from 'vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import type { SeaFeedInfo } from './stores/sea'
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'
import SettingsLinkedNoticeBanner from '@sentinel/shell-api/overlays/SettingsLinkedNoticeBanner.vue'

/** The off-grid card for no AIS receiver, worded like AIR's and LAND's. */
const NO_RECEIVER_CARD = {
  title: 'No Off Grid SDR configured.',
  message:
    'Off Grid vessels come from an SDR Manager device tuned to AIS. Choose one under Settings › SEA › Off Grid AIS SDR to continue.',
}

const props = defineProps<{ feed: SeaFeedInfo }>()
const settingsStore = useSettingsStore()

/** True when the picture comes from the SDR decoder rather than Open Waters. */
const isOffgrid = computed(() => props.feed.mode === 'offgrid')

/** The full-screen card for states in which no vessel can ever arrive. */
const blocking = computed<{ title: string; message: string } | null>(() => {
  const { status, error } = props.feed
  // Off grid there is no token and no upstream to reconnect to, so the only
  // state that can block is a missing receiver.
  if (isOffgrid.value) return status === 'no-source' ? NO_RECEIVER_CARD : null
  switch (status) {
    case 'no-coverage-area':
      return {
        title: 'Set your location or a coverage area.',
        message:
          'Open Waters sends vessels for one area at a time, and by default that is a box round your location. Set a location under Settings › App Settings › Location, or a box under Settings › SEA › Coverage Area, to continue.',
      }
    case 'over-limit':
      return {
        title: 'Coverage area too large for your Open Waters tier.',
        // Open Waters' own wording ("bbox not allowed for this key") names a key
        // even when there is none, and the title already says what it means.
        message:
          'Choose a smaller box, or Around my location, under Settings › SEA › Coverage Area — or add an Open Waters token for a larger cap.',
      }
    case 'auth-failed':
      return {
        title: 'Open Waters rejected the token.',
        message: `${error ? `${error}. ` : ''}Check or forget the token under Settings › SEA › Open Waters Token — it is retried once an hour, or straight away once the token changes.`,
      }
    case 'disabled':
      return {
        title: 'Sea domain is switched off.',
        message: 'The Sea domain is disabled in settings. Enable it to receive live vessels.',
      }
    case 'no-source':
      return {
        title: 'No data source configured.',
        message:
          'Off Grid mode is active but no Off Grid Data Source has been set for SEA. Configure a source in settings or switch connectivity mode to continue.',
      }
    case 'unsupported-source':
      return {
        title: 'Unsupported data source.',
        message:
          error ??
          'The configured Sea data source is not a supported AIS feed. Use an Open Waters wss:// URL.',
      }
    default:
      return null
  }
})

/** The banner for a feed that is degraded but still has cached vessels. */
const degradedMessage = computed<string | null>(() => {
  const { status, error, reconnectAttempt } = props.feed
  if (isOffgrid.value) {
    switch (status) {
      case 'down':
        return `The AIS decoder is not running${error ? ` — ${error}` : ''}. Start it with \`sentinel decoders enable ais\`; vessels shown may be stale.`
      case 'stale':
        return `The AIS receiver has been tuned away from the AIS channels${error ? ` — ${error}` : ''}. It retunes itself within about 15 seconds; vessels shown may be stale.`
      case 'unreachable':
        return 'Cannot reach the Sentinel backend — vessels shown are the last received.'
      default:
        return null
    }
  }
  switch (status) {
    case 'down':
      return `The AIS feed is down${error ? ` — ${error}` : ''}. Retrying every 15 minutes; vessels shown may be stale.`
    case 'reconnecting':
      return `Reconnecting to the AIS feed (attempt ${reconnectAttempt})${error ? ` — ${error}` : ''}. Vessels shown may be stale.`
    case 'stale':
      return `No AIS traffic received recently${error ? ` — ${error}` : ''}. Vessels shown may be stale.`
    case 'unreachable':
      return 'Cannot reach the Sentinel backend — vessels shown are the last received.'
    default:
      return null
  }
})
</script>
