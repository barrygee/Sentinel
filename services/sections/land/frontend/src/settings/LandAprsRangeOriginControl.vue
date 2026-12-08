<template>
  <div class="land-aprs-range-origin">
    <LocationChoiceGroup :choices="choices" group-label="Measure the range from" @select="pick" />
    <p class="sr-only" role="status">{{ announcement }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › LAND › Range Origin — what the online APRS range is measured
 * from: this machine's location (Settings › App Settings › NAME & LOCATION) or
 * Land's APRS receiver SDR, wherever that is (`useAprsRangeOriginChoices`).
 * Stored as `land.aprsRangeOrigin` and resolved by the backend's online feed.
 *
 * "This machine" uses the location saved in Settings rather than the browser's
 * own fix the map can fall back on, because the backend — which runs the feed
 * whether or not a browser is open — can only see the saved one. The pick
 * shows at once; the write is staged for APPLY CHANGES. The receiver is
 * re-read after APPLY, so choosing an Off Grid APRS SDR updates the list.
 */
import { computed, onMounted, ref } from 'vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { useRadio } from '@sentinel/shell-api/shell/useRadio'
import type { RadioSummary } from '@sentinel/shell-api/shell/radioCapability'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { isValidLatLon } from '@sentinel/map-kit/utils/locationUtils'
import type { LatLon, LocationChoice } from '@sentinel/map-kit/composables/useLocationChoices'
import LocationChoiceGroup from '@sentinel/map-kit/controls/location-choice/LocationChoiceGroup.vue'
import {
  useAprsRangeOriginChoices,
  type AprsRangeOriginSetting,
} from '../composables/useAprsRangeOriginChoices'

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()
const settingsStore = useSettingsStore()
const sdrManagerSitesStore = useSdrManagerSitesStore()
const { radio } = useRadio()

const setting = ref<AprsRangeOriginSetting>({ kind: 'user', sdrManagerHostId: null })
const receiver = ref<RadioSummary | null>(null)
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

const choices = useAprsRangeOriginChoices(setting, savedLocation, receiver)

/** A stored value as a setting; anything unusable reads as the default, this machine. */
function asSetting(value: unknown): AprsRangeOriginSetting {
  if (typeof value === 'object' && value !== null) {
    const { kind, sdrManagerHostId } = value as Record<string, unknown>
    if (kind === 'aprs-receiver') return { kind, sdrManagerHostId: null }
    if (kind === 'sdr-manager' && typeof sdrManagerHostId === 'number') {
      return { kind, sdrManagerHostId }
    }
  }
  return { kind: 'user', sdrManagerHostId: null }
}

function pick(picked: LocationChoice): void {
  const choice = choices.value.find((candidate) => candidate.key === picked.key)
  /* v8 ignore start -- the group only emits choices from this list */
  if (!choice) return
  /* v8 ignore stop */
  const next = choice.setting
  setting.value = next
  announcement.value = `Range measured from ${choice.name}.`
  emit('stage', () => settingsApi.put('land', 'aprsRangeOrigin', next))
}

/** Reads the stored centre and the designated receiver (with its position, from the radio list). */
async function loadFromBackend(): Promise<void> {
  const land = await settingsApi.getNamespace('land')
  setting.value = asSetting(land?.aprsRangeOrigin)
  const receiverId = land?.aprsSdrRadioId
  const radioCapability = radio.value
  if (typeof receiverId !== 'number' || !radioCapability) {
    receiver.value = null
    return
  }
  try {
    const radios = await radioCapability.listRadios()
    receiver.value = radios.find((item) => item.id === receiverId) ?? null
  } catch {
    // Radio list unreachable: keep what was shown rather than blanking the row.
  }
}

useDocumentEvent('sentinel:config-uploaded', () => void loadFromBackend())

onMounted(async () => {
  // Settings can open before any map has fetched the SDR host sites.
  void sdrManagerSitesStore.fetchSites()
  await loadFromBackend()
})
</script>

<style scoped>
.land-aprs-range-origin {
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
