import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  usePersistedObject,
  usePersistedRef,
  usePersistedStringSet,
} from '@sentinel/shell-api/stores/_persist'

const LS_OVERLAYS = 'sentinel_space_overlayStates'

/** Space-specific overlays. Base-map layers that every domain shares (place
 *  names, roads) live on the `basemap` store instead. */
export interface SpaceOverlayStates {
  iss: boolean
  groundTrack: boolean
  footprint: boolean
  daynight: boolean
}

/** How the section shows its satellites: the flat map, or the 3D globe over it. */
export type SpaceViewMode = '2d' | '3d'

/**
 * The most satellites added to the map and globe besides the selected one.
 * Each is polled every few seconds, so the cap keeps that traffic, and the
 * views, uncluttered.
 */
export const MAX_MAP_SATELLITES = 12

/** Where the added satellites are kept (NORAD id → display name). */
export const MAP_SATELLITES_STORAGE_KEY = 'sentinel_space_mapSatellites'

/** The key the list lived under while only the 3D globe showed it. */
export const LEGACY_GLOBE_SATELLITES_STORAGE_KEY = 'sentinel_space_globeSatellites'

/**
 * Moves a value saved under an old localStorage key to its new key, so a
 * rename keeps what the user had. A value already under the new key wins, and
 * the old key is removed either way.
 */
export function migrateStorageKey(oldKey: string, newKey: string): void {
  try {
    const legacy = localStorage.getItem(oldKey)
    if (legacy === null) return
    if (localStorage.getItem(newKey) === null) localStorage.setItem(newKey, legacy)
    localStorage.removeItem(oldKey)
  } catch {
    // Storage blocked (private window): nothing to carry over.
  }
}

/**
 * Whether the local TLE database holds any satellites: `checking` until the
 * first answer, then `empty` or `present`. Every satellite position and pass
 * is worked out from that data, so with none there is nothing to ask for.
 */
export type TleDataState = 'checking' | 'empty' | 'present'

/** Asks the backend how many satellites the TLE database holds. */
async function fetchTleDataState(): Promise<TleDataState> {
  try {
    const response = await fetch('/api/space/tle/status')
    // An unreadable status counts as data: a failed check must never hide
    // the section or stop pass alerts on its own.
    if (!response.ok) return 'present'
    const status = (await response.json()) as { total?: number }
    return (status.total ?? 0) > 0 ? 'present' : 'empty'
  } catch {
    return 'present'
  }
}

function isViewMode(value: unknown): value is SpaceViewMode {
  return value === '2d' || value === '3d'
}

const DEFAULTS: SpaceOverlayStates = {
  iss: true,
  groundTrack: true,
  footprint: true,
  daynight: true,
}

export const useSpaceStore = defineStore('space', () => {
  const overlayStates = usePersistedObject<SpaceOverlayStates>(LS_OVERLAYS, DEFAULTS)
  const filterQuery = ref('')
  const filterOpen = ref(false)
  const mapCenter = ref<[number, number] | null>(null)
  const mapZoom = ref<number | null>(null)

  // ── Per-section UI state, persisted so the Space section resumes exactly as
  // left after navigating away (and across a full refresh). These live on the
  // store — a singleton created once for the app's lifetime — rather than in the
  // teleported SpaceFilter/SpacePasses components, whose mount timing is fragile:
  // holding the state here makes restore independent of when those panes remount.

  // SEARCH pane (SpaceFilter)
  const searchQuery = usePersistedRef<string>('sentinel_space_filterQuery', '')
  const searchExpandedNorad = usePersistedRef<string>('sentinel_space_filterExpandedNorad', '')
  // The active FILTER category, driven by the rail sub-tabs. Single-select — the
  // panel shows only this category's satellites. Empty resolves to the first
  // available category (see SpaceFilter). Persisted so the choice survives navigation.
  const spaceFilterCategory = usePersistedRef<string>('sentinel_space_filterCategory', '')
  // The satellite categories that currently have data, in display order — published
  // by SpaceFilter from the loaded satellite set. Drives which rail sub-tabs render,
  // so it is derived (never persisted): the sub-tabs must reflect live data.
  const spaceAvailableCategories = ref<string[]>([])

  // PASSES pane (SpacePasses)
  const passesMinEl = usePersistedRef<number>('sentinel_space_passesMinEl', 35)
  const passesHours = usePersistedRef<number>('sentinel_space_passesHours', 24)
  const passesFiltersOpen = usePersistedRef<boolean>('sentinel_space_passesFiltersExpanded', false)
  const passesExpandedKey = usePersistedRef<string>('sentinel_space_passesExpandedKey', '')
  const passesActiveFilters = usePersistedStringSet('sentinel_space_passesActiveFilters')
  // The PASSES pane's search, kept like the FILTER pane's so it survives navigation.
  const passesSearchQuery = usePersistedRef<string>('sentinel_space_passesSearchQuery', '')

  // Which view is showing, and the satellites added to the map and globe
  // (NORAD id → display name) besides the selected one.
  const viewMode = usePersistedRef<SpaceViewMode>('sentinel_space_viewMode', '2d', isViewMode)
  migrateStorageKey(LEGACY_GLOBE_SATELLITES_STORAGE_KEY, MAP_SATELLITES_STORAGE_KEY)
  const mapSatellites = usePersistedObject<Record<string, string>>(MAP_SATELLITES_STORAGE_KEY, {})
  const mapSatelliteCount = computed(() => Object.keys(mapSatellites.value).length)

  // The satellite the pointer is over (a marker or an ON THE MAP row): its ground
  // track shows in place of the selected one's. Never persisted.
  const hoveredNoradId = ref<string | null>(null)

  /** Whether the 3D globe turns slowly on its own (the rail's AUTO-ROTATE switch). */
  const globeAutoRotate = usePersistedRef<boolean>(
    'sentinel_space_globeAutoRotate',
    false,
    (value): value is boolean => typeof value === 'boolean',
  )

  /** Whether the FILTER pane's ON THE MAP section is open (closed by default, like Comms's filters). */
  const onMapSectionExpanded = usePersistedRef<boolean>(
    'sentinel_space_onMapSectionExpanded',
    false,
    (value): value is boolean => typeof value === 'boolean',
  )

  function setViewMode(mode: SpaceViewMode) {
    viewMode.value = mode
  }

  function toggleGlobeAutoRotate() {
    globeAutoRotate.value = !globeAutoRotate.value
  }

  function isOnMap(noradId: string): boolean {
    return noradId in mapSatellites.value
  }

  /**
   * Adds a satellite to the map and globe, or takes it off if it is already there.
   *
   * @returns false when it couldn't be added because the list is full.
   */
  function toggleMapSatellite(noradId: string, name: string): boolean {
    if (isOnMap(noradId)) {
      removeMapSatellite(noradId)
      return true
    }
    return addMapSatellite(noradId, name)
  }

  /**
   * Adds a satellite to the map and globe (nothing changes if it is already there).
   *
   * @returns false when it couldn't be added because the list is full.
   */
  function addMapSatellite(noradId: string, name: string): boolean {
    if (isOnMap(noradId)) return true
    if (mapSatelliteCount.value >= MAX_MAP_SATELLITES) return false
    mapSatellites.value = { ...mapSatellites.value, [noradId]: name }
    return true
  }

  /** Takes one satellite off the map and globe (nothing happens if it isn't there). */
  function removeMapSatellite(noradId: string): void {
    if (!isOnMap(noradId)) return
    const { [noradId]: _removed, ...rest } = mapSatellites.value
    mapSatellites.value = rest
    if (hoveredNoradId.value === noradId) hoveredNoradId.value = null
  }

  /** Records which satellite the pointer is over, or null when it leaves. */
  function setHoveredSatellite(noradId: string | null): void {
    hoveredNoradId.value = noradId
  }

  function setOverlay(key: keyof SpaceOverlayStates, visible: boolean) {
    overlayStates.value[key] = visible
  }

  function setFilter(query: string) {
    filterQuery.value = query
  }

  function setSpaceFilterCategory(category: string) {
    spaceFilterCategory.value = category
  }

  function setSpaceAvailableCategories(categories: string[]) {
    spaceAvailableCategories.value = categories
  }

  function toggleFilter() {
    filterOpen.value = !filterOpen.value
  }

  function saveMapState(center: [number, number], zoom: number) {
    mapCenter.value = center
    mapZoom.value = zoom
  }

  const tleDataState = ref<TleDataState>('checking')
  // Callers that ask while a request is out share it rather than send another.
  let tleDataRequest: Promise<TleDataState> | null = null

  /** Asks the backend again (after an import, fetch or clear) and stores the answer. */
  function refreshTleDataState(): Promise<TleDataState> {
    tleDataRequest ??= fetchTleDataState()
      .then((state) => {
        tleDataState.value = state
        return state
      })
      .finally(() => {
        tleDataRequest = null
      })
    return tleDataRequest
  }

  /** The stored answer, asking the backend first only if there isn't one yet. */
  function whenTleDataKnown(): Promise<TleDataState> {
    return tleDataState.value === 'checking'
      ? refreshTleDataState()
      : Promise.resolve(tleDataState.value)
  }

  return {
    overlayStates,
    filterQuery,
    filterOpen,
    mapCenter,
    mapZoom,
    setOverlay,
    setFilter,
    setSpaceFilterCategory,
    setSpaceAvailableCategories,
    toggleFilter,
    saveMapState,
    searchQuery,
    searchExpandedNorad,
    spaceFilterCategory,
    spaceAvailableCategories,
    passesMinEl,
    passesHours,
    passesFiltersOpen,
    passesExpandedKey,
    passesActiveFilters,
    passesSearchQuery,
    viewMode,
    setViewMode,
    globeAutoRotate,
    toggleGlobeAutoRotate,
    mapSatellites,
    mapSatelliteCount,
    isOnMap,
    toggleMapSatellite,
    addMapSatellite,
    removeMapSatellite,
    hoveredNoradId,
    setHoveredSatellite,
    onMapSectionExpanded,
    tleDataState,
    refreshTleDataState,
    whenTleDataKnown,
  }
})
