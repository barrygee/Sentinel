import { describe, expect, it } from 'vitest'
import { boundsContain, clampBoundsToMap, intersectBounds, normalisePosition } from './gridView'

const SQUARE = { west: 0, south: 0, east: 10, north: 10 }

describe('normalisePosition', () => {
  it('wraps the longitude and clamps the latitude', () => {
    expect(normalisePosition(190, 95)).toEqual([-170, 90])
    expect(normalisePosition(-540, -95)).toEqual([-180, -90])
    expect(normalisePosition(180, 0)).toEqual([-180, 0])
  })
})

describe('clampBoundsToMap', () => {
  it('cuts a window to one world', () => {
    expect(clampBoundsToMap({ west: -300, south: -90, east: 300, north: 90 })).toEqual({
      west: -180,
      south: -85.0511,
      east: 180,
      north: 85.0511,
    })
  })
})

describe('intersectBounds', () => {
  it('gives the shared part', () => {
    expect(intersectBounds(SQUARE, { west: 5, south: -5, east: 20, north: 4 })).toEqual({
      west: 5,
      south: 0,
      east: 10,
      north: 4,
    })
  })

  it('gives null for windows that are apart or only touch', () => {
    expect(intersectBounds(SQUARE, { west: 10, south: 0, east: 20, north: 10 })).toBeNull()
    expect(intersectBounds(SQUARE, { west: 0, south: 12, east: 10, north: 20 })).toBeNull()
  })
})

describe('boundsContain', () => {
  it('counts the west and south edges in, and the east and north edges out', () => {
    expect(boundsContain(SQUARE, 0, 0)).toBe(true)
    expect(boundsContain(SQUARE, 10, 5)).toBe(false)
    expect(boundsContain(SQUARE, 5, 10)).toBe(false)
    expect(boundsContain(SQUARE, -1, 5)).toBe(false)
    expect(boundsContain(SQUARE, 5, -1)).toBe(false)
  })
})
