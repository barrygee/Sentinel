import { computed, ref } from 'vue'
import { getCapability } from '@sentinel/shell-api/shell/capabilities'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import type { SdrManagerHost } from '@sentinel/shell-api/types/sdrManager'
import { sdrHostLabel } from '@sentinel/shell-api/utils/sdrHostLabel'

/**
 * The name of the Sentinel each SDR is on, for the pickers that list radios:
 * two Sentinels can each have a dongle called "ADSB", so the SDR's name alone
 * doesn't say which one is being chosen.
 */
export function useSdrHostLabels() {
  const appStore = useAppStore()
  /** The SDR hosts as last read. */
  const hosts = ref<SdrManagerHost[]>([])
  // Computed, so this machine's label follows its name as it is applied.
  const labelsByHostId = computed(
    () =>
      new Map(hosts.value.map((host) => [host.id, sdrHostLabel(host, appStore.thisMachineLabel)])),
  )

  /** Re-read the hosts. Best effort: on a failure the last known labels stand. */
  async function loadHostLabels(): Promise<void> {
    try {
      hosts.value = (await getCapability('radioSites')?.listHosts()) ?? []
    } catch {
      /* The next read tries again. */
    }
  }

  /** The label of a host, or undefined for a radio with no host, or one not known (yet). */
  function hostLabel(hostId: number | null | undefined): string | undefined {
    return hostId == null ? undefined : labelsByHostId.value.get(hostId)
  }

  /** An SDR's name after its Sentinel's ("Scout — ADSB"), or alone when that isn't known. */
  function withHostLabel(sdrName: string, hostId: number | null | undefined): string {
    const label = hostLabel(hostId)
    return label ? `${label} — ${sdrName}` : sdrName
  }

  return { loadHostLabels, hostLabel, withHostLabel }
}
