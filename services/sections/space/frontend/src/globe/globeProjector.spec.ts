import { beforeEach, describe, expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { GLOBE_RADIUS, latLonToVector } from './geo'
import { GlobeProjector } from './globeProjector'

/** A camera over lat 0, lon 0, `distance` from the centre, looking at it. */
function cameraOver(distance: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(30, 1, 1, 9000)
  latLonToVector(0, 0, distance - GLOBE_RADIUS, camera.position)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

describe('GlobeProjector', () => {
  let projector: GlobeProjector

  beforeEach(() => {
    projector = new GlobeProjector(cameraOver(400))
    projector.width = 800
    projector.height = 600
  })

  it('puts the point under the camera in the middle of the canvas', () => {
    const point = projector.toScreen(latLonToVector(0, 0))
    expect(point.x).toBeCloseTo(400)
    expect(point.y).toBeCloseTo(300)
    expect(point.depth).toBeLessThan(1)
  })

  it('puts a point further north higher up the canvas', () => {
    expect(projector.toScreen(latLonToVector(10, 0)).y).toBeLessThan(300)
  })

  it('sees the near side and not the far side', () => {
    expect(projector.isFacing(latLonToVector(0, 0))).toBe(true)
    expect(projector.isFacing(latLonToVector(0, 180))).toBe(false)
  })

  it('sees a point whose line of sight misses the globe', () => {
    // High above the far side, but off to one side of the globe.
    expect(projector.isFacing(new Vector3(0, 400, 0))).toBe(true)
  })

  it('sees a point between the camera and the globe', () => {
    expect(projector.isFacing(latLonToVector(0, 0, 200))).toBe(true)
  })

  it('measures how far inside the horizon a point lies', () => {
    expect(projector.insideHorizon(latLonToVector(0, 0))).toBeCloseTo(1)
    expect(projector.insideHorizon(latLonToVector(0, 180))).toBeLessThan(0)
  })

  it('finds the latitude and longitude under a pixel', () => {
    const centre = projector.latLonAt(400, 300)
    expect(centre?.lat).toBeCloseTo(0)
    expect(centre?.lon).toBeCloseTo(0)
  })

  it('finds nothing under a pixel of empty space', () => {
    expect(projector.latLonAt(0, 0)).toBeNull()
  })
})
