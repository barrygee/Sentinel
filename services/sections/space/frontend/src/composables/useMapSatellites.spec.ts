import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, shallowRef, type Ref, type ShallowRef } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { SatelliteControl } from '../controls/satellite/SatelliteControl'
import type { SatelliteDocument } from '../globe/globeSatellite'
import { useSpaceStore } from '../stores/space'
import {
  MAP_SATELLITES_POLL_INTERVAL_MS,
  toMapSatellite,
  useMapSatellites,
} from './useMapSatellites'

function documentAt(lat: number): SatelliteDocument {
  return {
    position: { lat, lon: 1, alt_km: 400, velocity_kms: 7.6 },
    ground_track: { type: 'FeatureCollection', features: [] },
  }
}

/** The slice of SatelliteControl the globe reads. */
function fakeControl(overrides: Record<string, unknown> = {}) {
  return {
    trackVisible: true,
    footprintVisible: false,
    followedNoradId: null as string | null,
    currentSatellite: {
      noradId: '25544',
      name: 'ISS',
      document: documentAt(10),
      receivedAtMs: 0,
    } as unknown,
    ...overrides,
  }
}

let wrapper: VueWrapper | null = null

function host(control: ShallowRef<SatelliteControl | null>, open: Ref<boolean> = ref(true)) {
  let handle!: ReturnType<typeof useMapSatellites>
  wrapper = mount(
    defineComponent({
      setup() {
        handle = useMapSatellites(control, open)
        return () => h('div')
      },
    }),
  )
  return handle
}

const asControl = (fake: ReturnType<typeof fakeControl>): ShallowRef<SatelliteControl | null> =>
  shallowRef(fake as unknown as SatelliteControl)

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
  fetchMock = vi.fn(async (url: string) => ({
    ok: true,
    json: async () => documentAt(url.includes('48274') ? 20 : 30),
  }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useMapSatellites', () => {
  it('reads the selected satellite and the overlay switches from the map', () => {
    const handle = host(asControl(fakeControl({ followedNoradId: '25544' })))
    expect(handle.satellites.value).toHaveLength(1)
    expect(handle.satellites.value[0]).toMatchObject({ noradId: '25544', lat: 10, active: true })
    expect(handle.trackVisible.value).toBe(true)
    expect(handle.footprintVisible.value).toBe(false)
    expect(handle.followedNoradId.value).toBe('25544')
  })

  it('draws nothing selected while the satellite overlay is off', () => {
    const handle = host(asControl(fakeControl({ currentSatellite: null })))
    expect(handle.satellites.value).toEqual([])
  })

  it('waits for the map’s control, then reads it', async () => {
    const control = shallowRef<SatelliteControl | null>(null)
    const handle = host(control)
    expect(handle.satellites.value).toEqual([])
    control.value = fakeControl() as unknown as SatelliteControl
    await nextTick()
    expect(handle.satellites.value).toHaveLength(1)
  })

  it.each([
    'iss-position-update',
    'satellite-selected',
    'satellite-follow-changed',
    'space-satellite-overlays-changed',
  ])('re-reads the map on %s', (eventName) => {
    const fake = fakeControl()
    const handle = host(asControl(fake))
    fake.currentSatellite = {
      noradId: '25544',
      name: 'ISS',
      document: documentAt(11),
      receivedAtMs: 5,
    }
    fake.trackVisible = false
    document.dispatchEvent(new CustomEvent(eventName))
    expect(handle.satellites.value[0]!.lat).toBe(11)
    expect(handle.trackVisible.value).toBe(false)
  })

  it('ignores map events while the globe is closed', () => {
    const fake = fakeControl()
    const handle = host(asControl(fake), ref(false))
    fake.currentSatellite = null
    document.dispatchEvent(new CustomEvent('iss-position-update'))
    expect(handle.satellites.value).toEqual([])
    // Nothing is polled either.
    vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS * 2)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fetches the added satellites, every poll interval', async () => {
    useSpaceStore().toggleMapSatellite('48274', 'CSS')
    const handle = host(asControl(fakeControl()))
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledWith('/api/space/satellite/48274', expect.anything())
    expect(handle.satellites.value.map((each) => each.noradId)).toEqual(['25544', '48274'])
    expect(handle.satellites.value[1]).toMatchObject({ lat: 20, active: false, name: 'CSS' })
    vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('uses the ISS’s own route for the ISS', async () => {
    useSpaceStore().toggleMapSatellite('25544', 'ISS')
    host(asControl(fakeControl({ currentSatellite: null })))
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledWith('/api/space/iss', expect.anything())
  })

  it('leaves the selected satellite to the map and never draws it twice', async () => {
    useSpaceStore().toggleMapSatellite('25544', 'ISS')
    const handle = host(asControl(fakeControl()))
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(handle.satellites.value).toHaveLength(1)
  })

  it('draws an added satellite once when it then becomes the selected one', async () => {
    useSpaceStore().toggleMapSatellite('48274', 'CSS')
    const fake = fakeControl()
    const handle = host(asControl(fake))
    await flushPromises()
    expect(handle.satellites.value).toHaveLength(2)
    fake.currentSatellite = {
      noradId: '48274',
      name: 'CSS',
      document: documentAt(21),
      receivedAtMs: 0,
    }
    document.dispatchEvent(new CustomEvent('satellite-selected'))
    expect(handle.satellites.value.map((each) => [each.noradId, each.active])).toEqual([
      ['48274', true],
    ])
  })

  it('keeps the last good position when a fetch fails, errors or is refused', async () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('48274', 'CSS')
    const handle = host(asControl(fakeControl()))
    await flushPromises()
    for (const failure of [
      () => Promise.reject(new Error('offline')),
      async () => ({ ok: false, json: async () => ({}) }),
      async () => ({ ok: true, json: async () => ({ ...documentAt(99), error: 'no TLE' }) }),
    ]) {
      fetchMock.mockImplementationOnce(failure)
      vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS)
      await flushPromises()
      expect(handle.satellites.value[1]).toMatchObject({ lat: 20 })
    }
  })

  it('shows an added satellite at once, and drops a removed one at once', async () => {
    const store = useSpaceStore()
    const handle = host(asControl(fakeControl()))
    await flushPromises()
    store.toggleMapSatellite('48274', 'CSS')
    await flushPromises()
    expect(handle.satellites.value).toHaveLength(2)
    store.toggleMapSatellite('48274', 'CSS')
    await flushPromises()
    expect(handle.satellites.value).toHaveLength(1)
  })

  it('drops a satellite taken off the map from the next poll', async () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('48274', 'CSS')
    store.toggleMapSatellite('27607', 'SAUDISAT')
    const handle = host(asControl(fakeControl()))
    await flushPromises()
    store.toggleMapSatellite('48274', 'CSS')
    await flushPromises()
    vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS)
    await flushPromises()
    expect(handle.satellites.value.map((each) => each.noradId)).toEqual(['25544', '27607'])
  })

  it('abandons a slow poll when the next one starts', async () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('48274', 'CSS')
    let release!: (value: unknown) => void
    fetchMock.mockImplementationOnce(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((resolve, reject) => {
          release = resolve
          init.signal.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )
    const handle = host(asControl(fakeControl()))
    vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS)
    await flushPromises()
    release({ ok: true, json: async () => documentAt(77) })
    await flushPromises()
    expect(handle.satellites.value[1]).toMatchObject({ lat: 20 })
  })

  it('drops a reply that lands after its poll was abandoned', async () => {
    const store = useSpaceStore()
    store.toggleMapSatellite('48274', 'CSS')
    let finishReading!: () => void
    fetchMock.mockImplementationOnce(async () => ({
      ok: true,
      json: () =>
        new Promise((resolve) => {
          finishReading = () => resolve(documentAt(55))
        }),
    }))
    const open = ref(true)
    const handle = host(asControl(fakeControl()), open)
    await flushPromises()
    open.value = false
    await nextTick()
    finishReading()
    await flushPromises()
    expect(handle.satellites.value.map((each) => each.noradId)).toEqual(['25544'])
  })

  it('starts polling when the globe opens and stops when it closes', async () => {
    useSpaceStore().toggleMapSatellite('48274', 'CSS')
    const open = ref(false)
    host(asControl(fakeControl()), open)
    open.value = true
    await nextTick()
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    open.value = false
    await nextTick()
    vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS * 3)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    // Opening twice in a row doesn't start a second poll loop.
    open.value = true
    await nextTick()
    await flushPromises()
    vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('does not fetch when the added list changes while closed', async () => {
    const store = useSpaceStore()
    host(asControl(fakeControl()), ref(false))
    store.toggleMapSatellite('48274', 'CSS')
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stops polling on unmount', async () => {
    useSpaceStore().toggleMapSatellite('48274', 'CSS')
    host(asControl(fakeControl()))
    await flushPromises()
    wrapper!.unmount()
    wrapper = null
    vi.advanceTimersByTime(MAP_SATELLITES_POLL_INTERVAL_MS * 3)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  describe('trackOwnerNoradId', () => {
    it('is the selected satellite when nothing is hovered', () => {
      const handle = host(asControl(fakeControl()))
      expect(handle.trackOwnerNoradId.value).toBe('25544')
    })

    it('is null when nothing is selected or hovered', () => {
      const handle = host(asControl(fakeControl({ currentSatellite: null })))
      expect(handle.trackOwnerNoradId.value).toBeNull()
    })

    it('is a hovered added satellite once it is drawn, and the selected one again after', async () => {
      const store = useSpaceStore()
      store.toggleMapSatellite('48274', 'CSS')
      const handle = host(asControl(fakeControl()))
      await flushPromises()
      store.setHoveredSatellite('48274')
      expect(handle.trackOwnerNoradId.value).toBe('48274')
      store.setHoveredSatellite(null)
      expect(handle.trackOwnerNoradId.value).toBe('25544')
    })

    it('is the selected satellite when the selected one itself is hovered', () => {
      const handle = host(asControl(fakeControl()))
      useSpaceStore().setHoveredSatellite('25544')
      expect(handle.trackOwnerNoradId.value).toBe('25544')
    })

    it('ignores a hovered satellite that is not drawn', () => {
      const handle = host(asControl(fakeControl()))
      useSpaceStore().setHoveredSatellite('99999')
      expect(handle.trackOwnerNoradId.value).toBe('25544')
    })

    it('ignores a hovered added satellite whose first position has not arrived', () => {
      fetchMock.mockImplementation(() => new Promise(() => {}))
      const store = useSpaceStore()
      store.toggleMapSatellite('48274', 'CSS')
      const handle = host(asControl(fakeControl()))
      store.setHoveredSatellite('48274')
      expect(handle.trackOwnerNoradId.value).toBe('25544')
    })

    it('falls back to the selected satellite when the hovered one is taken off', async () => {
      const store = useSpaceStore()
      store.toggleMapSatellite('48274', 'CSS')
      const handle = host(asControl(fakeControl()))
      await flushPromises()
      store.setHoveredSatellite('48274')
      store.removeMapSatellite('48274')
      await nextTick()
      expect(handle.trackOwnerNoradId.value).toBe('25544')
    })

    it('is a hovered added satellite even with nothing selected', async () => {
      const store = useSpaceStore()
      store.toggleMapSatellite('48274', 'CSS')
      const handle = host(asControl(fakeControl({ currentSatellite: null })))
      await flushPromises()
      expect(handle.trackOwnerNoradId.value).toBeNull()
      store.setHoveredSatellite('48274')
      expect(handle.trackOwnerNoradId.value).toBe('48274')
    })
  })

  describe('flat-map fields', () => {
    it('keeps the ground track and heading for the selected and added satellites', async () => {
      useSpaceStore().toggleMapSatellite('48274', 'CSS')
      fetchMock.mockImplementation(async () => ({
        ok: true,
        json: async () => ({
          ...documentAt(20),
          position: { ...documentAt(20).position, track_deg: 63 },
        }),
      }))
      const handle = host(asControl(fakeControl()))
      await flushPromises()
      const [selected, added] = handle.satellites.value
      // The selected one's reply (documentAt) has no heading.
      expect(selected).toMatchObject({ noradId: '25544', trackDeg: null })
      expect(selected!.groundTrack).toEqual({ type: 'FeatureCollection', features: [] })
      expect(added).toMatchObject({ noradId: '48274', trackDeg: 63 })
      expect(added!.groundTrack).toEqual({ type: 'FeatureCollection', features: [] })
    })
  })
})

describe('toMapSatellite', () => {
  it('adds the reply’s ground track and heading to what the globe draws', () => {
    const document = {
      position: { lat: 1, lon: 2, alt_km: 400, velocity_kms: 7.6, track_deg: 0 },
      ground_track: { type: 'FeatureCollection', features: [] },
    } as SatelliteDocument
    const satellite = toMapSatellite('1', 'ONE', document, true, 5)
    expect(satellite).toMatchObject({ noradId: '1', name: 'ONE', lat: 1, lon: 2, active: true })
    expect(satellite.groundTrack).toBe(document.ground_track)
    // A heading of 0 is due north, not missing.
    expect(satellite.trackDeg).toBe(0)
  })

  it('has no heading when the reply has none', () => {
    const satellite = toMapSatellite('1', 'ONE', documentAt(1), false, 5)
    expect(satellite.trackDeg).toBeNull()
  })

  it('carries the reply’s footprint for the flat map, or null when it has none', () => {
    const footprint: GeoJSON.Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    }
    expect(toMapSatellite('1', 'ONE', { ...documentAt(1), footprint }, false, 5).footprint).toBe(
      footprint,
    )
    expect(toMapSatellite('1', 'ONE', documentAt(1), false, 5).footprint).toBeNull()
  })
})
