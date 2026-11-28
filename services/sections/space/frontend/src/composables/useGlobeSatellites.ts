import { onBeforeUnmount, ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import type { SatelliteControl } from '../controls/satellite/SatelliteControl'
import {
  toGlobeSatellite,
  type GlobeSatellite,
  type SatelliteDocument,
} from '../globe/globeSatellite'
import { useSpaceStore } from '../stores/space'

/** How often the satellites added to the globe are fetched (the map's own poll interval). */
export const GLOBE_POLL_INTERVAL_MS = 5000

/** What {@link useGlobeSatellites} gives the globe. */
export interface GlobeSatellitesHandle {
  /** Every satellite to draw: the selected one first, then those added to the globe. */
  satellites: ShallowRef<GlobeSatellite[]>
  /** The satellite overlay's GROUND TRACK switch. */
  trackVisible: Ref<boolean>
  /** The satellite overlay's FOOTPRINT switch. */
  footprintVisible: Ref<boolean>
  /** The satellite the map is following (the globe follows it too), or null. */
  followedNoradId: Ref<string | null>
}

/** The Space API's document for a satellite (the ISS has its own route). */
function satelliteUrl(noradId: string): string {
  return noradId === '25544' ? '/api/space/iss' : `/api/space/satellite/${noradId}`
}

/**
 * The satellites the 3D globe draws, kept live while the globe is open.
 *
 * The selected satellite comes from the map's `SatelliteControl`, which
 * already polls it, so the globe never fetches it twice: it is re-read on each
 * `iss-position-update`. The satellites added to the globe (the store's
 * `globeSatellites`) are fetched here, every {@link GLOBE_POLL_INTERVAL_MS},
 * and only while `open` is true. A satellite whose fetch fails keeps its last
 * good position until the next one lands.
 *
 * @param satelliteControl the map's satellite control (null until the map is up).
 * @param open true while the 3D globe is showing.
 */
export function useGlobeSatellites(
  satelliteControl: Ref<SatelliteControl | null>,
  open: Ref<boolean>,
): GlobeSatellitesHandle {
  const spaceStore = useSpaceStore()
  const satellites = shallowRef<GlobeSatellite[]>([])
  const trackVisible = ref(true)
  const footprintVisible = ref(true)
  const followedNoradId = ref<string | null>(null)

  let selected: GlobeSatellite | null = null
  const added = new Map<string, GlobeSatellite>()
  let pollTimer: ReturnType<typeof setInterval> | null = null
  let inFlight: AbortController | null = null

  function publish(): void {
    const extras = [...added.values()].filter(
      (satellite) =>
        satellite.noradId !== selected?.noradId && spaceStore.isOnGlobe(satellite.noradId),
    )
    satellites.value = selected ? [selected, ...extras] : extras
  }

  /** Re-reads the selected satellite and the overlay switches from the map's control. */
  function readControl(): void {
    const control = satelliteControl.value
    if (!control) return
    trackVisible.value = control.trackVisible
    footprintVisible.value = control.footprintVisible
    followedNoradId.value = control.followedNoradId
    const current = control.currentSatellite
    selected = current
      ? toGlobeSatellite(
          current.noradId,
          current.name,
          current.document,
          true,
          current.receivedAtMs,
        )
      : null
    publish()
  }

  async function fetchAdded(): Promise<void> {
    inFlight?.abort()
    const abort = new AbortController()
    inFlight = abort
    const entries = Object.entries(spaceStore.globeSatellites)
    for (const noradId of [...added.keys()]) {
      if (!spaceStore.isOnGlobe(noradId)) added.delete(noradId)
    }
    await Promise.all(
      entries.map(async ([noradId, name]) => {
        // The selected satellite is the map's to fetch.
        if (noradId === selected?.noradId) return
        try {
          const response = await fetch(satelliteUrl(noradId), { signal: abort.signal })
          if (!response.ok) return
          const document = (await response.json()) as SatelliteDocument & { error?: string }
          if (document.error || abort.signal.aborted) return
          added.set(noradId, toGlobeSatellite(noradId, name, document, false, performance.now()))
        } catch {
          // Offline, aborted or a bad reply: keep the last good position.
        }
      }),
    )
    if (!abort.signal.aborted) publish()
  }

  // Only called when `open` turns true, and closing always stops the poll, so
  // there is never a second loop to guard against.
  function startPolling(): void {
    readControl()
    void fetchAdded()
    pollTimer = setInterval(() => void fetchAdded(), GLOBE_POLL_INTERVAL_MS)
  }

  function stopPolling(): void {
    if (pollTimer) clearInterval(pollTimer)
    pollTimer = null
    inFlight?.abort()
    inFlight = null
  }

  watch(
    open,
    (isOpen) => {
      if (isOpen) startPolling()
      else stopPolling()
    },
    { immediate: true },
  )
  watch(satelliteControl, () => readControl())
  // A satellite added or removed shows (or goes) at once, not on the next poll.
  watch(
    () => ({ ...spaceStore.globeSatellites }),
    () => {
      publish()
      if (open.value) void fetchAdded()
    },
  )

  const onControlChange = (): void => {
    if (open.value) readControl()
  }
  useDocumentEvent('iss-position-update', onControlChange)
  useDocumentEvent('satellite-selected', onControlChange)
  useDocumentEvent('satellite-follow-changed', onControlChange)
  useDocumentEvent('space-satellite-overlays-changed', onControlChange)

  onBeforeUnmount(stopPolling)

  return { satellites, trackVisible, footprintVisible, followedNoradId }
}
