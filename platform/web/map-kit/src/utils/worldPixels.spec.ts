import { describe, expect, it } from 'vitest'
import { lngLatToWorldPixels, worldPixelsToLngLat } from './worldPixels'

/** Where Web Mercator cuts the world off, making it a square. */
const MERCATOR_LATITUDE_LIMIT = 85.05112877980659

describe('lngLatToWorldPixels', () => {
  it('puts the middle of the world at the centre of a 512 px square at zoom 0', () => {
    const { x, y } = lngLatToWorldPixels([0, 0], 0)
    expect(x).toBe(256)
    expect(y).toBeCloseTo(256, 9)
  })

  it.each([
    ['north-west', [-180, MERCATOR_LATITUDE_LIMIT], { x: 0, y: 0 }],
    ['south-east', [180, -MERCATOR_LATITUDE_LIMIT], { x: 512, y: 512 }],
  ] as const)('puts the %s corner of the world at that corner', (_corner, lngLat, expected) => {
    const { x, y } = lngLatToWorldPixels([...lngLat], 0)
    expect(x).toBeCloseTo(expected.x, 6)
    expect(y).toBeCloseTo(expected.y, 6)
  })

  it('stretches latitude towards the poles, as Mercator does', () => {
    // 60° north sits at asinh(tan 60°) / 2π = 0.2096 of the world above the equator.
    expect(lngLatToWorldPixels([0, 60], 0).y).toBeCloseTo(148.68, 2)
  })

  it('doubles with each zoom level, fractional ones included', () => {
    const atZoomSix = lngLatToWorldPixels([-1.5, 54.9], 6)
    expect(lngLatToWorldPixels([-1.5, 54.9], 7).x).toBeCloseTo(atZoomSix.x * 2, 6)
    expect(lngLatToWorldPixels([-1.5, 54.9], 6.5).y).toBeCloseTo(atZoomSix.y * Math.SQRT2, 6)
  })
})

describe('worldPixelsToLngLat', () => {
  it('reads the top-left pixel as the north-west corner of the world', () => {
    const [longitude, latitude] = worldPixelsToLngLat({ x: 0, y: 0 }, 5)
    expect(longitude).toBe(-180)
    expect(latitude).toBeCloseTo(MERCATOR_LATITUDE_LIMIT, 9)
  })

  it.each([
    [-1.5356, 54.9516, 9.37],
    [151.2, -33.87, 0],
    [0, 0, 22],
  ])('undoes lngLatToWorldPixels at %d, %d and zoom %d', (longitude, latitude, zoom) => {
    const result = worldPixelsToLngLat(lngLatToWorldPixels([longitude, latitude], zoom), zoom)
    expect(result[0]).toBeCloseTo(longitude, 9)
    expect(result[1]).toBeCloseTo(latitude, 9)
  })
})
