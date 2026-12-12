import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import type { AccPass } from '../spacePassesUtils'

/** How long a satellite with no pass left waits before its passes are asked for again. */
export const EMPTY_PASSES_RETRY_MS = 15 * 60 * 1000

/** What {@link useOnMapPasses} gives the sky plot. */
export interface OnMapPasses {
  /** Each satellite's passes in the next 24 hours, soonest first (absent until fetched). */
  passesByNoradId: ShallowRef<ReadonlyMap<string, AccPass[]>>
  /** The current time (ms), ticked every second so arcs and live dots move on. */
  now: Ref<number>
  /** Whether the observer's location is known (no passes can be computed without it). */
  locationKnown: Ref<boolean>
}

/**
 * The passes for every satellite on the sky plot. Each satellite is fetched
 * once, then again only when its last pass has set (or, with none found,
 * after {@link EMPTY_PASSES_RETRY_MS}). A moved observer refetches them all.
 * A failed fetch leaves the satellite off the plot until the next try.
 *
 * @param noradIds the satellites to fetch for.
 * @param getUserLocation the observer's `[lon, lat]`, or null when unset (read reactively).
 */
export function useOnMapPasses(
  noradIds: Ref<readonly string[]>,
  getUserLocation: () => [number, number] | null,
): OnMapPasses {
  const passesByNoradId = shallowRef<ReadonlyMap<string, AccPass[]>>(new Map())
  const now = ref(Date.now())
  const location = computed(() => getUserLocation())
  const locationKnown = computed(() => location.value !== null)

  const fetchedAtMs = new Map<string, number>()
  const inFlight = new Map<string, AbortController>()

  function store(noradId: string, passes: AccPass[] | null): void {
    const next = new Map(passesByNoradId.value)
    if (passes) next.set(noradId, passes)
    else next.delete(noradId)
    passesByNoradId.value = next
  }

  async function fetchPasses(noradId: string, [lon, lat]: [number, number]): Promise<void> {
    const abort = new AbortController()
    inFlight.set(noradId, abort)
    fetchedAtMs.set(noradId, Date.now())
    try {
      const url = `/api/space/satellite/${encodeURIComponent(noradId)}/passes?lat=${lat}&lon=${lon}&hours=24&min_el=0`
      const response = await fetch(url, { signal: abort.signal })
      if (!response.ok) return
      const body = (await response.json()) as { passes?: AccPass[] }
      if (!abort.signal.aborted) store(noradId, body.passes ?? [])
    } catch {
      // Offline or aborted: tried again when this satellite next needs passes.
    } finally {
      if (inFlight.get(noradId) === abort) inFlight.delete(noradId)
    }
  }

  // A satellite needs (re)fetching when it has none yet, when its last pass
  // has set, or when it found none and the retry wait is over.
  function needsFetch(noradId: string): boolean {
    if (inFlight.has(noradId)) return false
    const fetchedAt = fetchedAtMs.get(noradId)
    if (fetchedAt === undefined) return true
    const passes = passesByNoradId.value.get(noradId)
    if (passes?.some((pass) => pass.los_unix_ms > now.value)) return false
    return now.value - fetchedAt >= (passes?.length ? 0 : EMPTY_PASSES_RETRY_MS)
  }

  function refresh(): void {
    const observer = location.value
    if (!observer) return
    for (const noradId of noradIds.value) {
      if (needsFetch(noradId)) void fetchPasses(noradId, observer)
    }
  }

  function forget(noradId: string): void {
    inFlight.get(noradId)?.abort()
    inFlight.delete(noradId)
    fetchedAtMs.delete(noradId)
    store(noradId, null)
  }

  watch(
    noradIds,
    (current) => {
      for (const noradId of [...passesByNoradId.value.keys(), ...inFlight.keys()]) {
        if (!current.includes(noradId)) forget(noradId)
      }
      refresh()
    },
    { immediate: true },
  )

  // A new observer location makes every pass wrong: start again.
  watch(location, (current, previous) => {
    if (current?.[0] === previous?.[0] && current?.[1] === previous?.[1]) return
    for (const noradId of [...fetchedAtMs.keys()]) forget(noradId)
    refresh()
  })

  const tick = setInterval(() => {
    now.value = Date.now()
    refresh()
  }, 1000)

  onBeforeUnmount(() => {
    clearInterval(tick)
    for (const abort of inFlight.values()) abort.abort()
    inFlight.clear()
  })

  return { passesByNoradId, now, locationKnown }
}
