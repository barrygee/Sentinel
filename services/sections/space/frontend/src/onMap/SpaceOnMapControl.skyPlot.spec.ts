// The sky plot under the ON THE MAP list, as SpaceOnMapControl wires it: which
// satellites it draws, which one it highlights and what it says when empty.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { SatelliteControl } from '../controls/satellite/SatelliteControl'
import type { AccPass } from '../spacePassesUtils'
import { useSpaceStore } from '../stores/space'
import SpaceOnMapControl from './SpaceOnMapControl.vue'
import SpaceOnMapSkyPlot from './SpaceOnMapSkyPlot.vue'

const NOW_MS = Date.UTC(2026, 11, 8, 12, 0, 0)
const MINUTE = 60_000

function pass(aosMs: number, losMs: number, withTrack = true): AccPass {
  return {
    aos_utc: new Date(aosMs).toISOString(),
    los_utc: new Date(losMs).toISOString(),
    aos_unix_ms: aosMs,
    los_unix_ms: losMs,
    duration_s: (losMs - aosMs) / 1000,
    max_elevation_deg: 30,
    max_el_utc: new Date(aosMs).toISOString(),
    ...(withTrack
      ? {
          sky_track: [
            { az: 270, el: 0 },
            { az: 180, el: 30 },
            { az: 90, el: 0 },
          ],
        }
      : {}),
  }
}

let wrapper: VueWrapper | null = null
let replies: Record<string, AccPass[]>

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  vi.useFakeTimers()
  vi.setSystemTime(NOW_MS)
  replies = {}
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const noradId = /satellite\/([^/]+)\/passes/.exec(url)![1]!
      return { ok: true, json: async () => ({ passes: replies[noradId] ?? [] }) }
    }),
  )
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function fakeControl(activeNoradId: string, activeSatelliteName: string): SatelliteControl {
  return { activeNoradId, activeSatelliteName } as unknown as SatelliteControl
}

async function mountControl(
  satelliteControl: SatelliteControl | null,
  location: [number, number] | null = [-0.1, 51.5],
): Promise<VueWrapper> {
  useSpaceStore().onMapSectionExpanded = true
  wrapper = mount(SpaceOnMapControl, {
    props: {
      describe: (noradId: string) => `NORAD ${noradId}`,
      expandedNoradId: '',
      satelliteControl,
      getUserLocation: () => location,
    },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

const plot = () => wrapper!.getComponent(SpaceOnMapSkyPlot)
const plotted = () =>
  plot()
    .props('satellites')
    .map((satellite) => satellite.noradId)

describe('SpaceOnMapControl sky plot', () => {
  beforeEach(() => {
    const store = useSpaceStore()
    store.toggleMapSatellite('25544', 'ISS (ZARYA)')
    store.toggleMapSatellite('27607', 'SO-50')
  })

  it('sits under the list once a satellite is added', async () => {
    await mountControl(null)
    const list = wrapper!.get('ul').element
    const skyPlot = plot().element as Element
    expect(list.compareDocumentPosition(skyPlot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('draws the selected satellite first, then the added ones, without repeating one', async () => {
    replies = {
      '61779': [pass(NOW_MS + MINUTE, NOW_MS + 10 * MINUTE)],
      '25544': [pass(NOW_MS + 2 * MINUTE, NOW_MS + 9 * MINUTE)],
      '27607': [pass(NOW_MS + 3 * MINUTE, NOW_MS + 8 * MINUTE)],
    }
    await mountControl(fakeControl('61779', 'ALTAIR (RS65S)'))
    expect(plotted()).toEqual(['61779', '25544', '27607'])
    expect(plot().props('satellites')[0]!.name).toBe('ALTAIR (RS65S)')
    wrapper!.unmount()
    await mountControl(fakeControl('25544', 'ISS (ZARYA)'))
    expect(plotted()).toEqual(['25544', '27607'])
  })

  it('leaves out a satellite with no pass, or a pass without a usable arc', async () => {
    replies = {
      '25544': [pass(NOW_MS + MINUTE, NOW_MS + 10 * MINUTE, false)],
      '27607': [pass(NOW_MS + MINUTE, NOW_MS + 10 * MINUTE)],
    }
    await mountControl(null)
    expect(plotted()).toEqual(['27607'])
  })

  it('marks a pass under way with the live position on it, and a coming one without', async () => {
    replies = {
      '25544': [pass(NOW_MS - 5 * MINUTE, NOW_MS + 5 * MINUTE)],
      '27607': [pass(NOW_MS + MINUTE, NOW_MS + 10 * MINUTE)],
    }
    await mountControl(null)
    const [iss, so50] = plot().props('satellites')
    expect(iss).toMatchObject({ underWay: true, live: { az: 180, el: 30 } })
    expect(so50).toMatchObject({ underWay: false, live: null })
  })

  it('highlights the selected satellite, then whichever one is hovered, then back', async () => {
    await mountControl(fakeControl('27607', 'SO-50'))
    expect(plot().props('highlighted')).toEqual({ noradId: '27607', name: 'SO-50' })
    useSpaceStore().setHoveredSatellite('25544')
    await flushPromises()
    expect(plot().props('highlighted')).toMatchObject({ noradId: '25544', name: 'ISS (ZARYA)' })
    useSpaceStore().setHoveredSatellite(null)
    await flushPromises()
    expect(plot().props('highlighted')!.noradId).toBe('27607')
  })

  it('swaps to a satellite selected on the map', async () => {
    await mountControl(null)
    expect(plot().props('highlighted')!.noradId).toBe('25544')
    document.dispatchEvent(
      new CustomEvent('satellite-selected', { detail: { noradId: '27607', name: 'SO-50' } }),
    )
    await flushPromises()
    expect(plot().props('highlighted')!.noradId).toBe('27607')
  })

  it('ignores a hover on something not on the map', async () => {
    await mountControl(null)
    useSpaceStore().setHoveredSatellite('99999')
    await flushPromises()
    expect(plot().props('highlighted')!.noradId).toBe('25544')
  })

  it('asks for a location when there is none', async () => {
    await mountControl(null, null)
    expect(plot().props('emptyMessage')).toBe('SET LOCATION TO PLOT PASSES')
  })

  it('says it is computing until the first answer, then that none are coming', async () => {
    let release!: () => void
    vi.mocked(fetch).mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({ ok: true, json: async () => ({ passes: [] }) } as unknown as Response)
        }),
    )
    useSpaceStore().onMapSectionExpanded = true
    wrapper = mount(SpaceOnMapControl, {
      props: {
        describe: (noradId: string) => `NORAD ${noradId}`,
        expandedNoradId: '',
        satelliteControl: null,
        getUserLocation: () => [-0.1, 51.5] as [number, number],
      },
    })
    expect(plot().props('emptyMessage')).toBe('COMPUTING ARCS…')
    release()
    await flushPromises()
    expect(plot().props('emptyMessage')).toBe('NO UPCOMING PASSES TO PLOT')
  })
})
