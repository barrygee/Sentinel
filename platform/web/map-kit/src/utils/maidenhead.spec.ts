import { describe, expect, it } from 'vitest'
import {
  buildMaidenheadGrid,
  cellPolygonForPosition,
  locatorForPosition,
  precisionForZoom,
} from './maidenhead'

describe('locatorForPosition', () => {
  it.each([
    // Reference points with well-known locators.
    ['Maidenhead town', -0.72, 51.52, 'IO91pm'],
    ['New York City Hall', -74.006, 40.7128, 'FN20xr'],
    ['Sydney', 151.2093, -33.8688, 'QF56od'],
    ['Null Island', 0, 0, 'JJ00aa'],
    ['the grid origin', -180, -90, 'AA00aa'],
  ])('spells %s as the six-character subsquare by default', (_place, lon, lat, expected) => {
    expect(locatorForPosition(lon, lat)).toBe(expected)
  })

  it('spells each precision as a prefix of the next', () => {
    expect(locatorForPosition(-0.72, 51.52, 1)).toBe('IO')
    expect(locatorForPosition(-0.72, 51.52, 2)).toBe('IO91')
    expect(locatorForPosition(-0.72, 51.52, 3)).toBe('IO91pm')
    expect(locatorForPosition(-0.72, 51.52, 4)).toBe('IO91pm34')
  })

  it('puts a position exactly on a boundary in the cell to its north-east', () => {
    // 0° longitude is the I/J field edge; 51° latitude a square edge.
    expect(locatorForPosition(0, 51, 2)).toBe('JO01')
    expect(locatorForPosition(-1e-9, 51 - 1e-9, 2)).toBe('IO90')
  })

  it('keeps the north pole and the eastern edge inside the grid', () => {
    // 90° N is the top edge of field R, never a 19th row ('S').
    expect(locatorForPosition(10, 90)).toBe('JR59ax')
    // 180° E is the same meridian as 180° W.
    expect(locatorForPosition(180, 0, 1)).toBe('AJ')
  })

  it('wraps longitudes outside ±180° and clamps latitudes outside ±90°', () => {
    expect(locatorForPosition(-0.72 + 360, 51.52)).toBe('IO91pm')
    expect(locatorForPosition(-0.72 - 720, 51.52)).toBe('IO91pm')
    expect(locatorForPosition(0, -95, 1)).toBe('JA')
  })

  it.each([
    [Number.NaN, 0],
    [0, Number.POSITIVE_INFINITY],
  ])('refuses a non-finite position (%s, %s)', (lon, lat) => {
    expect(() => locatorForPosition(lon, lat)).toThrow(RangeError)
  })
})

describe('precisionForZoom', () => {
  it.each([
    [0, 1],
    [4.99, 1],
    [5, 2],
    [9.99, 2],
    [10, 3],
    [13.99, 3],
    [14, 4],
    [22, 4],
  ])('draws zoom %s at precision %s', (zoom, precision) => {
    expect(precisionForZoom(zoom)).toBe(precision)
  })
})

describe('buildMaidenheadGrid', () => {
  it('draws one label per square in view, spelt by its centre', () => {
    // Exactly two squares wide and one tall: IO91 and JO01.
    const grid = buildMaidenheadGrid({ west: -2, south: 51, east: 2, north: 52 }, 2)
    expect(grid.precision).toBe(2)
    expect(grid.labels.features.map((feature) => feature.properties.locator)).toEqual([
      'IO91',
      'JO01',
    ])
    expect(grid.labels.features[0]!.geometry.coordinates).toEqual([-1, 51.5])
  })

  it('draws every cell edge across the view, including a partial cell at each side', () => {
    // A window inside one square still needs that square's four edges.
    const grid = buildMaidenheadGrid({ west: -1.5, south: 51.2, east: -0.5, north: 51.8 }, 2)
    const meridians = grid.lines.features.filter(
      (feature) => feature.geometry.coordinates[0]![0] === feature.geometry.coordinates[1]![0],
    )
    const parallels = grid.lines.features.filter(
      (feature) => feature.geometry.coordinates[0]![1] === feature.geometry.coordinates[1]![1],
    )
    expect(meridians.map((feature) => feature.geometry.coordinates[0]![0])).toEqual([-2, 0])
    expect(parallels.map((feature) => feature.geometry.coordinates[0]![1])).toEqual([51, 52])
    expect(grid.labels.features.map((feature) => feature.properties.locator)).toEqual(['IO91'])
  })

  it('marks the edges that are also a boundary of the level above as major', () => {
    // Squares from 4° W to 4° E: only 0° is also a field edge (fields are 20° wide);
    // only 50° N is a field edge among the parallels 50–52° N.
    const grid = buildMaidenheadGrid({ west: -4, south: 50, east: 4, north: 52 }, 2)
    const majorMeridians = grid.lines.features
      .filter(
        (feature) =>
          feature.properties.major &&
          feature.geometry.coordinates[0]![0] === feature.geometry.coordinates[1]![0],
      )
      .map((feature) => feature.geometry.coordinates[0]![0])
    const majorParallels = grid.lines.features
      .filter(
        (feature) =>
          feature.properties.major &&
          feature.geometry.coordinates[0]![1] === feature.geometry.coordinates[1]![1],
      )
      .map((feature) => feature.geometry.coordinates[0]![1])
    expect(majorMeridians).toEqual([0])
    expect(majorParallels).toEqual([50])
  })

  it('marks every field edge major, there being no level above it', () => {
    const grid = buildMaidenheadGrid({ west: -20, south: 40, east: 20, north: 60 }, 1)
    expect(grid.lines.features.length).toBeGreaterThan(0)
    expect(grid.lines.features.every((feature) => feature.properties.major)).toBe(true)
  })

  it('spells subsquare and extended labels in full', () => {
    const subsquares = buildMaidenheadGrid(
      { west: -0.75, south: 51.5, east: -0.7, north: 51.52 },
      3,
    )
    expect(subsquares.labels.features.map((feature) => feature.properties.locator)).toContain(
      'IO91pm',
    )
    const extended = buildMaidenheadGrid(
      { west: -0.72, south: 51.52, east: -0.715, north: 51.523 },
      4,
    )
    expect(extended.precision).toBe(4)
    expect(extended.labels.features.map((feature) => feature.properties.locator)).toContain(
      'IO91pm34',
    )
  })

  it('drops to a coarser level rather than build an overcrowded view', () => {
    // The whole UK at subsquare precision would be ~40,000 cells.
    const grid = buildMaidenheadGrid({ west: -11, south: 49, east: 3, north: 61 }, 3)
    expect(grid.precision).toBe(2)
    expect(grid.labels.features[0]!.properties.locator).toMatch(/^[A-R]{2}\d{2}$/)
  })

  it('never drops below fields however wide the view', () => {
    const grid = buildMaidenheadGrid({ west: -180, south: -85, east: 180, north: 85 }, 4)
    expect(grid.precision).toBe(1)
  })

  it('draws the world once when the view wraps the antimeridian', () => {
    const grid = buildMaidenheadGrid({ west: -400, south: -90, east: 400, north: 90 }, 1)
    const locators = grid.labels.features.map((feature) => feature.properties.locator)
    expect(new Set(locators).size).toBe(locators.length)
    // All 18 × 18 fields: even the polar rows centre on ±85°, just inside the
    // Mercator limit.
    expect(locators).toHaveLength(18 * 18)
    for (const feature of grid.lines.features) {
      for (const [longitude, latitude] of feature.geometry.coordinates) {
        expect(Math.abs(longitude!)).toBeLessThanOrEqual(180)
        expect(Math.abs(latitude!)).toBeLessThanOrEqual(85.0511)
      }
    }
  })

  it('skips labels for cells centred past the Mercator limit', () => {
    // The 85–86° N row of squares centres at 85.5°, off the map's top edge.
    const grid = buildMaidenheadGrid({ west: 0, south: 84, east: 2, north: 85.0511 }, 2)
    const latitudes = grid.labels.features.map((feature) => feature.geometry.coordinates[1])
    expect(latitudes).toEqual([84.5])
  })

  it('draws nothing for an empty window', () => {
    const grid = buildMaidenheadGrid({ west: 2, south: 51, east: 2, north: 52 }, 2)
    expect(grid.lines.features).toEqual([])
    expect(grid.labels.features).toEqual([])
  })
})

describe('cellPolygonForPosition', () => {
  it('outlines the square holding a position as a closed ring', () => {
    const cell = cellPolygonForPosition(-0.72, 51.52, 2)
    expect(cell.properties.locator).toBe('IO91')
    expect(cell.geometry.coordinates).toEqual([
      [
        [-2, 51],
        [0, 51],
        [0, 52],
        [-2, 52],
        [-2, 51],
      ],
    ])
  })

  it('outlines the subsquare at subsquare precision', () => {
    const cell = cellPolygonForPosition(-0.72, 51.52, 3)
    const [southWest, , northEast] = cell.geometry.coordinates[0]!
    expect(cell.properties.locator).toBe('IO91pm')
    expect(northEast![0]! - southWest![0]!).toBeCloseTo(2 / 24)
    expect(northEast![1]! - southWest![1]!).toBeCloseTo(1 / 24)
    expect(southWest![0]!).toBeLessThanOrEqual(-0.72)
    expect(northEast![1]!).toBeGreaterThan(51.52)
  })

  it('keeps a polar cell within the Mercator limit', () => {
    const north = cellPolygonForPosition(0, 89, 1).geometry.coordinates[0]!
    const south = cellPolygonForPosition(0, -89, 1).geometry.coordinates[0]!
    expect(Math.max(...north.map(([, latitude]) => latitude!))).toBeCloseTo(85.0511)
    expect(Math.min(...south.map(([, latitude]) => latitude!))).toBeCloseTo(-85.0511)
  })
})
