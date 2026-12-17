import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import {
  LEGACY_GLOBE_SATELLITES_STORAGE_KEY,
  MAP_SATELLITES_STORAGE_KEY,
  migrateStorageKey,
  useSpaceStore,
} from './space'

describe('space store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('initialises overlay states to the defaults (all on)', () => {
    const store = useSpaceStore()
    expect(store.overlayStates).toEqual({
      iss: true,
      groundTrack: true,
      footprint: true,
      daynight: true,
    })
  })

  it('has the expected non-persisted initial state', () => {
    const store = useSpaceStore()
    expect(store.filterQuery).toBe('')
    expect(store.filterOpen).toBe(false)
    expect(store.mapCenter).toBeNull()
    expect(store.mapZoom).toBeNull()
  })

  it('has the expected persisted pane defaults', () => {
    const store = useSpaceStore()
    expect(store.searchQuery).toBe('')
    expect(store.searchExpandedNorad).toBe('')
    expect(store.spaceFilterCategory).toBe('')
    expect(store.passesMinEl).toBe(35)
    expect(store.passesHours).toBe(24)
    expect(store.passesFiltersOpen).toBe(false)
    expect(store.passesExpandedKey).toBe('')
    expect(store.passesActiveFilters).toBeInstanceOf(Set)
  })

  it('setOverlay toggles a single overlay and persists it', () => {
    const store = useSpaceStore()
    store.setOverlay('iss', false)
    expect(store.overlayStates.iss).toBe(false)
    expect(JSON.parse(localStorage.getItem('sentinel_space_overlayStates')!).iss).toBe(false)
  })

  it('setFilter updates the filter query', () => {
    const store = useSpaceStore()
    store.setFilter('ISS')
    expect(store.filterQuery).toBe('ISS')
  })

  it('toggleFilter flips the filter-open state', () => {
    const store = useSpaceStore()
    store.toggleFilter()
    expect(store.filterOpen).toBe(true)
    store.toggleFilter()
    expect(store.filterOpen).toBe(false)
  })

  it('saveMapState stores the centre and zoom', () => {
    const store = useSpaceStore()
    store.saveMapState([10, 20], 4)
    expect(store.mapCenter).toEqual([10, 20])
    expect(store.mapZoom).toBe(4)
  })

  it('setSpaceFilterCategory updates and persists the active category', () => {
    const store = useSpaceStore()
    expect(store.spaceFilterCategory).toBe('')
    store.setSpaceFilterCategory('weather')
    expect(store.spaceFilterCategory).toBe('weather')
    expect(localStorage.getItem('sentinel_space_filterCategory')).toBe('"weather"')
  })

  it('setSpaceAvailableCategories replaces the available-category list (not persisted)', () => {
    const store = useSpaceStore()
    expect(store.spaceAvailableCategories).toEqual([])
    store.setSpaceAvailableCategories(['weather', 'navigation'])
    expect(store.spaceAvailableCategories).toEqual(['weather', 'navigation'])
    // Derived from live data — never written to localStorage.
    expect(localStorage.getItem('sentinel_space_availableCategories')).toBeNull()
  })
})

describe('space store: 3D globe', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('starts on the flat map and remembers the view chosen', () => {
    const store = useSpaceStore()
    expect(store.viewMode).toBe('2d')
    store.setViewMode('3d')
    expect(store.viewMode).toBe('3d')
    expect(localStorage.getItem('sentinel_space_viewMode')).toBe('"3d"')
  })

  it('restores a saved view and ignores a malformed one', () => {
    localStorage.setItem('sentinel_space_viewMode', '"3d"')
    setActivePinia(createPinia())
    expect(useSpaceStore().viewMode).toBe('3d')
    localStorage.setItem('sentinel_space_viewMode', '"4d"')
    setActivePinia(createPinia())
    expect(useSpaceStore().viewMode).toBe('2d')
  })

  it('toggles auto-rotate, off by default, and remembers it', () => {
    const store = useSpaceStore()
    expect(store.globeAutoRotate).toBe(false)
    store.toggleGlobeAutoRotate()
    expect(store.globeAutoRotate).toBe(true)
    expect(localStorage.getItem('sentinel_space_globeAutoRotate')).toBe('true')
    store.toggleGlobeAutoRotate()
    expect(store.globeAutoRotate).toBe(false)
  })

  it('ignores a saved auto-rotate that is not true or false', () => {
    localStorage.setItem('sentinel_space_globeAutoRotate', '"yes"')
    setActivePinia(createPinia())
    expect(useSpaceStore().globeAutoRotate).toBe(false)
  })

  it('keeps the FILTER pane ON THE MAP section closed by default, and remembers it opened', () => {
    const store = useSpaceStore()
    expect(store.onMapSectionExpanded).toBe(false)
    store.onMapSectionExpanded = true
    expect(localStorage.getItem('sentinel_space_onMapSectionExpanded')).toBe('true')
    setActivePinia(createPinia())
    expect(useSpaceStore().onMapSectionExpanded).toBe(true)
  })

  it('ignores a saved ON THE MAP section state that is not true or false', () => {
    localStorage.setItem('sentinel_space_onMapSectionExpanded', '"open"')
    setActivePinia(createPinia())
    expect(useSpaceStore().onMapSectionExpanded).toBe(false)
  })

  it('adds a satellite to the map and takes it off again', () => {
    const store = useSpaceStore()
    expect(store.isOnMap('48274')).toBe(false)
    expect(store.toggleMapSatellite('48274', 'CSS')).toBe(true)
    expect(store.isOnMap('48274')).toBe(true)
    expect(store.mapSatellites).toEqual({ '48274': 'CSS' })
    expect(store.toggleMapSatellite('48274', 'CSS')).toBe(true)
    expect(store.mapSatellites).toEqual({})
  })

  it('refuses a thirteenth satellite but still lets one come off', () => {
    const store = useSpaceStore()
    for (let index = 0; index < 12; index++) store.toggleMapSatellite(String(index), `SAT ${index}`)
    expect(store.toggleMapSatellite('99', 'ONE TOO MANY')).toBe(false)
    expect(store.isOnMap('99')).toBe(false)
    expect(store.toggleMapSatellite('0', 'SAT 0')).toBe(true)
    expect(Object.keys(store.mapSatellites)).toHaveLength(11)
  })

  it('adds a satellite with addMapSatellite, and adding it again changes nothing', () => {
    const store = useSpaceStore()
    expect(store.addMapSatellite('25544', 'ISS (ZARYA)')).toBe(true)
    expect(store.mapSatellites).toEqual({ '25544': 'ISS (ZARYA)' })
    // A second add is not a toggle: it stays on, under its first name.
    expect(store.addMapSatellite('25544', 'RENAMED')).toBe(true)
    expect(store.mapSatellites).toEqual({ '25544': 'ISS (ZARYA)' })
  })

  it('refuses addMapSatellite once twelve are on the map, but accepts one already there', () => {
    const store = useSpaceStore()
    for (let index = 0; index < 12; index++) store.addMapSatellite(String(index), `SAT ${index}`)
    expect(store.addMapSatellite('99', 'ONE TOO MANY')).toBe(false)
    expect(store.isOnMap('99')).toBe(false)
    expect(store.addMapSatellite('0', 'SAT 0')).toBe(true)
    expect(store.mapSatelliteCount).toBe(12)
  })

  it('counts the added satellites', () => {
    const store = useSpaceStore()
    expect(store.mapSatelliteCount).toBe(0)
    store.toggleMapSatellite('48274', 'CSS')
    store.toggleMapSatellite('27607', 'SO-50')
    expect(store.mapSatelliteCount).toBe(2)
    store.toggleMapSatellite('48274', 'CSS')
    expect(store.mapSatelliteCount).toBe(1)
  })

  it('saves the added satellites under the map key', () => {
    useSpaceStore().toggleMapSatellite('48274', 'CSS')
    expect(JSON.parse(localStorage.getItem(MAP_SATELLITES_STORAGE_KEY)!)).toEqual({
      '48274': 'CSS',
    })
    expect(localStorage.getItem(LEGACY_GLOBE_SATELLITES_STORAGE_KEY)).toBeNull()
  })

  it('carries satellites saved under the old globe key over to the map list', () => {
    localStorage.setItem(LEGACY_GLOBE_SATELLITES_STORAGE_KEY, JSON.stringify({ '48274': 'CSS' }))
    setActivePinia(createPinia())
    const store = useSpaceStore()
    expect(store.mapSatellites).toEqual({ '48274': 'CSS' })
    expect(store.isOnMap('48274')).toBe(true)
    expect(localStorage.getItem(LEGACY_GLOBE_SATELLITES_STORAGE_KEY)).toBeNull()
  })

  it('removes one added satellite and leaves the others', () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('48274', 'CSS')
    store.toggleMapSatellite('27607', 'SO-50')
    store.removeMapSatellite('48274')
    expect(store.mapSatellites).toEqual({ '27607': 'SO-50' })
  })

  it('ignores removing a satellite that is not on the map', () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('27607', 'SO-50')
    store.setHoveredSatellite('99999')
    store.removeMapSatellite('99999')
    expect(store.mapSatellites).toEqual({ '27607': 'SO-50' })
    // Nothing was removed, so the hover is left alone.
    expect(store.hoveredNoradId).toBe('99999')
  })

  it('clears the hover when the hovered satellite is removed', () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('48274', 'CSS')
    store.setHoveredSatellite('48274')
    store.removeMapSatellite('48274')
    expect(store.hoveredNoradId).toBeNull()
  })

  it('keeps the hover when a different satellite is removed', () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('48274', 'CSS')
    store.toggleMapSatellite('27607', 'SO-50')
    store.setHoveredSatellite('27607')
    store.removeMapSatellite('48274')
    expect(store.hoveredNoradId).toBe('27607')
  })

  it('records the hovered satellite and forgets it, without saving it', () => {
    const store = useSpaceStore()
    expect(store.hoveredNoradId).toBeNull()
    store.setHoveredSatellite('48274')
    expect(store.hoveredNoradId).toBe('48274')
    store.setHoveredSatellite(null)
    expect(store.hoveredNoradId).toBeNull()
    store.setHoveredSatellite('48274')
    setActivePinia(createPinia())
    expect(useSpaceStore().hoveredNoradId).toBeNull()
  })
})

describe('migrateStorageKey', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('does nothing when there is no value under the old key', () => {
    migrateStorageKey('old', 'new')
    expect(localStorage.getItem('new')).toBeNull()
    expect(localStorage.getItem('old')).toBeNull()
  })

  it('moves the old value to the new key and removes the old key', () => {
    localStorage.setItem('old', '{"1":"A"}')
    migrateStorageKey('old', 'new')
    expect(localStorage.getItem('new')).toBe('{"1":"A"}')
    expect(localStorage.getItem('old')).toBeNull()
  })

  it('keeps a value already under the new key and still removes the old key', () => {
    localStorage.setItem('old', '{"1":"A"}')
    localStorage.setItem('new', '{"2":"B"}')
    migrateStorageKey('old', 'new')
    expect(localStorage.getItem('new')).toBe('{"2":"B"}')
    expect(localStorage.getItem('old')).toBeNull()
  })

  it('carries over an empty string rather than treating it as missing', () => {
    localStorage.setItem('old', '')
    migrateStorageKey('old', 'new')
    expect(localStorage.getItem('new')).toBe('')
    expect(localStorage.getItem('old')).toBeNull()
  })

  it('gives up quietly when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(() => migrateStorageKey('old', 'new')).not.toThrow()
  })
})

describe('space store — TLE data state', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Answer the TLE status request with this response. */
  function stubStatus(response: unknown): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn().mockResolvedValue(response)
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('is checking until the backend has answered', () => {
    expect(useSpaceStore().tleDataState).toBe('checking')
  })

  it('is empty when the database holds no satellites', async () => {
    const fetchMock = stubStatus({ ok: true, json: async () => ({ total: 0 }) })
    const store = useSpaceStore()
    expect(await store.refreshTleDataState()).toBe('empty')
    expect(store.tleDataState).toBe('empty')
    expect(fetchMock).toHaveBeenCalledWith('/api/space/tle/status')
  })

  it('is empty when the status carries no total', async () => {
    stubStatus({ ok: true, json: async () => ({}) })
    expect(await useSpaceStore().refreshTleDataState()).toBe('empty')
  })

  it('is present when the database holds satellites', async () => {
    stubStatus({ ok: true, json: async () => ({ total: 12 }) })
    expect(await useSpaceStore().refreshTleDataState()).toBe('present')
  })

  it('counts an error response as present, so a failed check never hides Space', async () => {
    stubStatus({ ok: false })
    expect(await useSpaceStore().refreshTleDataState()).toBe('present')
  })

  it('counts an unreachable backend as present', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await useSpaceStore().refreshTleDataState()).toBe('present')
  })

  it('shares one request between callers that ask at the same time', async () => {
    const fetchMock = stubStatus({ ok: true, json: async () => ({ total: 1 }) })
    const store = useSpaceStore()
    const answers = await Promise.all([store.refreshTleDataState(), store.whenTleDataKnown()])
    expect(answers).toEqual(['present', 'present'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('asks again on a later refresh, so an import or clear is picked up', async () => {
    const fetchMock = stubStatus({ ok: true, json: async () => ({ total: 0 }) })
    const store = useSpaceStore()
    await store.refreshTleDataState()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ total: 4 }) })
    expect(await store.refreshTleDataState()).toBe('present')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('answers from what it knows without asking again', async () => {
    const fetchMock = stubStatus({ ok: true, json: async () => ({ total: 0 }) })
    const store = useSpaceStore()
    await store.refreshTleDataState()
    expect(await store.whenTleDataKnown()).toBe('empty')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('asks first when it knows nothing yet', async () => {
    const fetchMock = stubStatus({ ok: true, json: async () => ({ total: 2 }) })
    expect(await useSpaceStore().whenTleDataKnown()).toBe('present')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
