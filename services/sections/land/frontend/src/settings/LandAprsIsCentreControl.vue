<template>
  <div class="land-aprs-is-centre">
    <LocationChoiceGroup :choices="choices" group-label="Centre online APRS on" @select="pick" />
    <p class="sr-only" role="status">{{ announcement }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › LAND › APRS-IS Centre — what the online APRS range is measured
 * from: this machine's location (Settings › App Settings › NAME & LOCATION) or
 * one of the SDR host sites, pinned by id so the range follows the host if it
 * moves. The same list the range-ring origin offers (`useLocationChoices`,
 * `LocationChoiceGroup`), stored as `land.aprsIsCentre` and resolved by the
 * backend's APRS-IS feed.
 *
 * "This machine" uses the location saved in Settings rather than the browser's
 * own fix the map can fall back on, because the backend — which runs the feed
 * whether or not a browser is open — can only see the saved one. The pick
 * shows at once; the write is staged for APPLY CHANGES.
 */
import { computed, onMounted, ref } from 'vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { isValidLatLon } from '@sentinel/map-kit/utils/locationUtils'
import {
  useLocationChoices,
  type LatLon,
  type LocationChoice,
  type LocationChoiceSetting,
} from '@sentinel/map-kit/composables/useLocationChoices'
import LocationChoiceGroup from '@sentinel/map-kit/controls/location-choice/LocationChoiceGroup.vue'

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()
const settingsStore = useSettingsStore()
const sdrManagerSitesStore = useSdrManagerSitesStore()

const setting = ref<LocationChoiceSetting>({ kind: 'user', sdrManagerHostId: null })
const announcement = ref('')

/** This machine's saved location, or null when none is saved. */
const savedLocation = computed<LatLon | null>(() => {
  const stored = settingsStore.getSetting<unknown>('app', 'location', null)
  if (typeof stored !== 'object' || stored === null) return null
  const { latitude, longitude } = stored as { latitude?: unknown; longitude?: unknown }
  if (latitude === '' || longitude === '') return null
  const lat = Number(latitude)
  const lon = Number(longitude)
  return isValidLatLon(lat, lon) ? { lat, lon } : null
})

const choices = useLocationChoices(setting, savedLocation, 'Set this machine’s location first')

/** A stored value as a choice; anything unusable reads as the default, this machine. */
function asSetting(value: unknown): LocationChoiceSetting {
  if (typeof value === 'object' && value !== null) {
    const { kind, sdrManagerHostId } = value as Record<string, unknown>
    if (kind === 'sdr-manager' && typeof sdrManagerHostId === 'number') {
      return { kind, sdrManagerHostId }
    }
  }
  return { kind: 'user', sdrManagerHostId: null }
}

function pick(choice: LocationChoice): void {
  const next: LocationChoiceSetting =
    choice.sdrManagerHostId === null
      ? { kind: 'user', sdrManagerHostId: null }
      : { kind: 'sdr-manager', sdrManagerHostId: choice.sdrManagerHostId }
  setting.value = next
  announcement.value = `Online APRS centred on ${choice.name}.`
  emit('stage', () => settingsApi.put('land', 'aprsIsCentre', next))
}

onMounted(async () => {
  // Settings can open before any map has fetched the SDR host sites.
  void sdrManagerSitesStore.fetchSites()
  const land = await settingsApi.getNamespace('land')
  setting.value = asSetting(land?.aprsIsCentre)
})
</script>

<style scoped>
.land-aprs-is-centre {
  display: flex;
  flex-direction: column;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
