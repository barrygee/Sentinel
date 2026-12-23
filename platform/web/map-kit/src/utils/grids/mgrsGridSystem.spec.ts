import { describe, expect, it } from 'vitest'
import type { CoordinateGrid, GridBounds } from './gridSystem'
import { boundsContain, MAX_CELLS_IN_VIEW } from './gridView'
import { mgrsReferenceForPosition } from './mgrs'
import { mgrsGridSystem } from './mgrsGridSystem'
import type { SquareDigits } from './squareDigits'

/** The window a 1280 × 800 map shows. */
function viewOf(longitude: number, latitude: number, zoom: number): GridBounds {
  const degreesPerPixel = 360 / (512 * 2 ** zoom)
  const halfWidth = 640 * degreesPerPixel
  const halfHeight = 400 * degreesPerPixel * Math.cos((latitude * Math.PI) / 180)
  return {
    west: longitude - halfWidth,
    south: latitude - halfHeight,
    east: longitude + halfWidth,
    north: latitude + halfHeight,
  }
}

const build = (longitude: number, latitude: number, zoom: number) =>
  mgrsGridSystem.buildGrid(viewOf(longitude, latitude, zoom), zoom)

const labelTexts = (grid: CoordinateGrid) =>
  grid.labels.features.map((label) => label.properties.reference)

describe('mgrsGridSystem levels', () => {
  it.each([
    [4.9, 1],
    [5, 2],
    [7.9, 2],
    [8, 3],
    [10.9, 3],
    [11, 4],
    [13.9, 4],
    [14, 5],
  ])('zoom %f draws level %i', (zoom, level) => {
    expect(build(-2, 54, zoom).level).toBe(level)
  })

  it('drops to a coarser level rather than crowd a wide view', () => {
    const wide = { west: -6, south: 48, east: 0, north: 56 }
    expect(mgrsGridSystem.buildGrid(wide, 14).level).toBe(2)
    const world = { west: -180, south: -85, east: 180, north: 85 }
    const zones = mgrsGridSystem.buildGrid(world, 14)
    expect(zones.level).toBe(1)
    expect(zones.labels.features.length).toBeLessThan(MAX_CELLS_IN_VIEW)
  })
})

describe('grid zones', () => {
  it('names the zones in view, Norway’s widened ones included', () => {
    const grid = mgrsGridSystem.buildGrid({ west: 1, south: 57, east: 13, north: 63 }, 4)
    expect(labelTexts(grid)).toEqual(['31V', '32V', '33V'])
    const zone32V = grid.labels.features[1]!
    expect(zone32V.geometry.coordinates).toEqual([7.5, 60])
  })

  it('draws every edge heavy, and only once', () => {
    const { lines } = mgrsGridSystem.buildGrid({ west: 1, south: 57, east: 13, north: 63 }, 4)
    expect(lines.features.every((line) => line.properties.major)).toBe(true)
    expect(lines.features.map((line) => line.geometry.coordinates)).toEqual([
      [
        [3, 57],
        [3, 63],
      ],
      [
        [12, 57],
        [12, 63],
      ],
    ])
  })

  it('closes the world at 180° E', () => {
    const { lines } = mgrsGridSystem.buildGrid({ west: 175, south: 1, east: 190, north: 7 }, 4)
    expect(lines.features.map((line) => line.geometry.coordinates)).toEqual([
      [
        [180, 1],
        [180, 7],
      ],
    ])
  })

  it('draws the poles as zones at every level', () => {
    const cap = { west: 10, south: 84.2, east: 11, north: 84.4 }
    for (const zoom of [3, 11]) {
      const labels = mgrsGridSystem.buildGrid(cap, zoom).labels.features
      expect(labels.map((label) => label.properties.reference)).toEqual(['Z'])
      expect(labels[0]!.geometry.coordinates[0]).toBeCloseTo(10.5)
      expect(labels[0]!.geometry.coordinates[1]).toBeCloseTo(84.3)
    }
  })
})

describe('100 km squares', () => {
  const grid = build(0, 52, 5.5)

  it('labels every square with its own reference', () => {
    expect(labelTexts(grid)).toContain('30U XC')
    expect(labelTexts(grid)).toContain('31U DT')
    for (const { geometry, properties } of grid.labels.features) {
      const [longitude, latitude] = geometry.coordinates as [number, number]
      expect(mgrsReferenceForPosition(longitude, latitude, 0)).toBe(properties.reference)
    }
  })

  it('leaves the slivers along a zone edge unlabelled', () => {
    // 30U's easternmost column is only about 8 km wide at 51.5° N.
    expect(mgrsReferenceForPosition(-0.0001, 51.9, 0)).toBe('30U YC')
    const labelled = grid.labels.features.find((label) => label.properties.reference === '30U YC')
    expect(labelled).toBeUndefined()
  })

  it('keeps each zone’s lines inside the zone, its edges the only heavy ones', () => {
    const heavy = grid.lines.features.filter((line) => line.properties.major)
    const heavyLongitudes = new Set(
      heavy
        .map((line) => line.geometry.coordinates)
        .filter((line) => line[0]![0] === line[1]![0])
        .map((line) => line[0]![0]),
    )
    expect(heavyLongitudes).toContain(0)
    for (const line of grid.lines.features.filter((candidate) => !candidate.properties.major)) {
      const longitudes = line.geometry.coordinates.map((position) => position[0]!)
      const crossesGreenwich = Math.min(...longitudes) < -1e-9 && Math.max(...longitudes) > 1e-9
      expect(crossesGreenwich).toBe(false)
    }
  })
})

describe('finer squares', () => {
  it.each<[number, SquareDigits]>([
    [8.5, 1],
    [11.5, 2],
    [14.5, 3],
  ])('zoom %f: the digits along the margins name the cells they sit in', (zoom, digits) => {
    const window = viewOf(-2.4, 54.1, zoom)
    const { labels } = mgrsGridSystem.buildGrid(window, zoom)
    const inView = labels.features.map(({ geometry, properties }) => {
      const [longitude, latitude] = geometry.coordinates as [number, number]
      expect(boundsContain(window, longitude, latitude)).toBe(true)
      const cell = mgrsReferenceForPosition(longitude, latitude, digits)
      const [, , easting, northing] = cell.split(' ')
      return { text: properties.reference, cell, easting, northing }
    })
    const margin = inView.filter(({ text }) => !text.startsWith('30U'))
    const columns = margin.filter(({ text, easting }) => text === easting)
    const rows = margin.filter(({ text, northing }) => text === northing)
    const corners = margin.filter(
      ({ text, easting, northing }) => text === `${easting} ${northing}`,
    )
    expect(corners).toHaveLength(1)
    // The cell where they cross has that one label, not its row's or column's too.
    expect(margin.filter(({ cell }) => cell === corners[0]!.cell)).toHaveLength(1)
    expect(columns.length).toBeGreaterThan(8)
    expect(rows.length).toBeGreaterThan(5)
    // Every label is one or the other (a cell like 5 5 matches both).
    for (const { text, easting, northing } of margin) {
      expect([easting, northing, `${easting} ${northing}`]).toContain(text)
    }
  })

  it('names the blocks the digits belong to, even zoomed right in', () => {
    expect(labelTexts(build(-0.72, 51.52, 11.5))).toContain('30U XC 5 1')
    expect(labelTexts(build(-0.72, 51.52, 14.5))).toContain('30U XC 58 10')
    expect(labelTexts(build(-0.72, 51.52, 19))).toContain('30U XC 58 10')
  })

  it('draws the edges of the level above heavier: one line in ten', () => {
    const { lines } = build(-2, 54, 11)
    const heavy = lines.features.filter((line) => line.properties.major)
    expect(heavy.length).toBeGreaterThanOrEqual(3)
    expect(heavy.length).toBeLessThan(lines.features.length / 5)
  })

  it('numbers each side of a zone edge in its own zone', () => {
    const texts = labelTexts(build(0, 52, 8.5))
    expect(texts).toContain('30U XC')
    expect(texts).toContain('31U CT')
  })

  it('numbers rows and columns either side of a latitude band edge', () => {
    // The band edge (56° N) runs above the row of easting digits.
    const { labels } = build(-3, 56, 9)
    const eastings = labels.features.filter(
      ({ geometry, properties }) =>
        /^\d$/.test(properties.reference) && geometry.coordinates[0]! > -2.9,
    )
    expect(eastings.length).toBeGreaterThan(3)
    expect(eastings.every((label) => label.geometry.coordinates[1]! < 56)).toBe(true)
  })
})

describe('mgrsGridSystem.cellPolygonForPosition', () => {
  const cellAt = (longitude: number, latitude: number, level: number) =>
    mgrsGridSystem.cellPolygonForPosition(longitude, latitude, level)!

  it.each<[number, number, string]>([
    [2, 100000, '30U XC'],
    [3, 10000, '30U XC 5 1'],
    [4, 1000, '30U XC 58 10'],
    [5, 100, '30U XC 581 101'],
  ])('level %i outlines the %i m square', (level, size, reference) => {
    const cell = cellAt(-0.72, 51.52, level)
    expect(cell.properties.reference).toBe(reference)
    const ring = cell.geometry.coordinates[0]!
    expect(ring[0]).toEqual(ring.at(-1))
    const latitudes = ring.map((position) => position[1]!)
    const height = (Math.max(...latitudes) - Math.min(...latitudes)) * 111250
    expect(height).toBeGreaterThan(size * 0.98)
    expect(height).toBeLessThan(size * 1.08)
  })

  it('cuts a square off at its zone’s edge', () => {
    const ring = cellAt(-0.0014, 51.4778, 2).geometry.coordinates[0]!
    expect(Math.max(...ring.map((position) => position[0]!))).toBeCloseTo(0, 9)
  })

  it('outlines the whole zone at the zone level', () => {
    const cell = cellAt(-0.72, 51.52, 1)
    expect(cell.properties.reference).toBe('30U')
    expect(cell.geometry.coordinates[0]).toEqual([
      [-6, 48],
      [0, 48],
      [0, 56],
      [-6, 56],
      [-6, 48],
    ])
  })

  it('outlines a polar zone as far as the map reaches, at any level', () => {
    const cell = cellAt(-10, 88, 4)
    expect(cell.properties.reference).toBe('Y')
    expect(cell.geometry.coordinates[0]).toEqual([
      [-180, 84],
      [0, 84],
      [0, 85.0511],
      [-180, 85.0511],
      [-180, 84],
    ])
  })
})

describe('mgrsGridSystem.referenceForPosition', () => {
  it('gives the operator’s reference to 10 m', () => {
    expect(mgrsGridSystem.referenceForPosition(-0.72, 51.52)).toBe('30U XC 5818 1011')
  })
})
