import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useBasemapStore } from './basemap'

const LS_KEY = 'sentinel_basemapLayers'
const LEGACY_AIR_OVERLAYS_KEY = 'overlayStates'

/** Read back what the store persisted. */
function persisted(): Record<string, unknown> {
  return JSON.parse(localStorage.getItem(LS_KEY)!) as Record<string, unknown>
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('basemap store defaults', () => {
  it('starts with roads, names and borders on', () => {
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })

  it('restores previously persisted layers', () => {
    localStorage.setItem(LS_KEY, JSON.stringify({ roads: true, names: false, borders: false }))
    setActivePinia(createPinia())
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: false,
      borders: false,
    })
  })

  it('fills in borders as on for layers saved before it existed', () => {
    localStorage.setItem(LS_KEY, JSON.stringify({ roads: true, names: true }))
    setActivePinia(createPinia())
    expect(useBasemapStore().layers.borders).toBe(true)
  })

  it('fills in a missing key from the defaults', () => {
    localStorage.setItem(LS_KEY, JSON.stringify({ names: false }))
    setActivePinia(createPinia())
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: false,
      borders: true,
    })
  })
})

describe('basemap store setLayer', () => {
  it('turns a layer on and persists it', () => {
    const store = useBasemapStore()
    store.setLayer('roads', false)
    store.setLayer('roads', true)
    expect(store.layers.roads).toBe(true)
    expect(persisted().roads).toBe(true)
  })

  it('turns a layer off and persists it', () => {
    const store = useBasemapStore()
    store.setLayer('names', false)
    expect(store.layers.names).toBe(false)
    expect(persisted().names).toBe(false)
  })

  it('leaves the other layer untouched', () => {
    const store = useBasemapStore()
    store.setLayer('names', false)
    expect(store.layers.roads).toBe(true)
    expect(persisted()).toEqual({ roads: true, names: false, borders: true })
  })
})

// The shared flags used to live on the Air map's own overlay state. Seeding
// from that key keeps an existing user's choice when they upgrade.
describe('basemap store legacy Air-overlay seeding', () => {
  function seedLegacy(value: unknown): void {
    localStorage.setItem(LEGACY_AIR_OVERLAYS_KEY, JSON.stringify(value))
    setActivePinia(createPinia())
  }

  it('adopts both flags from the legacy Air overlay state', () => {
    seedLegacy({ adsb: true, roads: false, names: false })
    expect(useBasemapStore().layers).toEqual({
      roads: false,
      names: false,
      borders: true,
    })
  })

  it('lets an explicit new-key choice win over the legacy seed', () => {
    localStorage.setItem(LS_KEY, JSON.stringify({ roads: true, names: true, borders: true }))
    seedLegacy({ roads: false, names: false, borders: true })
    // The new key still wins — seeding only supplies the base the new key
    // merges over, so an explicit later choice is never clobbered.
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })

  it('adopts only the flags the legacy state actually carried', () => {
    seedLegacy({ names: false })
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: false,
      borders: true,
    })
  })

  it('ignores legacy values of the wrong type', () => {
    seedLegacy({ roads: 'yes', names: 1 })
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })

  it('ignores a legacy key holding an array', () => {
    seedLegacy(['roads'])
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })

  it('ignores a legacy key holding null', () => {
    seedLegacy(null)
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })

  it('ignores a legacy key holding a non-object', () => {
    seedLegacy(42)
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })

  it('ignores malformed legacy JSON', () => {
    localStorage.setItem(LEGACY_AIR_OVERLAYS_KEY, '{not json')
    setActivePinia(createPinia())
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })

  it('falls back to the defaults when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled')
    })
    setActivePinia(createPinia())
    expect(useBasemapStore().layers).toEqual({
      roads: true,
      names: true,
      borders: true,
    })
  })
})

describe('basemap store config mirroring', () => {
  let putSpy: ReturnType<typeof vi.spyOn>

  beforeEach(async () => {
    const settingsApi = await import('../services/settingsApi')
    putSpy = vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
  })

  it('writes app.mapLayers to the config database on every setLayer', () => {
    const store = useBasemapStore()
    store.setLayer('names', false)
    expect(putSpy).toHaveBeenCalledWith('app', 'mapLayers', {
      roads: true,
      names: false,
      borders: true,
    })
    store.setLayer('roads', false)
    expect(putSpy).toHaveBeenLastCalledWith('app', 'mapLayers', {
      roads: false,
      names: false,
      borders: true,
    })
  })

  it('persistLayers writes a detached copy, not the live reactive object', async () => {
    const store = useBasemapStore()
    await store.persistLayers()
    const written = putSpy.mock.calls[0]![2] as Record<string, boolean>
    expect(written).toEqual({ roads: true, names: true, borders: true })
    expect(written).not.toBe(store.layers)
  })

  it('never sends back a flag left in localStorage by a removed layer', async () => {
    // A browser that used the old terrain layer still holds its flag; it must
    // not reach app.mapLayers, which the server has migrated it out of.
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ roads: false, names: true, borders: true, terrain: true }),
    )
    setActivePinia(createPinia())
    await useBasemapStore().persistLayers()
    expect(putSpy).toHaveBeenCalledExactlyOnceWith('app', 'mapLayers', {
      roads: false,
      names: true,
      borders: true,
    })
  })

  describe('hydrateLayers', () => {
    it('adopts boolean values for known layers', () => {
      const store = useBasemapStore()
      store.hydrateLayers({ roads: false, names: false, borders: true })
      expect(store.layers).toEqual({ roads: false, names: false, borders: true })
      expect(persisted()).toEqual({ roads: false, names: false, borders: true })
    })

    it('ignores unknown keys and non-boolean values', () => {
      const store = useBasemapStore()
      store.hydrateLayers({ roads: 'no', names: 0, terrain: true })
      expect(store.layers).toEqual({ roads: true, names: true, borders: true })
    })

    it.each([null, undefined, 'names', 42, ['names']])(
      'ignores a non-object value: %s',
      (value) => {
        const store = useBasemapStore()
        store.setLayer('names', true)
        store.hydrateLayers(value)
        expect(store.layers.names).toBe(true)
      },
    )

    it('does not write back to the config database', () => {
      useBasemapStore().hydrateLayers({ names: true })
      expect(putSpy).not.toHaveBeenCalled()
    })

    it('adopts the borders flag like any other layer', () => {
      const store = useBasemapStore()
      store.hydrateLayers({ borders: false })
      expect(store.layers.borders).toBe(false)
    })
  })
})
