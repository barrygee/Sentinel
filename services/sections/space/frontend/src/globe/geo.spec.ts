import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { GLOBE_RADIUS, latLonToVector, subsolarPoint, vectorToLatLon, wrapLongitude } from './geo'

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
