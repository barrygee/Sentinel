import { describe, expect, it } from 'vitest'
import { bngGridSystem } from './bngGridSystem'
import type { CoordinateGrid, GridBounds } from './gridSystem'
import { bngReferenceForPosition, projectToBng } from './osgb'

const GREAT_BRITAIN: GridBounds = { west: -12, south: 48, east: 5, north: 63 }

/** A window so many degrees high round a place. */
function viewOf(longitude: number, latitude: number, height: number): GridBounds {
  return {
    west: longitude - height,
    south: latitude - height / 2,
    east: longitude + height,
    north: latitude + height / 2,
  }
}

const labelTexts = (grid: CoordinateGrid) =>
  grid.labels.features.map((label) => label.properties.reference)

describe('bngGridSystem levels', () => {
  it.each([
    [-1, 1],
    [6.9, 1],
    [7, 2],
    [9.9, 2],
    [10, 3],
    [12.9, 3],
    [13, 4],
  ])('zoom %f draws level %i', (zoom, level) => {
    expect(bngGridSystem.buildGrid(viewOf(-1.5, 53, 0.02), zoom).level).toBe(level)
  })

  it('drops to a coarser level rather than crowd a wide view', () => {
    expect(bngGridSystem.buildGrid(GREAT_BRITAIN, 14).level).toBe(1)
  })
})

describe('the lettered squares', () => {
  const grid = bngGridSystem.buildGrid(GREAT_BRITAIN, 5)

  it('labels each square once, where it is', () => {
    const texts = labelTexts(grid)
    expect(texts).toHaveLength(56)
    expect(new Set(texts).size).toBe(56)
    for (const { geometry, properties } of grid.labels.features) {
      const [longitude, latitude] = geometry.coordinates as [number, number]
      expect(bngReferenceForPosition(longitude, latitude)?.slice(0, 2)).toBe(properties.reference)
    }
  })

  it('draws heavy lines, and only along squares it has', () => {
    expect(grid.lines.features.every((line) => line.properties.major)).toBe(true)
    // Every line's middle has a covered square on at least one side.
    for (const { geometry } of grid.lines.features) {
      const middle = geometry.coordinates[Math.floor(geometry.coordinates.length / 2)]!
      const nearby = [-0.02, 0.02].flatMap((longitudeStep) =>
        [-0.02, 0.02].map((latitudeStep) =>
          bngReferenceForPosition(middle[0]! + longitudeStep, middle[1]! + latitudeStep),
        ),
      )
      expect(nearby.some((reference) => reference !== null)).toBe(true)
    }
  })

  it('breaks a line where it crosses open sea', () => {
    // Easting 100 km edges squares in the far south-west and off the
    // Hebrides, with squares it has no part in between.
    const alongEasting100 = grid.lines.features.filter(({ geometry }) =>
      geometry.coordinates.every(
        ([longitude, latitude]) =>
          Math.abs(projectToBng(longitude!, latitude!).easting - 100000) < 1,
      ),
    )
    expect(alongEasting100).toHaveLength(2)
  })
})

describe('outside Great Britain', () => {
  it.each([
    ['the US', viewOf(-77, 38.9, 1)],
    ['the North Sea', viewOf(2.9, 56.5, 0.2)],
  ])('draws nothing over %s', (_place, view) => {
    const grid = bngGridSystem.buildGrid(view, 9)
    expect(grid.lines.features).toEqual([])
    expect(grid.labels.features).toEqual([])
  })

  it('has no cell or reference', () => {
    expect(bngGridSystem.cellPolygonForPosition(-77, 38.9, 1)).toBeNull()
    expect(bngGridSystem.referenceForPosition(-77, 38.9)).toBeNull()
  })
})

describe('finer squares', () => {
  it('numbers the cells and names the block they are in', () => {
    const texts = labelTexts(bngGridSystem.buildGrid(viewOf(-0.1246, 51.5007, 0.1), 11))
    expect(texts).toContain('TQ 3 7')
    expect(texts).toContain('30')
  })

  it('gives no digits to squares it does not have', () => {
    // The corner of SM, with open sea to its west.
    const { labels } = bngGridSystem.buildGrid(viewOf(-6.3, 52, 1), 7.5)
    expect(labels.features.length).toBeGreaterThan(5)
    for (const { geometry } of labels.features) {
      const [longitude, latitude] = geometry.coordinates as [number, number]
      expect(bngReferenceForPosition(longitude, latitude)).not.toBeNull()
    }
  })
})

describe('bngGridSystem.cellPolygonForPosition', () => {
  it.each([
    [1, 100000, 'TQ'],
    [2, 10000, 'TQ 3 7'],
    [3, 1000, 'TQ 30 79'],
    [4, 100, 'TQ 302 796'],
    [99, 100000, 'TQ'],
  ])('level %i outlines the %i m square', (level, size, reference) => {
    const cell = bngGridSystem.cellPolygonForPosition(-0.1246, 51.5007, level)!
    expect(cell.properties.reference).toBe(reference)
    const ring = cell.geometry.coordinates[0]!
    expect(ring[0]).toEqual(ring.at(-1))
    const eastings = ring.map(
      ([longitude, latitude]) => projectToBng(longitude!, latitude!).easting,
    )
    expect(Math.max(...eastings) - Math.min(...eastings)).toBeCloseTo(size, 1)
  })
})
