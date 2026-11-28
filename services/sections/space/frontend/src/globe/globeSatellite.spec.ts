import { describe, expect, it } from 'vitest'
import {
  altitudeToHeight,
  EARTH_RADIUS_KM,
  placeAt,
  toGlobeSatellite,
  type SatelliteDocument,
} from './globeSatellite'

function orbit(track: string, coordinates: number[][], extra: Record<string, unknown> = {}) {
  return {
    type: 'Feature' as const,
    geometry: { type: 'LineString' as const, coordinates },
    properties: { track, ...extra },
  }
}

function document(features: GeoJSON.Feature[], altKm = 400): SatelliteDocument {
  return {
    position: { lon: 1, lat: 2, alt_km: altKm, velocity_kms: 7.66 },
    ground_track: { type: 'FeatureCollection', features },
  }
}

describe('toGlobeSatellite', () => {
  it('copies the position and reads each orbit with its altitude', () => {
    const satellite = toGlobeSatellite(
      '25544',
      'ISS',
      document([
        orbit('orbit0', [
          [0, 0, 410],
          [1, 1, 411],
        ]),
        orbit('orbit1', [
          [1, 2, 400],
          [2, 3, 401],
        ]),
      ]),
      true,
      1000,
    )
    expect(satellite).toMatchObject({
      noradId: '25544',
      name: 'ISS',
      lat: 2,
      lon: 1,
      altKm: 400,
      velocityKms: 7.66,
      active: true,
    })
    expect(satellite.orbits).toEqual([
      {
        index: 0,
        points: [
          [0, 0, 410],
          [1, 1, 411],
        ],
      },
      {
        index: 1,
        points: [
          [1, 2, 400],
          [2, 3, 401],
        ],
      },
    ])
  })

  it('gives a point with no altitude (an older backend) the satellite’s own', () => {
    const satellite = toGlobeSatellite(
      '1',
      'A',
      document([
        orbit('orbit2', [
          [5, 6],
          [7, 8],
        ]),
      ]),
      false,
      0,
    )
    expect(satellite.orbits[0]!.points).toEqual([
      [5, 6, 400],
      [7, 8, 400],
    ])
  })

  it('fills in a missing coordinate with zero', () => {
    const satellite = toGlobeSatellite(
      '1',
      'A',
      document([orbit('orbit2', [[], [7, 8, 1]])]),
      false,
      0,
    )
    expect(satellite.orbits[0]!.points[0]).toEqual([0, 0, 400])
  })

  it('skips features that are not orbit lines', () => {
    const point: GeoJSON.Feature = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [0, 0] },
      properties: { track: 'orbit1' },
    }
    const nameless: GeoJSON.Feature = {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: [] },
      properties: null,
    }
    const satellite = toGlobeSatellite(
      '1',
      'A',
      document([point, nameless, orbit('footprint', [[0, 0]]), orbit('orbit12', [[0, 0]])]),
      false,
      0,
    )
    expect(satellite.orbits).toEqual([])
    expect(satellite.path).toBeNull()
  })

  it('times its path from the step the backend sends', () => {
    const satellite = toGlobeSatellite(
      '1',
      'A',
      document([
        orbit(
          'orbit1',
          [
            [0, 0, 400],
            [1, 0, 400],
          ],
          { step_s: 15.5 },
        ),
      ]),
      false,
      2000,
    )
    expect(satellite.path).toEqual({
      points: [
        [0, 0, 400],
        [1, 0, 400],
      ],
      stepSeconds: 15.5,
      startMs: 2000,
    })
  })

  it('estimates the step from a circular orbit when the backend sends none', () => {
    const points = Array.from({ length: 361 }, (_, index) => [index, 0, 400])
    const satellite = toGlobeSatellite('1', 'A', document([orbit('orbit1', points)]), false, 0)
    const period = (2 * Math.PI * (EARTH_RADIUS_KM + 400)) / 7.66
    expect(satellite.path!.stepSeconds).toBeCloseTo(period / 360)
  })

  it.each([0, -1, '15'])('ignores a step of %j', (step) => {
    const satellite = toGlobeSatellite(
      '1',
      'A',
      document([
        orbit(
          'orbit1',
          [
            [0, 0, 400],
            [1, 0, 400],
          ],
          { step_s: step },
        ),
      ]),
      false,
      0,
    )
    expect(satellite.path!.stepSeconds).not.toBe(step)
    expect(satellite.path!.stepSeconds).toBeGreaterThan(0)
  })

  it('has no path for an orbit of a single point', () => {
    const satellite = toGlobeSatellite(
      '1',
      'A',
      document([orbit('orbit1', [[0, 0, 400]])]),
      false,
      0,
    )
    expect(satellite.path).toBeNull()
  })

  it('survives a speed of zero when estimating the step', () => {
    const doc = document([
      orbit('orbit1', [
        [0, 0, 400],
        [1, 0, 400],
      ]),
    ])
    doc.position.velocity_kms = 0
    const satellite = toGlobeSatellite('1', 'A', doc, false, 0)
    expect(Number.isFinite(satellite.path!.stepSeconds)).toBe(true)
  })
})

describe('placeAt', () => {
  const satellite = toGlobeSatellite(
    '1',
    'A',
    document([
      orbit(
        'orbit1',
        [
          [0, 0, 400],
          [10, 2, 420],
          [20, 4, 440],
        ],
        { step_s: 10 },
      ),
    ]),
    false,
    1000,
  )

  it('is the first point at the moment of the reply', () => {
    expect(placeAt(satellite, 1000)).toEqual({ lon: 0, lat: 0, altKm: 400 })
  })

  it('blends between the points either side', () => {
    expect(placeAt(satellite, 1000 + 15_000)).toEqual({ lon: 15, lat: 3, altKm: 430 })
  })

  it('stays at the last point past the end of the path, and the first before it', () => {
    expect(placeAt(satellite, 1000 + 999_000)).toEqual({ lon: 20, lat: 4, altKm: 440 })
    expect(placeAt(satellite, 0)).toEqual({ lon: 0, lat: 0, altKm: 400 })
  })

  it('is where the reply put it when there is no path', () => {
    const still = toGlobeSatellite('1', 'A', document([]), false, 0)
    expect(placeAt(still, 99_000)).toEqual({ lat: 2, lon: 1, altKm: 400 })
  })
})

describe('altitudeToHeight', () => {
  it('scales an altitude against the Earth’s radius, never below the surface', () => {
    expect(altitudeToHeight(EARTH_RADIUS_KM, 100)).toBe(100)
    expect(altitudeToHeight(-50, 100)).toBe(0)
  })
})
