<template>
  <!-- A feed that cannot deliver anything (no key, rejected key, domain off)
       takes the section over with the same full-screen card the URL gate uses;
       a feed that is merely degraded keeps the map — its cached vessels are
       still useful — and says so in a banner. A missing off-grid receiver is a
       banner over a dimmed map, the way AIR and LAND show it. -->
  <NoDataOverlay
    v-if="blocking"
    domain="sea"
    :title="blocking.title"
    :message="blocking.message"
    @open-settings="settingsStore.openPanel('sea')"
  />
  <template v-else-if="offgridReceiverMissing">
    <MapDimOverlay class="sea-source-dim" />
    <SettingsLinkedNoticeBanner class="sea-source-notice" :message="NO_RECEIVER_MESSAGE" />
  </template>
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
 * so the messages are split by `feed.mode`: online it is the AISStream key or
 * the upstream connection; off grid there is no key and no upstream at all,
 * and the answer is a missing receiver, a stopped decoder container, or a
 * radio that has been tuned away from the AIS channels. Only rendered when
 * there is something to say; a live feed needs no announcement.
 *
 * The missing receiver matches AIR's missing ADS-B source: a banner with the
 * same wording over a dimmed map, not the full-screen card, so every section
 * says "no off-grid SDR set" the same way.
 */
import { computed } from 'vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import type { SeaFeedInfo } from './stores/sea'
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'
import MapDimOverlay from '@sentinel/ui/overlays/MapDimOverlay.vue'
import SettingsLinkedNoticeBanner from '@sentinel/shell-api/overlays/SettingsLinkedNoticeBanner.vue'

/** Worded like AIR's `no_source` message, so the sections read alike. */
const NO_RECEIVER_MESSAGE =
  'No SDR Manager device is set as the Off Grid AIS source. Choose one in Settings → SEA.'

const props = defineProps<{ feed: SeaFeedInfo }>()
const settingsStore = useSettingsStore()

/** True when the picture comes from the SDR decoder rather than AISStream. */
const isOffgrid = computed(() => props.feed.mode === 'offgrid')

/** Off grid with no radio designated as the AIS receiver. */
const offgridReceiverMissing = computed(() => isOffgrid.value && props.feed.status === 'no-source')

/** The full-screen card for states in which no vessel can ever arrive. */
const blocking = computed<{ title: string; message: string } | null>(() => {
  const { status, error } = props.feed
  // Off grid there is no API key and no upstream to reconnect to, so none of
  // these states can occur; a missing receiver is the dimmed banner instead.
  if (isOffgrid.value) return null
  switch (status) {
    case 'missing-key':
      return {
        title: 'No AISStream API key configured.',
        message:
          'Live vessels come from AISStream.io, which needs a free API key. Add yours under Settings › SEA › AIS Data API Key to continue.',
      }
    case 'auth-failed':
      return {
        title: 'AISStream rejected the API key.',
        message: `${error ? `${error}. ` : ''}Check the key under Settings › SEA › AIS Data API Key — it is retried once an hour, or straight away once the key changes.`,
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
          'The configured Sea data source is not a supported AIS feed. Use an AISStream wss:// URL.',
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
        return `The AIS decoder is not running${error ? ` — ${error}` : ''}. Start it with \`sentinel decoders enable ais\` (or \`docker compose --profile ais up -d\` if Sentinel runs in Docker); vessels shown may be stale.`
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
