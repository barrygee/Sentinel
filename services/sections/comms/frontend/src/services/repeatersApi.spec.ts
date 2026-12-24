import { describe, it, expect, afterEach, vi } from 'vitest'
import { fetchRepeaterDirectory, requestRepeaterUpdate } from './repeatersApi'
import type { RepeaterStation } from '../types/repeaters'

function station(callsign = 'GB3NR'): RepeaterStation {
  return {
    callsign,
    latitude: 52.6,
    longitude: 1.3,
    locator: 'JO02',
    location: 'NORWICH',
    postcode: 'NR2',
    region: 'EA',
    keeper: 'G4XYZ',
    channels: [],
  }
}

/** Minimal stand-in for the parts of `Response` the service reads. */
function respond(status: number, body: unknown, jsonThrows = false) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: jsonThrows ? () => Promise.reject(new Error('not json')) : async () => body,
  }
}

function stubFetch(result: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(result)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('fetchRepeaterDirectory', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('requests the comms repeaters endpoint', async () => {
    const fetchMock = stubFetch(respond(200, { source: 'updated', fetchedAt: 1, stations: [] }))
    await fetchRepeaterDirectory()
    expect(fetchMock).toHaveBeenCalledWith('/api/comms/repeaters')
  })

  it('returns the normalised directory from a successful response', async () => {
    stubFetch(
      respond(200, { source: 'updated', fetchedAt: 1_700_000_000_000, stations: [station()] }),
    )
    await expect(fetchRepeaterDirectory()).resolves.toEqual({
      source: 'updated',
      fetchedAt: 1_700_000_000_000,
      stations: [station()],
    })
  })

  it('returns an empty directory when the backend has no stations to serve', async () => {
    stubFetch(respond(200, { source: 'bundled', fetchedAt: null, stations: [] }))
    await expect(fetchRepeaterDirectory()).resolves.toEqual({
      source: 'bundled',
      fetchedAt: null,
      stations: [],
    })
  })

  it('defaults a missing source to "bundled"', async () => {
    stubFetch(respond(200, { stations: [] }))
    const directory = await fetchRepeaterDirectory()
    expect(directory?.source).toBe('bundled')
  })

  it('nulls a fetchedAt that is not a number', async () => {
    stubFetch(respond(200, { source: 'updated', fetchedAt: 'yesterday', stations: [] }))
    await expect(fetchRepeaterDirectory()).resolves.toMatchObject({ fetchedAt: null })
  })

  it('returns null when the payload has no stations array', async () => {
    stubFetch(respond(200, { source: 'updated', fetchedAt: 1 }))
    await expect(fetchRepeaterDirectory()).resolves.toBeNull()
  })

  it('returns null when stations is present but not an array', async () => {
    stubFetch(respond(200, { stations: { GB3NR: station() } }))
    await expect(fetchRepeaterDirectory()).resolves.toBeNull()
  })

  it('returns null on a 503 from the backend', async () => {
    stubFetch(respond(503, { detail: 'no directory available' }))
    await expect(fetchRepeaterDirectory()).resolves.toBeNull()
  })

  it('returns null when the response body is not JSON', async () => {
    stubFetch(respond(200, null, true))
    await expect(fetchRepeaterDirectory()).resolves.toBeNull()
  })

  it('returns null when the request itself fails (offline)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(fetchRepeaterDirectory()).resolves.toBeNull()
  })
})

describe('requestRepeaterUpdate', () => {
  const FALLBACK = { ok: false, message: 'Update failed. Your current list is unchanged' }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts to the refresh endpoint and returns the station count', async () => {
    const fetchMock = stubFetch(respond(200, { status: 'ok', stations: 1312, fetchedAt: 1 }))
    await expect(requestRepeaterUpdate()).resolves.toEqual({ ok: true, stationCount: 1312 })
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/comms/repeaters/refresh', {
      method: 'POST',
    })
  })

  it('passes on the reason the backend gives for a failure', async () => {
    stubFetch(respond(502, { detail: 'No answer from upstream' }))
    await expect(requestRepeaterUpdate()).resolves.toEqual({
      ok: false,
      message: 'No answer from upstream',
    })
  })

  it('does not trust a station count on an error status', async () => {
    stubFetch(respond(500, { stations: 5 }))
    await expect(requestRepeaterUpdate()).resolves.toEqual(FALLBACK)
  })

  it('falls back to a generic message when a success carries no count', async () => {
    stubFetch(respond(200, { status: 'ok' }))
    await expect(requestRepeaterUpdate()).resolves.toEqual(FALLBACK)
  })

  it('falls back to a generic message when the body is not JSON', async () => {
    stubFetch(respond(502, null, true))
    await expect(requestRepeaterUpdate()).resolves.toEqual(FALLBACK)
  })

  it('falls back to a generic message when Sentinel cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(requestRepeaterUpdate()).resolves.toEqual(FALLBACK)
  })
})
