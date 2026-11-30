// The Moon mesh: true size, lit by the shared sun, placed at its real position.
import { describe, expect, it } from 'vitest'
import { Mesh, ShaderMaterial, SphereGeometry } from 'three'
import { createSunDirectionUniform } from './dayNightMaterial'
import { GLOBE_RADIUS, sublunarPoint, vectorToLatLon, wrapLongitude } from './geo'
import { EARTH_RADIUS_KM } from './globeSatellite'
import { createMoon, placeMoon } from './moon'

describe('createMoon', () => {
  it('is a sphere at the Moon’s true size in globe units', () => {
    const moon = createMoon(createSunDirectionUniform())
    expect(moon).toBeInstanceOf(Mesh)
    const geometry = moon.geometry as SphereGeometry
    // 1737.4 km against Earth's 6371 km: about 27.3 units on a 100-unit globe.
    expect(geometry.parameters.radius).toBeCloseTo((1737.4 / EARTH_RADIUS_KM) * GLOBE_RADIUS, 6)
    expect(geometry.parameters.radius).toBeCloseTo(27.27, 2)
  })

  it('is lit by the very sun uniform Earth shares, so it shows the real phase', () => {
    const sun = createSunDirectionUniform()
    const material = createMoon(sun).material as ShaderMaterial
    expect(material.uniforms.sunDirection).toBe(sun)
    expect(material.fragmentShader).toContain('dot(normalize(vNormalDirection), sunDirection)')
  })
})

describe('placeMoon', () => {
  it('puts the Moon over its sublunar point at its real distance, scaled like the satellites', () => {
    const date = new Date('2026-01-03T10:03:00Z')
    const expected = sublunarPoint(date)
    const moon = createMoon(createSunDirectionUniform())
    placeMoon(moon, date)
    expect(moon.position.length()).toBeCloseTo(
      (expected.distanceKm / EARTH_RADIUS_KM) * GLOBE_RADIUS,
      3,
    )
    // About 57 globe radii out: a supermoon.
    expect(moon.position.length()).toBeGreaterThan(5600)
    expect(moon.position.length()).toBeLessThan(5750)
    const under = vectorToLatLon(moon.position)
    expect(under.lat).toBeCloseTo(expected.lat, 6)
    expect(wrapLongitude(under.lon - expected.lon)).toBeCloseTo(0, 6)
  })

  it('moves the same mesh as time passes, never replacing its position vector', () => {
    const moon = createMoon(createSunDirectionUniform())
    const position = moon.position
    placeMoon(moon, new Date('2026-01-03T10:03:00Z'))
    const first = position.clone()
    placeMoon(moon, new Date('2026-01-03T16:03:00Z'))
    expect(moon.position).toBe(position)
    // Six hours later it is about 87° further west (360° per 24 h 50 min).
    const westward = wrapLongitude(vectorToLatLon(first).lon - vectorToLatLon(position).lon)
    expect(westward).toBeGreaterThan(84)
    expect(westward).toBeLessThan(90)
  })
})
