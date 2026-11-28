import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSpaceStore } from './space'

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

  it('adds a satellite to the globe and takes it off again', () => {
    const store = useSpaceStore()
    expect(store.isOnGlobe('48274')).toBe(false)
    expect(store.toggleGlobeSatellite('48274', 'CSS')).toBe(true)
    expect(store.isOnGlobe('48274')).toBe(true)
    expect(store.globeSatellites).toEqual({ '48274': 'CSS' })
    expect(store.toggleGlobeSatellite('48274', 'CSS')).toBe(true)
    expect(store.globeSatellites).toEqual({})
  })

  it('refuses a thirteenth satellite but still lets one come off', () => {
    const store = useSpaceStore()
    for (let index = 0; index < 12; index++)
      store.toggleGlobeSatellite(String(index), `SAT ${index}`)
    expect(store.toggleGlobeSatellite('99', 'ONE TOO MANY')).toBe(false)
    expect(store.isOnGlobe('99')).toBe(false)
    expect(store.toggleGlobeSatellite('0', 'SAT 0')).toBe(true)
    expect(Object.keys(store.globeSatellites)).toHaveLength(11)
  })
})
