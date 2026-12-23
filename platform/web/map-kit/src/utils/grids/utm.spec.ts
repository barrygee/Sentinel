import { describe, expect, it } from 'vitest'
import { GRID_ZONES, projectToUtm, unprojectFromUtm } from './utm'

/** Eastings and northings from PROJ 9 (`+proj=utm +algo=poder_engsager`), metres. */
const PROJ_POSITIONS = [
  {
    place: 'Greenwich',
    longitude: -0.0014,
    latitude: 51.4778,
    zone: 30,
    easting: 708220.8931,
    northing: 5707224.8271,
  },
  {
    place: 'the Eiffel Tower',
    longitude: 2.2945,
    latitude: 48.8584,
    zone: 31,
    easting: 448252.0014,
    northing: 5411954.9099,
  },
  {
    place: 'the Statue of Liberty',
    longitude: -74.0445,
    latitude: 40.6892,
    zone: 18,
    easting: 580735.8707,
    northing: 4504695.1652,
  },
  {
    place: 'the Sydney Opera House',
    longitude: 151.2153,
    latitude: -33.8568,
    zone: 56,
    easting: 334900.5697,
    northing: -3747711.2471,
  },
  {
    place: 'Bergen (32V)',
    longitude: 5.32,
    latitude: 60.39,
    zone: 32,
    easting: 297230.2202,
    northing: 6700510.1753,
  },
  {
    place: 'Longyearbyen (33X)',
    longitude: 15.63,
    latitude: 78.22,
    zone: 33,
    easting: 514357.7435,
    northing: 8682999.1691,
  },
  {
    place: 'Quito',
    longitude: -78.51,
    latitude: -0.21,
    zone: 17,
    easting: 777160.6527,
    northing: -23233.395,
  },
]

/** The [west, east] edges of a zone in a band, or undefined when it doesn't exist. */
function edges(name: string): [number, number] | undefined {
  const found = GRID_ZONES.find(({ zone, band }) => `${zone}${band}` === name)
  return found && [found.bounds.west, found.bounds.east]
}

describe('UTM projection', () => {
  it.each(PROJ_POSITIONS)(
    '$place: agrees with PROJ to under a millimetre',
    ({ longitude, latitude, zone, easting, northing }) => {
      const point = projectToUtm(longitude, latitude, zone)
      expect(Math.abs(point.easting - easting)).toBeLessThan(0.001)
      expect(Math.abs(point.northing - northing)).toBeLessThan(0.001)
    },
  )

  it.each(PROJ_POSITIONS)(
    '$place: converts back to where it came from',
    ({ longitude, latitude, zone, easting, northing }) => {
      const position = unprojectFromUtm(easting, northing, zone)
      expect(position[0]).toBeCloseTo(longitude, 8)
      expect(position[1]).toBeCloseTo(latitude, 8)
    },
  )
})

describe('GRID_ZONES', () => {
  it('makes ordinary zones 6° by 8°, and band X 12° high', () => {
    expect(GRID_ZONES.find(({ zone, band }) => zone === 30 && band === 'U')?.bounds).toEqual({
      west: -6,
      south: 48,
      east: 0,
      north: 56,
    })
    expect(GRID_ZONES.find(({ zone, band }) => zone === 1 && band === 'X')?.bounds).toEqual({
      west: -180,
      south: 72,
      east: -174,
      north: 84,
    })
  })

  it('widens 32V over Norway, and leaves out the even zones around Svalbard', () => {
    expect(edges('31V')).toEqual([0, 3])
    expect(edges('32V')).toEqual([3, 12])
    expect(edges('31X')).toEqual([0, 9])
    expect(edges('33X')).toEqual([9, 21])
    expect(edges('35X')).toEqual([21, 33])
    expect(edges('37X')).toEqual([33, 42])
    for (const missing of ['32X', '34X', '36X']) expect(edges(missing)).toBeUndefined()
  })

  it('covers 80° S to 84° N with no gap or overlap', () => {
    for (let latitude = -79.5; latitude < 84; latitude += 1) {
      for (let longitude = -179.5; longitude < 180; longitude += 1) {
        const holding = GRID_ZONES.filter(
          ({ bounds }) =>
            longitude > bounds.west &&
            longitude < bounds.east &&
            latitude > bounds.south &&
            latitude < bounds.north,
        )
        if (holding.length !== 1)
          expect.fail(`${holding.length} zones at ${longitude}, ${latitude}`)
      }
    }
  })
})
