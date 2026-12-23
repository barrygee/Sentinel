import { describe, expect, it } from 'vitest'
import {
  buildGarsGrid,
  garsCellForPosition,
  garsGridSystem,
  garsReferenceForPosition,
  levelForZoom,
  type GarsGrid,
} from './gars'

/** The references written on a grid. */
const labelsOf = (grid: GarsGrid) =>
  grid.labels.features.map((feature) => feature.properties.reference)

/** The longitudes of a grid's meridians, or of its major ones only. */
const meridiansOf = (grid: GarsGrid, majorOnly = false) =>
  grid.lines.features
    .filter(
      ({ geometry, properties }) =>
        geometry.coordinates[0]![0] === geometry.coordinates[1]![0] &&
        (properties.major || !majorOnly),
    )
    .map(({ geometry }) => geometry.coordinates[0]![0])

describe('garsReferenceForPosition', () => {
  it.each([
    // Checked against GeographicLib's GARS class.
    ['Big Ben', -0.1246, 51.5007, '360MV48'],
    ['Edinburgh Castle', -3.1997, 55.9486, '354ND21'],
    ['Washington Monument', -77.0353, 38.8895, '206LT26'],
    ['Sydney Opera House', 151.2153, -33.8568, '663ES36'],
    ['Null Island', 0, 0, '361HN37'],
    ['the grid origin', -180, -90, '001AA37'],
  ])('spells %s to the keypad by default', (_place, longitude, latitude, expected) => {
    expect(garsReferenceForPosition(longitude, latitude)).toBe(expected)
  })

  it('spells each precision as a prefix of the next', () => {
    expect(garsReferenceForPosition(-0.1246, 51.5007, 1)).toBe('360MV')
    expect(garsReferenceForPosition(-0.1246, 51.5007, 2)).toBe('360MV4')
    expect(garsReferenceForPosition(-0.1246, 51.5007, 3)).toBe('360MV48')
  })

  it('numbers quadrants and keypads from the north-west, along each row', () => {
    // The middles of the 5′ areas of cell 361HN, from its north edge down.
    const rows = [5, 4, 3, 2, 1, 0].map((row) =>
      [0, 1, 2, 3, 4, 5].map((column) =>
        garsReferenceForPosition((column + 0.5) / 12, (row + 0.5) / 12).slice(5),
      ),
    )
    expect(rows).toEqual([
      ['11', '12', '13', '21', '22', '23'],
      ['14', '15', '16', '24', '25', '26'],
      ['17', '18', '19', '27', '28', '29'],
      ['31', '32', '33', '41', '42', '43'],
      ['34', '35', '36', '44', '45', '46'],
      ['37', '38', '39', '47', '48', '49'],
    ])
  })

  it('leaves I and O out of the latitude letters', () => {
    const bands = Array.from({ length: 360 }, (_, band) =>
      garsReferenceForPosition(0, band / 2 - 89.75, 1).slice(3),
    )
    expect(new Set(bands).size).toBe(360)
    expect(bands[0]).toBe('AA')
    expect(bands[359]).toBe('QZ')
    expect(bands.join('')).not.toMatch(/[IO]/)
  })

  it('keeps the north pole inside the grid, and wraps past 180° E', () => {
    expect(garsReferenceForPosition(179.99, 90)).toBe('720QZ23')
    expect(garsReferenceForPosition(180, 0, 1)).toBe('001HN')
    expect(garsReferenceForPosition(-0.1246 + 360, 51.5007)).toBe('360MV48')
  })

  it.each([
    [Number.NaN, 0],
    [0, Number.POSITIVE_INFINITY],
  ])('refuses a non-finite position (%s, %s)', (longitude, latitude) => {
    expect(() => garsReferenceForPosition(longitude, latitude)).toThrow(RangeError)
  })
})

describe('levelForZoom', () => {
  it.each([
    [0, 1],
    [5.99, 1],
    [6, 2],
    [7.99, 2],
    [8, 3],
    [9.99, 3],
    [10, 4],
    [22, 4],
  ])('draws zoom %s at level %s', (zoom, level) => {
    expect(levelForZoom(zoom)).toBe(level)
  })
})

describe('buildGarsGrid', () => {
  it.each([
    [2, ['360MV'], [-0.5, 0]],
    [3, ['360MV3', '360MV1', '360MV4', '360MV2'], [-0.5, -0.25, 0]],
  ] as const)('labels each area in view at level %s', (level, labels, meridians) => {
    const grid = buildGarsGrid({ west: -0.45, south: 51.55, east: -0.05, north: 51.95 }, level)
    expect(grid.level).toBe(level)
    expect(labelsOf(grid)).toEqual(labels)
    expect(meridiansOf(grid)).toEqual(meridians)
  })

  it('draws the edges of the level above as major', () => {
    const window = { west: -1.01, south: 51.6, east: 0.01, north: 51.9 }
    expect(meridiansOf(buildGarsGrid(window, 4), true)).toEqual([-1, -0.75, -0.5, -0.25, 0])
    expect(meridiansOf(buildGarsGrid(window, 3), true)).toEqual([-1, -0.5, 0])
    expect(meridiansOf(buildGarsGrid(window, 2), true)).toEqual([0])
  })

  it('draws every tenth band line when zoomed out, labelled where they cross', () => {
    const grid = buildGarsGrid({ west: -4, south: 51, east: 4, north: 54 }, 1)
    expect(meridiansOf(grid)).toEqual([-5, 0, 5])
    expect(grid.lines.features.every((feature) => feature.properties.major)).toBe(true)
    // The bands that start at each crossing, so its 30′ cell to the north-east.
    expect(labelsOf(grid)).toEqual(['351MS', '361MS'])
    expect(grid.labels.features[1]!.geometry.coordinates).toEqual([0, 50])
  })

  it('drops to a coarser level rather than build an overcrowded view', () => {
    expect(buildGarsGrid({ west: -11, south: 49, east: 3, north: 61 }, 4).level).toBe(2)
    expect(buildGarsGrid({ west: -180, south: -85, east: 180, north: 85 }, 4).level).toBe(1)
  })

  it('draws the world once, inside the Mercator limit', () => {
    const grid = buildGarsGrid({ west: -400, south: -90, east: 400, north: 90 }, 1)
    expect(new Set(labelsOf(grid)).size).toBe(grid.labels.features.length)
    const latitudes = [...grid.lines.features, ...grid.labels.features].flatMap(({ geometry }) =>
      geometry.type === 'Point'
        ? [geometry.coordinates[1]!]
        : geometry.coordinates.map(([, latitude]) => latitude!),
    )
    expect(Math.max(...latitudes.map(Math.abs))).toBe(85.0511)
  })

  it('draws nothing for an empty window', () => {
    const grid = buildGarsGrid({ west: 2, south: 51, east: 2, north: 52 }, 2)
    expect(grid.lines.features).toEqual([])
    expect(grid.labels.features).toEqual([])
  })
})

describe('garsCellForPosition', () => {
  it.each([
    [1, '351MS', -5, 50, 0, 55],
    [2, '360MV', -0.5, 51.5, 0, 52],
    [3, '360MV4', -0.25, 51.5, 0, 51.75],
    [4, '360MV48', -1 / 6, 51.5, -1 / 12, 51.5 + 1 / 12],
  ] as const)(
    'outlines the square drawn at level %s',
    (level, reference, west, south, east, north) => {
      const cell = garsCellForPosition(-0.1246, 51.5007, level)
      const ring = cell.geometry.coordinates[0]!
      expect(cell.properties.reference).toBe(reference)
      expect(ring[4]).toEqual(ring[0])
      expect(ring[0]![0]).toBeCloseTo(west)
      expect(ring[0]![1]).toBeCloseTo(south)
      expect(ring[2]![0]).toBeCloseTo(east)
      expect(ring[2]![1]).toBeCloseTo(north)
    },
  )

  it('keeps a polar cell within the Mercator limit', () => {
    const latitudesAt = (latitude: number) =>
      garsCellForPosition(0, latitude, 1).geometry.coordinates[0]!.map((corner) => corner[1]!)
    expect(Math.max(...latitudesAt(84))).toBe(85)
    expect(Math.max(...latitudesAt(90))).toBe(85.0511)
    expect(Math.min(...latitudesAt(-90))).toBe(-85.0511)
  })
})

describe('garsGridSystem', () => {
  it('draws the level for the zoom, and outlines a cell at the level drawn', () => {
    const grid = garsGridSystem.buildGrid({ west: -0.2, south: 51.4, east: 0, north: 51.6 }, 10)
    expect(grid.level).toBe(4)
    expect(
      garsGridSystem.cellPolygonForPosition(-0.1246, 51.5007, grid.level)?.properties.reference,
    ).toBe('360MV48')
    expect(garsGridSystem.referenceForPosition(-0.1246, 51.5007)).toBe('360MV48')
  })

  it('covers the whole world, so it carries no coverage note', () => {
    expect(garsGridSystem.coverageNote).toBeUndefined()
  })
})
