import { computed, ref, watch, type ComputedRef } from 'vue'
import { getCapability } from '@sentinel/shell-api/shell/capabilities'
import type { RadioSummary } from '@sentinel/shell-api/shell/radioCapability'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import type { RoutePoint } from '../utils/aprsRoutes'

/**
 * Where APRS is being received, or null when that isn't known.
 *
 * With an APRS SDR chosen, that is its SDR host's position (the radio may be
 * miles from this machine). A host that reports no position gives null rather than
 * this machine's, which would draw every route to the wrong place. A radio added
 * by address uses the position it was given. That radio without one, and a KISS
 * TNC, are taken to be with the operator.
 */
export function useAprsReceiverPosition(): ComputedRef<RoutePoint | null> {
  const settingsStore = useSettingsStore()
  const sitesStore = useSdrManagerSitesStore()
  const { location } = useUserLocation()

  const radioId = computed(() => {
    const stored = settingsStore.getSetting<unknown>('comms', 'aprsSdrRadioId', null)
    return typeof stored === 'number' ? stored : null
  })
  const receiverRadio = ref<RadioSummary | null>(null)

  // Read again with each poll of the sites, so a radio list that couldn't be read
  // at first, or a radio moved to another host, is picked up.
  watch(
    [radioId, () => sitesStore.sites],
    async ([wantedId]) => {
      if (receiverRadio.value?.id !== wantedId) receiverRadio.value = null
      if (wantedId === null) return
      try {
        const radios = (await getCapability('radio')?.listRadios()) ?? []
        if (radioId.value !== wantedId) return
        receiverRadio.value = radios.find((radio) => radio.id === wantedId) ?? null
      } catch {
        /* offline / transient: keep the radio already found */
      }
    },
    { immediate: true },
  )

  return computed(() => {
    const operator: RoutePoint | null = location.value
      ? [location.value.lon, location.value.lat]
      : null
    if (radioId.value === null) return operator
    const radio = receiverRadio.value
    if (!radio) return null
    if (radio.sdrManagerHostId != null) {
      const host = sitesStore.sites.find((site) => site.id === radio.sdrManagerHostId)
      return host ? [host.longitude, host.latitude] : null
    }
    return radio.latitude != null && radio.longitude != null
      ? [radio.longitude, radio.latitude]
      : operator
  })
}
