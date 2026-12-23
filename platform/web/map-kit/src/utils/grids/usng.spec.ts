import { describe, expect, it } from 'vitest'
import type { CoordinateGrid } from './gridSystem'
import { intersectBounds } from './gridView'
import { mgrsGridSystem } from './mgrsGridSystem'
import { US_COVERAGE, usngGridSystem, usngReferenceForPosition } from './usng'

const labelTexts = (grid: CoordinateGrid) =>
  grid.labels.features.map((label) => label.properties.reference)

const WORLD = { west: -180, south: -85, east: 180, north: 85 }

describe('usngReferenceForPosition', () => {
  // From GEOTRANS, the US NGA's reference implementation (the `mgrs` Python package).
  it.each([
    ['the Washington Monument', -77.0353, 38.8895, '18S UJ 2347 0648'],
    ['Honolulu', -157.8583, 21.3069, '4Q FJ 1841 5654'],
    ['Juneau, on the panhandle', -134.4197, 58.3019, '8V NK 3401 6246'],
    ['Anchorage', -149.9003, 61.2181, '6V UN 4424 9053'],
    ['Attu, beyond 180°', 172.9, 52.9, '59U PU 2779 6283'],
    ['San Juan', -66.1057, 18.4655, '19Q HA 0568 4413'],
    ['Hagåtña', 144.7502, 13.4757, '55P BQ 5644 9085'],
    ['Pago Pago', -170.702, -14.2756, '2L NK 3214 2177'],
  ])('%s', (_place, longitude, latitude, reference) => {
    expect(usngReferenceForPosition(longitude, latitude)).toBe(reference)
  })

  it.each([
    ['London', -0.1246, 51.5007],
    ['Vancouver', -123.12, 49.5],
    ['the North Pole', 0, 90],
  ])('there is none for %s', (_place, longitude, latitude) => {
    expect(usngReferenceForPosition(longitude, latitude)).toBeNull()
  })
})

describe('US_COVERAGE', () => {
  it('has no overlaps, which would be drawn twice', () => {
    US_COVERAGE.forEach((area, index) => {
      for (const other of US_COVERAGE.slice(index + 1)) {
        expect(intersectBounds(area, other)).toBeNull()
      }
    })
  })
})

describe('usngGridSystem', () => {
  it('draws just what MGRS does inside the US', () => {
    const maryland = { west: -77.5, south: 38.6, east: -76.5, north: 39.2 }
    for (const zoom of [5, 9, 11]) {
      expect(usngGridSystem.buildGrid(maryland, zoom)).toEqual(
        mgrsGridSystem.buildGrid(maryland, zoom),
      )
    }
  })

  it('draws nothing elsewhere', () => {
    const grid = usngGridSystem.buildGrid({ west: -1, south: 51, east: 1, north: 52 }, 9)
    expect(grid.lines.features).toEqual([])
    expect(grid.labels.features).toEqual([])
  })

  it('keeps every line and label of a world view inside the US', () => {
    const grid = usngGridSystem.buildGrid(WORLD, 2)
    expect(grid.level).toBe(1)
    expect(labelTexts(grid)).toContain('18S')
    expect(labelTexts(grid)).not.toContain('30U')
    const positions = [
      ...grid.lines.features.flatMap((line) => line.geometry.coordinates),
      ...grid.labels.features.map((label) => label.geometry.coordinates),
    ] as [number, number][]
    for (const [longitude, latitude] of positions) {
      const isInside = US_COVERAGE.some(
        ({ west, south, east, north }) =>
          longitude >= west - 1e-9 &&
          longitude <= east + 1e-9 &&
          latitude >= south - 1e-9 &&
          latitude <= north + 1e-9,
      )
      expect(isInside).toBe(true)
    }
  })

  it('cuts the operator’s square off where coverage ends, and has none beyond', () => {
    const zone = usngGridSystem.cellPolygonForPosition(-67, 45, 1)!
    expect(zone.properties.reference).toBe('19T')
    const longitudes = zone.geometry.coordinates[0]!.map((position) => position[0]!)
    expect(Math.max(...longitudes)).toBe(-66.88)
    expect(usngGridSystem.cellPolygonForPosition(-0.1246, 51.5007, 1)).toBeNull()
  })

  it('gives the operator’s reference', () => {
    expect(usngGridSystem.referenceForPosition(-77.0353, 38.8895)).toBe('18S UJ 2347 0648')
  })
})
