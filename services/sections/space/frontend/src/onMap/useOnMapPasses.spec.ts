import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, type Ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { AccPass } from '../spacePassesUtils'
import { EMPTY_PASSES_RETRY_MS, useOnMapPasses, type OnMapPasses } from './useOnMapPasses'

const START_MS = Date.UTC(2026, 11, 8, 12, 0, 0)
const MINUTE = 60_000

function pass(aosMs: number, losMs: number): AccPass {
  return {
    aos_utc: new Date(aosMs).toISOString(),
    los_utc: new Date(losMs).toISOString(),
    aos_unix_ms: aosMs,
    los_unix_ms: losMs,
    duration_s: (losMs - aosMs) / 1000,
    max_elevation_deg: 20,
    max_el_utc: new Date(aosMs).toISOString(),
    sky_track: [
      { az: 270, el: 0 },
      { az: 90, el: 0 },
    ],
  }
}

let wrapper: VueWrapper | null = null
/** What the fake API answers per NORAD id: passes, a status code, or a thrown error. */
let replies: Record<string, AccPass[] | number | 'throw'>
let fetchMock: ReturnType<typeof vi.fn>

function idFromUrl(url: string): string {
  return /satellite\/([^/]+)\/passes/.exec(url)![1]!
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START_MS)
  replies = {}
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const reply = replies[idFromUrl(url)] ?? []
    if (reply === 'throw') throw new Error('offline')
    if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError')
    if (typeof reply === 'number') return { ok: false, status: reply, json: async () => ({}) }
    return { ok: true, json: async () => ({ passes: reply }) }
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function host(
  noradIds: Ref<readonly string[]>,
  location: Ref<[number, number] | null> = ref([-0.1, 51.5]),
): OnMapPasses {
  let handle!: OnMapPasses
  wrapper = mount(
    defineComponent({
      setup() {
        handle = useOnMapPasses(noradIds, () => location.value)
        return () => h('div')
      },
    }),
  )
  return handle
}

const fetchedIds = (): string[] => fetchMock.mock.calls.map(([url]) => idFromUrl(url as string))

describe('useOnMapPasses', () => {
  it('fetches 24 hours of passes for each satellite from the observer', async () => {
    replies = { '25544': [pass(START_MS + MINUTE, START_MS + 10 * MINUTE)], '27607': [] }
    const handle = host(ref(['25544', '27607']))
    await flushPromises()
    expect(fetchMock.mock.calls[0]![0]).toBe(
      '/api/space/satellite/25544/passes?lat=51.5&lon=-0.1&hours=24&min_el=0',
    )
    expect(handle.passesByNoradId.value.get('25544')).toHaveLength(1)
    expect(handle.passesByNoradId.value.get('27607')).toEqual([])
    expect(handle.locationKnown.value).toBe(true)
  })

  it('url-encodes the id', async () => {
    host(ref(['a/b']))
    await flushPromises()
    expect(fetchMock.mock.calls[0]![0]).toContain('/satellite/a%2Fb/passes')
  })

  it('reads an answer with no passes field as none', async () => {
    fetchMock.mockImplementationOnce(async () => ({ ok: true, json: async () => ({}) }))
    const handle = host(ref(['25544']))
    await flushPromises()
    expect(handle.passesByNoradId.value.get('25544')).toEqual([])
  })

  it('fetches nothing without an observer location, and says so', async () => {
    const handle = host(ref(['25544']), ref(null))
    await flushPromises()
    vi.advanceTimersByTime(5000)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(handle.locationKnown.value).toBe(false)
  })

  it('ticks the clock every second', () => {
    const handle = host(ref([]))
    expect(handle.now.value).toBe(START_MS)
    vi.advanceTimersByTime(1000)
    expect(handle.now.value).toBe(START_MS + 1000)
  })

  it('does not refetch while a satellite still has a pass to come', async () => {
    replies = { '25544': [pass(START_MS + MINUTE, START_MS + 10 * MINUTE)] }
    host(ref(['25544']))
    await flushPromises()
    vi.advanceTimersByTime(5 * MINUTE)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('refetches once its last pass has set', async () => {
    replies = { '25544': [pass(START_MS + MINUTE, START_MS + 2 * MINUTE)] }
    host(ref(['25544']))
    await flushPromises()
    vi.advanceTimersByTime(2 * MINUTE + 1000)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('with no passes found, waits the retry time before asking again', async () => {
    replies = { '25544': [] }
    host(ref(['25544']))
    await flushPromises()
    vi.advanceTimersByTime(EMPTY_PASSES_RETRY_MS - 1000)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('a failed or refused fetch leaves the satellite off, and retries after the wait', async () => {
    replies = { '25544': 503, '27607': 'throw' }
    const handle = host(ref(['25544', '27607']))
    await flushPromises()
    expect(handle.passesByNoradId.value.size).toBe(0)
    vi.advanceTimersByTime(EMPTY_PASSES_RETRY_MS)
    await flushPromises()
    expect(fetchedIds()).toEqual(['25544', '27607', '25544', '27607'])
  })

  it('never fetches a satellite twice at once', async () => {
    let release!: () => void
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ ok: true, json: async () => ({ passes: [] }) })
        }),
    )
    host(ref(['25544']))
    vi.advanceTimersByTime(3000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    release()
    await flushPromises()
  })

  it('fetches a satellite as soon as it is added, and forgets one removed', async () => {
    replies = { '25544': [pass(START_MS + MINUTE, START_MS + 10 * MINUTE)] }
    const ids = ref<readonly string[]>(['25544'])
    const handle = host(ids)
    await flushPromises()
    ids.value = ['25544', '27607']
    await flushPromises()
    expect(fetchedIds()).toEqual(['25544', '27607'])
    ids.value = ['27607']
    await flushPromises()
    expect(handle.passesByNoradId.value.has('25544')).toBe(false)
    // Added back, it is fetched afresh.
    ids.value = ['27607', '25544']
    await flushPromises()
    expect(fetchedIds()).toEqual(['25544', '27607', '25544'])
  })

  it('drops an answer that lands after its satellite was removed', async () => {
    let release!: () => void
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((resolve) => {
          release = () =>
            resolve({
              ok: true,
              json: async () => {
                expect(init.signal!.aborted).toBe(true)
                return { passes: [pass(START_MS, START_MS + MINUTE)] }
              },
            })
        }),
    )
    const ids = ref<readonly string[]>(['25544'])
    const handle = host(ids)
    ids.value = []
    await nextTick()
    release()
    await flushPromises()
    expect(handle.passesByNoradId.value.has('25544')).toBe(false)
  })

  it('refetches everything when the observer moves, but not for the same place', async () => {
    replies = { '25544': [pass(START_MS + MINUTE, START_MS + 10 * MINUTE)] }
    const location = ref<[number, number] | null>([-0.1, 51.5])
    host(ref(['25544']), location)
    await flushPromises()
    location.value = [-0.1, 51.5]
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    location.value = [2.35, 48.85]
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1]![0]).toContain('lat=48.85&lon=2.35')
  })

  it('a location cleared after fetching forgets the passes and fetches nothing', async () => {
    replies = { '25544': [pass(START_MS + MINUTE, START_MS + 10 * MINUTE)] }
    const location = ref<[number, number] | null>([-0.1, 51.5])
    const handle = host(ref(['25544']), location)
    await flushPromises()
    location.value = null
    await flushPromises()
    expect(handle.passesByNoradId.value.size).toBe(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stops ticking and aborts fetches when its component goes', async () => {
    let signal!: AbortSignal
    fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
      signal = init.signal!
      return new Promise(() => {})
    })
    const handle = host(ref(['25544']))
    wrapper!.unmount()
    wrapper = null
    expect(signal.aborted).toBe(true)
    vi.advanceTimersByTime(3000)
    expect(handle.now.value).toBe(START_MS)
  })
})
