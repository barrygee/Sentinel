// The small scene builders: stars, atmosphere, the day/night material, the
// home marker and the UK detail patch.
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BackSide,
  Mesh,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Texture,
  TextureLoader,
} from 'three'
import { fakeRenderer } from '../testing/globeDoubles'
import { createAtmosphere } from './atmosphere'
import { createDayNightMaterial, createSunDirectionUniform } from './dayNightMaterial'
import { GLOBE_RADIUS, latLonToVector } from './geo'
import { GlobeProjector } from './globeProjector'
import { HomeMarker } from './homeMarker'
import { createStarField } from './starField'
import { createUkDetailPatch } from './ukDetailPatch'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('createStarField', () => {
  it('builds three layers on a far shell, faint and many to bright and few', () => {
    const layers = createStarField()
    expect(layers).toHaveLength(3)
    const counts = layers.map((layer) => layer.geometry.attributes.position!.count)
    expect(counts).toEqual([2400, 600, 110])
    const sizes = layers.map((layer) => (layer.material as PointsMaterial).size)
    expect(sizes).toEqual([1, 1.6, 2.2])
    for (const layer of layers) expect(layer).toBeInstanceOf(Points)
    const position = layers[2]!.geometry.attributes.position!
    expect(Math.hypot(position.getX(0), position.getY(0), position.getZ(0))).toBeCloseTo(8000, 0)
  })

  it('throws away random points outside the ball or too near its centre', () => {
    // Corner (outside), near-centre (unstable), then a good point, repeated.
    const draws = [1, 1, 1, 0.5, 0.5, 0.5, 1, 0.5, 0.5]
    let call = 0
    vi.spyOn(Math, 'random').mockImplementation(() => draws[call++ % draws.length]!)
    const layers = createStarField()
    const position = layers[0]!.geometry.attributes.position!
    expect(position.getX(0)).toBeCloseTo(8000)
    expect(position.getY(0)).toBeCloseTo(0)
  })
})

describe('createAtmosphere', () => {
  it('is a back-facing shell just outside the globe', () => {
    const atmosphere = createAtmosphere()
    const material = atmosphere.material as ShaderMaterial
    expect(material.side).toBe(BackSide)
    expect(material.depthWrite).toBe(false)
    expect(material.fragmentShader).toContain('gl_FragColor')
    atmosphere.geometry.computeBoundingSphere()
    expect(atmosphere.geometry.boundingSphere!.radius).toBeCloseTo(GLOBE_RADIUS * 1.022)
  })
})

describe('createDayNightMaterial', () => {
  it('shares the sun uniform it is given and holds the texture', () => {
    const sun = createSunDirectionUniform()
    expect(sun.value.toArray()).toEqual([1, 0, 0])
    const texture = new Texture()
    const material = createDayNightMaterial(texture, sun)
    expect(material.uniforms.sunDirection).toBe(sun)
    expect(material.uniforms.map!.value).toBe(texture)
  })

  it('washes the night side less on the NIGHT map style, whose land is near black', () => {
    const sun = createSunDirectionUniform()
    expect(createDayNightMaterial(null, sun).uniforms.nightWash!.value).toBe(0.62)
    document.documentElement.dataset.mapTheme = 'night'
    expect(createDayNightMaterial(null, sun).uniforms.nightWash!.value).toBe(0.35)
    delete document.documentElement.dataset.mapTheme
  })
})

describe('HomeMarker', () => {
  function projectorOver(lat: number, lon: number): GlobeProjector {
    const camera = new PerspectiveCamera(30, 1, 1, 9000)
    latLonToVector(lat, lon, 300, camera.position)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const projector = new GlobeProjector(camera)
    projector.width = 400
    projector.height = 400
    return projector
  }

  it('starts hidden, with no location', () => {
    const container = document.createElement('div')
    const marker = new HomeMarker(container)
    expect(marker.update(projectorOver(0, 0))).toBeNull()
    expect(container.querySelector('.globe-home-marker')!.classList).toContain(
      'globe-overlay--hidden',
    )
  })

  it('shows over a location on the near side and reports the box it takes', () => {
    const container = document.createElement('div')
    const marker = new HomeMarker(container)
    marker.setLocation({ lat: 0, lon: 0 })
    const box = marker.update(projectorOver(0, 0))
    expect(box).toEqual([180, 180, 220, 220].map((value) => expect.closeTo(value, 0)))
    const element = container.querySelector<HTMLElement>('.globe-home-marker')!
    expect(element.classList).not.toContain('globe-overlay--hidden')
    expect(element.style.transform).toMatch(/^translate\(/)
  })

  it('hides on the far side, and when the location is cleared', () => {
    const container = document.createElement('div')
    const marker = new HomeMarker(container)
    marker.setLocation({ lat: 0, lon: 180 })
    expect(marker.update(projectorOver(0, 0))).toBeNull()
    marker.setLocation({ lat: 0, lon: 0 })
    marker.setLocation(null)
    expect(marker.update(projectorOver(0, 0))).toBeNull()
  })

  it('removes its element on dispose', () => {
    const container = document.createElement('div')
    new HomeMarker(container).dispose()
    expect(container.children).toHaveLength(0)
  })
})

describe('createUkDetailPatch', () => {
  it('stays hidden until its image loads, then shows it', () => {
    let onLoad: ((texture: Texture<HTMLImageElement>) => void) | undefined
    vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((_url, loaded) => {
      onLoad = loaded
      return new Texture()
    })
    const patch = createUkDetailPatch(fakeRenderer(), createSunDirectionUniform())
    expect(patch).toBeInstanceOf(Mesh)
    expect(patch.visible).toBe(false)
    const texture = new Texture<HTMLImageElement>()
    onLoad!(texture)
    expect(patch.visible).toBe(true)
    expect(texture.anisotropy).toBe(8)
    expect((patch.material as ShaderMaterial).uniforms.map!.value).toBe(texture)
  })
})
