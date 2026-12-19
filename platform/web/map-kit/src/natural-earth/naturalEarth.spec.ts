import { afterEach, describe, expect, it, vi } from 'vitest'
import { encodeNaturalEarth } from '../testing/naturalEarthEncoding'
import { decodeNaturalEarthSet, unwrapRing, worldShiftsFor } from './naturalEarth'

afterEach(() => {
  vi.unstubAllGlobals()
})

/** A tiny world: one land polygon (two rings) and one border line. */
function tinySet() {
  return decodeNaturalEarthSet(
    encodeNaturalEarth([[0, 0, 10, 0, 10, 10], [2, 2, 4, 2, 4, 4], []], [[0, 0, 5, 5]]),
  )
}

describe('decodeNaturalEarthSet', () => {
  it('decodes land polygons, border lines and their bounds', () => {
    const set = tinySet()
    expect(set.land).toHaveLength(1)
    expect(set.land[0]!.rings).toHaveLength(2)
    expect(Array.from(set.land[0]!.rings[0]!)).toEqual([0, 0, 10, 0, 10, 10])
    expect(set.land[0]!.bounds).toEqual([0, 0, 10, 10])
    expect(set.borders).toHaveLength(1)
    expect(set.borders[0]!.bounds).toEqual([0, 0, 5, 5])
  })

  it('treats a zero header in the borders as nothing', () => {
    const set = decodeNaturalEarthSet(encodeNaturalEarth([], [[1, 1, 2, 2], []]))
    expect(set.borders).toHaveLength(1)
  })

  it.each([null, 'text', { land: 'a', bor: 'b' }, { land: 1, bor: 'b', scale: 1 }])(
    'refuses a malformed document (%j)',
    (document) => {
      expect(() => decodeNaturalEarthSet(document)).toThrow(/expected format/)
    },
  )
})

describe('loadGlobalSet / loadEuropeSet', () => {
  async function freshModule() {
    vi.resetModules()
    return import('./naturalEarth')
  }

  it.each(['loadGlobalSet', 'loadEuropeSet'] as const)(
    '%s downloads once and shares the result',
    async (loaderName) => {
      const fetchMock = vi.fn(async () => ({
        ok: true,
        json: async () => encodeNaturalEarth([[0, 0, 1, 1], []], []),
      }))
      vi.stubGlobal('fetch', fetchMock)
      const naturalEarth = await freshModule()
      const first = await naturalEarth[loaderName]()
      const second = await naturalEarth[loaderName]()
      expect(second).toBe(first)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    },
  )

  it.each(['loadGlobalSet', 'loadEuropeSet'] as const)(
    '%s forgets a failed download so the next call retries',
    async (loaderName) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 503 })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => encodeNaturalEarth([], []),
        })
      vi.stubGlobal('fetch', fetchMock)
      const naturalEarth = await freshModule()
      await expect(naturalEarth[loaderName]()).rejects.toThrow(/503/)
      await expect(naturalEarth[loaderName]()).resolves.toEqual({ land: [], borders: [] })
      expect(fetchMock).toHaveBeenCalledTimes(2)
    },
  )
})

describe('unwrapRing', () => {
  it('leaves a ring inside the map as it is', () => {
    const unwrapped = unwrapRing(new Float32Array([0, 0, 10, 0, 10, 10]))
    expect(unwrapped).toEqual({ coordinates: [0, 0, 10, 0, 10, 10], minLon: 0, maxLon: 10 })
  })

  it('carries a ring eastward across the date line past 180', () => {
    const unwrapped = unwrapRing(new Float32Array([170, 0, -170, 0, -170, 10, 170, 10]))
    expect(unwrapped.coordinates).toEqual([170, 0, 190, 0, 190, 10, 170, 10])
    expect([unwrapped.minLon, unwrapped.maxLon]).toEqual([170, 190])
  })

  it('carries a ring westward across the date line past -180', () => {
    const unwrapped = unwrapRing(new Float32Array([-170, 0, 170, 0, 170, 10, -170, 10]))
    expect(unwrapped.coordinates).toEqual([-170, 0, -190, 0, -190, 10, -170, 10])
    expect([unwrapped.minLon, unwrapped.maxLon]).toEqual([-190, -170])
  })

  it('closes a ring that circles the south pole through the pole', () => {
    const ring = new Float32Array([-180, -70, -60, -70, 60, -70, 179, -70])
    const unwrapped = unwrapRing(ring)
    expect(unwrapped.coordinates.slice(-4)).toEqual([179, -90, -180, -90])
  })

  it('closes a ring that circles the north pole through the pole', () => {
    const ring = new Float32Array([-180, 80, -60, 80, 60, 80, 179, 80])
    expect(unwrapRing(ring).coordinates.slice(-4)).toEqual([179, 90, -180, 90])
  })
})

describe('worldShiftsFor', () => {
  it('draws a span inside the world once, unshifted', () => {
    expect(worldShiftsFor(-10, 10)).toEqual([0])
  })

  it('also draws a span past 180 shifted back by 360', () => {
    expect(worldShiftsFor(170, 190)).toEqual([0, -360])
  })

  it('also draws a span past -180 shifted on by 360', () => {
    expect(worldShiftsFor(-190, -170)).toEqual([0, 360])
  })

  it('draws a span wholly past -180 only shifted on by 360', () => {
    expect(worldShiftsFor(-377, -181)).toEqual([360])
  })

  it('counts a span ending exactly on the date line as on the map', () => {
    expect(worldShiftsFor(-540, -180)).toEqual([0, 360])
  })
})
