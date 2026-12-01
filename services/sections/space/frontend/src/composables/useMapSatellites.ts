import {
  computed,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type Ref,
  type ShallowRef,
} from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import type { SatelliteControl } from '../controls/satellite/SatelliteControl'
import {
  toGlobeSatellite,
  type GlobeSatellite,
  type SatelliteDocument,
} from '../globe/globeSatellite'
import { useSpaceStore } from '../stores/space'

/** How often the added satellites are fetched (the map's own poll interval). */
export const MAP_SATELLITES_POLL_INTERVAL_MS = 5000

/**
 * A satellite as both views draw it: what the globe needs, plus the flat
 * map's ground track (already split at the antimeridian by the backend) and
 * the heading its marker turns to.
 */
export interface MapSatellite extends GlobeSatellite {
  groundTrack: GeoJSON.FeatureCollection
  /** Degrees clockwise from north, or null when the reply has none. */
  trackDeg: number | null
  /** The flat map's footprint, or null when the reply has none. */
  footprint: GeoJSON.Polygon | GeoJSON.MultiPolygon | null
}

/** Builds a {@link MapSatellite} from the Space API's document for it. */
export function toMapSatellite(
  noradId: string,
  name: string,
  document: SatelliteDocument,
  active: boolean,
  receivedAtMs: number,
): MapSatellite {
  return {
    ...toGlobeSatellite(noradId, name, document, active, receivedAtMs),
    groundTrack: document.ground_track,
    trackDeg: document.position.track_deg ?? null,
    footprint: document.footprint ?? null,
  }
}

/** What {@link useMapSatellites} gives a view. */
export interface MapSatellitesHandle {
  /** Every satellite to draw: the selected one first, then the added ones. */
  satellites: ShallowRef<MapSatellite[]>
  /** The satellite overlay's GROUND TRACK switch. */
  trackVisible: Ref<boolean>
  /** The satellite overlay's FOOTPRINT switch. */
  footprintVisible: Ref<boolean>
  /** The satellite the map is following (the globe follows it too), or null. */
  followedNoradId: Ref<string | null>
  /**
   * The one satellite whose ground track shows: the one the pointer is over,
   * otherwise the selected one, or null when neither is drawn.
   */
  trackOwnerNoradId: ComputedRef<string | null>
}

/** The Space API's document for a satellite (the ISS has its own route). */
function satelliteUrl(noradId: string): string {
  return noradId === '25544' ? '/api/space/iss' : `/api/space/satellite/${noradId}`
}

/**
 * The satellites a Space view draws, kept live while that view is showing.
 *
 * The selected satellite comes from the map's `SatelliteControl`, which
 * already polls it, so it is never fetched twice: it is re-read on each
 * `iss-position-update`. The added satellites (the store's `mapSatellites`)
 * are fetched here, every {@link MAP_SATELLITES_POLL_INTERVAL_MS}, and only
 * while `active` is true. A satellite whose fetch fails keeps its last
 * good position until the next one lands.
 *
 * @param satelliteControl the map's satellite control (null until the map is up).
 * @param active true while the view using these satellites is showing.
 */
export function useMapSatellites(
  satelliteControl: Ref<SatelliteControl | null>,
  active: Ref<boolean>,
): MapSatellitesHandle {
  const spaceStore = useSpaceStore()
  const satellites = shallowRef<MapSatellite[]>([])
  const trackVisible = ref(true)
  const footprintVisible = ref(true)
  const followedNoradId = ref<string | null>(null)

  let selected: MapSatellite | null = null
  const added = new Map<string, MapSatellite>()
  let pollTimer: ReturnType<typeof setInterval> | null = null
  let inFlight: AbortController | null = null

  function publish(): void {
    const extras = [...added.values()].filter(
      (satellite) =>
        satellite.noradId !== selected?.noradId && spaceStore.isOnMap(satellite.noradId),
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
      ? toMapSatellite(current.noradId, current.name, current.document, true, current.receivedAtMs)
      : null
    publish()
  }

  async function fetchAdded(): Promise<void> {
    inFlight?.abort()
    const abort = new AbortController()
    inFlight = abort
    const entries = Object.entries(spaceStore.mapSatellites)
    for (const noradId of [...added.keys()]) {
      if (!spaceStore.isOnMap(noradId)) added.delete(noradId)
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
          added.set(noradId, toMapSatellite(noradId, name, document, false, performance.now()))
        } catch {
          // Offline, aborted or a bad reply: keep the last good position.
        }
      }),
    )
    if (!abort.signal.aborted) publish()
  }

  // Only called when `active` turns true, and closing always stops the poll, so
  // there is never a second loop to guard against.
  function startPolling(): void {
    readControl()
    void fetchAdded()
    pollTimer = setInterval(() => void fetchAdded(), MAP_SATELLITES_POLL_INTERVAL_MS)
  }

  function stopPolling(): void {
    if (pollTimer) clearInterval(pollTimer)
    pollTimer = null
    inFlight?.abort()
    inFlight = null
  }

  watch(
    active,
    (isActive) => {
      if (isActive) startPolling()
      else stopPolling()
    },
    { immediate: true },
  )
  watch(satelliteControl, () => readControl())
  // A satellite added or removed shows (or goes) at once, not on the next poll.
  watch(
    () => ({ ...spaceStore.mapSatellites }),
    () => {
      publish()
      if (active.value) void fetchAdded()
    },
  )

  const onControlChange = (): void => {
    if (active.value) readControl()
  }
  useDocumentEvent('iss-position-update', onControlChange)
  useDocumentEvent('satellite-selected', onControlChange)
  useDocumentEvent('satellite-follow-changed', onControlChange)
  useDocumentEvent('space-satellite-overlays-changed', onControlChange)

  onBeforeUnmount(stopPolling)

  // A hovered satellite only takes the track while it is actually drawn, so a
  // stale hover (its marker just removed) falls back to the selected one.
  const trackOwnerNoradId = computed<string | null>(() => {
    const drawn = satellites.value
    const hovered = spaceStore.hoveredNoradId
    if (hovered && drawn.some((satellite) => satellite.noradId === hovered)) return hovered
    return drawn.find((satellite) => satellite.active)?.noradId ?? null
  })

  return { satellites, trackVisible, footprintVisible, followedNoradId, trackOwnerNoradId }
}
