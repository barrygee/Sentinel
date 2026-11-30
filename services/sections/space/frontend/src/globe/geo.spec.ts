import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import {
  GLOBE_RADIUS,
  latLonToVector,
  sublunarPoint,
  subsolarPoint,
  vectorToLatLon,
  wrapLongitude,
} from './geo'

describe('latLonToVector', () => {
  it('puts the north pole straight up and the equator on the horizontal plane', () => {
    const pole = latLonToVector(90, 0)
    expect(pole.y).toBeCloseTo(GLOBE_RADIUS)
    expect(Math.hypot(pole.x, pole.z)).toBeCloseTo(0)
    expect(latLonToVector(0, 45).y).toBeCloseTo(0)
  })

  it('adds the height above the surface to the radius', () => {
    expect(latLonToVector(10, 20, 25).length()).toBeCloseTo(GLOBE_RADIUS + 25)
  })

  it('writes into the target it is given rather than allocating', () => {
    const target = new Vector3()
    const result = latLonToVector(1, 2, 0, target)
    expect(result).toBe(target)
    expect(target.length()).toBeCloseTo(GLOBE_RADIUS)
  })
})

describe('vectorToLatLon', () => {
  it.each([
    [51.5, -0.1],
    [-33.9, 151.2],
    [0, 179.5],
    [70, -120],
  ])('round-trips %s, %s', (lat, lon) => {
    const back = vectorToLatLon(latLonToVector(lat, lon, 40))
    expect(back.lat).toBeCloseTo(lat)
    expect(back.lon).toBeCloseTo(lon)
  })
})

describe('wrapLongitude', () => {
  it.each([
    [190, -170],
    [-190, 170],
    [540, -180],
    [45, 45],
  ])('brings %s into range as %s', (input, expected) => {
    expect(wrapLongitude(input)).toBeCloseTo(expected)
  })
})

describe('subsolarPoint', () => {
  it('puts the Sun over the Tropic of Cancer at the June solstice', () => {
    const sun = subsolarPoint(new Date('2026-06-21T12:00:00Z'))
    expect(sun.lat).toBeCloseTo(23.4, 0)
    // Around noon UTC the Sun is near the Greenwich meridian.
    expect(Math.abs(sun.lon)).toBeLessThan(5)
  })

  it('puts the Sun over the Tropic of Capricorn at the December solstice', () => {
    expect(subsolarPoint(new Date('2026-12-21T12:00:00Z')).lat).toBeCloseTo(-23.4, 0)
  })

  it('moves the Sun west by about 15 degrees an hour', () => {
    const noon = subsolarPoint(new Date('2026-03-20T12:00:00Z'))
    const later = subsolarPoint(new Date('2026-03-20T13:00:00Z'))
    expect(wrapLongitude(noon.lon - later.lon)).toBeCloseTo(15, 0)
  })
})

describe('sublunarPoint', () => {
  /** Degrees between the ground points under the Sun and the Moon at `iso`. */
  function sunMoonAngle(iso: string): number {
    const date = new Date(iso)
    const moon = sublunarPoint(date)
    const sun = subsolarPoint(date)
    return (
      (latLonToVector(moon.lat, moon.lon).angleTo(latLonToVector(sun.lat, sun.lon)) * 180) / Math.PI
    )
  }

  it('puts the Moon beside the Sun at a new moon (2026-01-18 19:52 UTC)', () => {
    // Never exactly on it: the Moon's orbit is tilted about 5° to the Sun's path.
    expect(sunMoonAngle('2026-01-18T19:52:00Z')).toBeLessThan(6)
  })

  it('puts the Moon opposite the Sun at a full moon (2026-01-03 10:03 UTC)', () => {
    expect(sunMoonAngle('2026-01-03T10:03:00Z')).toBeGreaterThan(174)
  })

  it('puts it about a quarter turn from the Sun at first quarter (2026-01-26 04:47 UTC)', () => {
    expect(sunMoonAngle('2026-01-26T04:47:00Z')).toBeGreaterThan(84)
    expect(sunMoonAngle('2026-01-26T04:47:00Z')).toBeLessThan(96)
  })

  it('has the January 2026 full moon near perigee and the new moon further out', () => {
    // That full moon was a "supermoon", about 362,000 km away.
    const full = sublunarPoint(new Date('2026-01-03T10:03:00Z')).distanceKm
    const fresh = sublunarPoint(new Date('2026-01-18T19:52:00Z')).distanceKm
    expect(full).toBeGreaterThan(356_000)
    expect(full).toBeLessThan(366_000)
    expect(fresh).toBeGreaterThan(390_000)
    expect(fresh).toBeLessThan(406_800)
  })

  it('stays within the Moon’s distance and declination limits over a month, reaching both extremes', () => {
    const start = Date.parse('2026-01-01T00:00:00Z')
    const samples = Array.from({ length: 30 * 24 }, (_, hour) =>
      sublunarPoint(new Date(start + hour * 3_600_000)),
    )
    const latitudes = samples.map((moon) => moon.lat)
    const distances = samples.map((moon) => moon.distanceKm)
    // 2026 is just past a major lunar standstill: the declination swings to about ±28°.
    expect(Math.max(...latitudes)).toBeLessThan(28.8)
    expect(Math.min(...latitudes)).toBeGreaterThan(-28.8)
    expect(Math.max(...latitudes)).toBeGreaterThan(26)
    expect(Math.min(...latitudes)).toBeLessThan(-26)
    expect(Math.min(...distances)).toBeGreaterThan(356_000)
    expect(Math.max(...distances)).toBeLessThan(407_000)
    for (const moon of samples) expect(moon.lon).toBeGreaterThanOrEqual(-180)
    for (const moon of samples) expect(moon.lon).toBeLessThanOrEqual(180)
  })

  it('crosses the sky westward a little slower than the Sun, about once every 24 h 50 min', () => {
    const before = sublunarPoint(new Date('2026-03-20T12:00:00Z'))
    const after = sublunarPoint(new Date('2026-03-20T13:00:00Z'))
    const westwardDegrees = wrapLongitude(before.lon - after.lon)
    expect(westwardDegrees).toBeGreaterThan(13.9)
    expect(westwardDegrees).toBeLessThan(14.9)
  })
})
