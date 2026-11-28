import { describe, expect, it } from 'vitest'
import { PerspectiveCamera } from 'three'
import {
  CameraController,
  fitDistance,
  MAX_DISTANCE,
  MIN_DISTANCE,
  ZOOM_STEP,
} from './cameraController'
import { vectorToLatLon } from './geo'

const HOME = { lat: 50, lon: 0, distance: 300 }

function controller(reducedMotion = false): CameraController {
  return new CameraController(new PerspectiveCamera(30, 1, 1, 9000), { ...HOME }, reducedMotion)
}

/** Runs frames of `seconds` each until the camera stops (or a frame cap). */
function settle(camera: CameraController, seconds = 1 / 60, maxFrames = 2000): number {
  let frames = 0
  while (camera.isMoving() && frames < maxFrames) {
    camera.update(seconds, false)
    frames++
  }
  return frames
}

describe('fitDistance', () => {
  it('backs off further for a tall, narrow view than for a square one', () => {
    expect(fitDistance(400, 800, 30)).toBeGreaterThan(fitDistance(800, 800, 30))
  })

  it('stays within the zoom limits', () => {
    expect(fitDistance(1, 10000, 30)).toBe(MAX_DISTANCE)
    expect(fitDistance(1000, 1000, 30, 50)).toBe(MIN_DISTANCE)
  })
})

describe('CameraController', () => {
  it('starts still, at home, and places the camera over it', () => {
    const camera = controller()
    expect(camera.isMoving()).toBe(false)
    expect(camera.isSettled()).toBe(true)
    camera.update(1 / 60, false)
    const over = vectorToLatLon(
      (camera as unknown as { camera: PerspectiveCamera }).camera.position,
    )
    expect(over.lat).toBeCloseTo(50)
  })

  describe('setHome', () => {
    it('moves the camera to a new home until the viewer takes over', () => {
      const camera = controller()
      camera.setHome({ lat: 10, lon: 20, distance: 250 })
      expect(camera.goal).toEqual({ lat: 10, lon: 20, distance: 250 })
      camera.takeControl()
      camera.setHome({ lat: -10, lon: -20, distance: 260 })
      expect(camera.goal).toEqual({ lat: 10, lon: 20, distance: 250 })
    })

    it('keeps the longitude when only the distance changes (a resize)', () => {
      const camera = controller()
      camera.goal.lon = 33
      camera.setHome({ ...HOME, distance: 280 })
      expect(camera.goal.lon).toBe(33)
      expect(camera.goal.distance).toBe(280)
    })
  })

  it('jumps straight to its goal', () => {
    const camera = controller()
    camera.goal.lat = 10
    camera.jumpToGoal()
    expect(camera.view.lat).toBe(10)
  })

  describe('zoomBy', () => {
    it('zooms within the limits', () => {
      const camera = controller()
      camera.zoomBy(0.0001)
      expect(camera.goal.distance).toBe(MIN_DISTANCE)
      camera.zoomBy(1e6)
      expect(camera.goal.distance).toBe(MAX_DISTANCE)
    })

    it('drifts toward the pointer when zooming in, not when zooming out', () => {
      const camera = controller()
      camera.zoomBy(ZOOM_STEP, { lat: 60, lon: 20 })
      expect(camera.goal.lat).toBeGreaterThan(50)
      expect(camera.goal.lon).toBeGreaterThan(0)
      const before = { ...camera.goal }
      camera.zoomBy(1 / ZOOM_STEP, { lat: 0, lon: 90 })
      expect(camera.goal.lat).toBe(before.lat)
      expect(camera.goal.lon).toBe(before.lon)
    })

    it('stops the home view moving the camera', () => {
      const camera = controller()
      camera.zoomBy(ZOOM_STEP)
      camera.setHome({ lat: 0, lon: 90, distance: 300 })
      expect(camera.goal.lat).toBe(50)
    })
  })

  it('pans by degrees scaled with the zoom, within the latitude limits', () => {
    const camera = controller()
    camera.panBy(0, 10)
    expect(camera.goal.lon).toBeCloseTo(10 * (200 / 125))
    camera.panBy(1000, 0)
    expect(camera.goal.lat).toBe(80)
    camera.panBy(-1000, 0)
    expect(camera.goal.lat).toBe(-70)
  })

  describe('dragTo', () => {
    it('sets the goal from the drag, the view following by easing', () => {
      const camera = controller()
      camera.dragTo({ lat: 50, lon: 0 }, 100, 0, false)
      expect(camera.goal.lon).toBeLessThan(0)
      expect(camera.view.lon).toBe(0)
    })

    it('moves the view half way at once for a touch drag', () => {
      const camera = controller()
      camera.dragTo({ lat: 50, lon: 0 }, 100, 50, true)
      expect(camera.view.lon).toBeCloseTo(camera.goal.lon / 2)
      expect(camera.view.lat).toBeCloseTo((camera.goal.lat + 50) / 2)
    })
  })

  describe('flights', () => {
    it('glides a long turn with a slow start and a slow finish', () => {
      const camera = controller()
      camera.flyTo({ lat: 0, lon: 120 })
      expect(camera.isMoving()).toBe(true)
      expect(camera.isSettled()).toBe(false)
      const steps: number[] = []
      let last = camera.view.lon
      while (camera.isMoving()) {
        camera.update(1 / 60, false)
        steps.push(camera.view.lon - last)
        last = camera.view.lon
      }
      const middle = steps[Math.floor(steps.length / 2)]!
      expect(steps[0]!).toBeLessThan(middle / 5)
      expect(steps.at(-2)!).toBeLessThan(middle / 5)
      expect(camera.view.lon).toBeCloseTo(120)
      expect(camera.view.lat).toBeCloseTo(0)
    })

    it('takes longer for a longer turn, within the limits', () => {
      const short = controller()
      short.flyTo({ lat: 50, lon: 10 })
      const long = controller()
      long.flyTo({ lat: -60, lon: 180 })
      expect(settle(long)).toBeGreaterThan(settle(short))
      const huge = controller()
      huge.flyTo({ lat: -70, lon: 180 }, MAX_DISTANCE)
      // Capped at two seconds of 60 fps frames (plus the final snap).
      expect(settle(huge)).toBeLessThanOrEqual(121)
    })

    it('zooms in proportion during a flight', () => {
      const camera = controller()
      camera.flyTo({ lat: 50, lon: 0 }, 150)
      settle(camera)
      expect(camera.view.distance).toBeCloseTo(150)
    })

    it('leaves a small move to the ease instead of a flight', () => {
      const camera = controller()
      camera.flyTo({ lat: 50.5, lon: 0.5 })
      camera.update(1 / 60, false)
      // Eased a share of the way in one frame, not a slow flight start.
      expect(camera.view.lat).toBeGreaterThan(50.03)
    })

    it('retargets a flight already under way', () => {
      const camera = controller()
      camera.flyTo({ lat: 0, lon: 90 })
      camera.update(0.1, false)
      camera.flyTo({ lat: 0, lon: 100 })
      settle(camera)
      expect(camera.view.lon).toBeCloseTo(100)
    })

    it('caps one frame’s step, so a stalled frame slows the flight instead of jumping', () => {
      const camera = controller()
      camera.flyTo({ lat: 0, lon: 120 })
      camera.update(5, false)
      expect(camera.isMoving()).toBe(true)
    })

    it.each([
      ['zoomBy', (camera: CameraController) => camera.zoomBy(ZOOM_STEP)],
      ['panBy', (camera: CameraController) => camera.panBy(1, 0)],
      ['dragTo', (camera: CameraController) => camera.dragTo({ lat: 0, lon: 0 }, 1, 1, false)],
    ])('is cancelled by hand input (%s)', (_name, input) => {
      const camera = controller()
      camera.flyTo({ lat: 0, lon: 120 })
      input(camera)
      // Without a flight, a frame eases a share of the way at once.
      const before = camera.view.lon
      camera.update(1 / 60, false)
      expect(Math.abs(camera.view.lon - before)).toBeGreaterThan(0)
      expect(camera.isMoving()).toBe(true)
    })

    it('goes home by a flight', () => {
      const camera = controller()
      camera.jumpToGoal()
      camera.goal.lon = 150
      camera.jumpToGoal()
      camera.goHome()
      expect(camera.goal.lon).toBeCloseTo(0)
      settle(camera)
      expect(camera.view.lon).toBeCloseTo(0)
    })

    it('jumps instead of flying with reduced motion', () => {
      const camera = controller(true)
      camera.flyTo({ lat: 0, lon: 120 })
      camera.update(1 / 60, false)
      expect(camera.view.lon).toBeCloseTo(120)
      expect(camera.isMoving()).toBe(false)
    })

    it('flies the short way round', () => {
      const camera = controller()
      camera.goal.lon = 170
      camera.jumpToGoal()
      camera.flyTo({ lat: 50, lon: -170 })
      expect(camera.goal.lon).toBeCloseTo(190)
    })
  })

  describe('autoRotate', () => {
    it('stays still until switched on', () => {
      const camera = controller()
      camera.update(1, false)
      expect(camera.goal.lon).toBe(0)
    })

    it('turns the globe eastward about 2 degrees a second at the start view', () => {
      const camera = controller()
      camera.goal.distance = 225
      camera.jumpToGoal()
      camera.autoRotate = true
      camera.update(1, false)
      expect(camera.goal.lon).toBeCloseTo(2)
      expect(camera.isMoving()).toBe(true)
    })

    it('turns more slowly closer in', () => {
      const camera = controller()
      camera.goal.distance = 150
      camera.jumpToGoal()
      camera.autoRotate = true
      camera.update(1, false)
      expect(camera.goal.lon).toBeCloseTo(2 * (50 / 125))
    })

    it('holds off while the viewer drags or the camera flies', () => {
      const camera = controller()
      camera.autoRotate = true
      camera.dragging = true
      camera.update(1, false)
      expect(camera.goal.lon).toBe(0)
      camera.dragging = false
      camera.flyTo({ lat: 0, lon: 90 })
      camera.update(0.1, false)
      expect(camera.goal.lon).toBeCloseTo(90)
    })
  })

  describe('track', () => {
    it('moves the goal with a moving point', () => {
      const camera = controller()
      camera.track({ lat: 51, lon: 1 })
      expect(camera.goal).toMatchObject({ lat: 51, lon: 1 })
    })

    it('retargets a flight under way', () => {
      const camera = controller()
      camera.flyTo({ lat: 0, lon: 90 })
      camera.track({ lat: 1, lon: 95 })
      settle(camera)
      expect(camera.view.lat).toBeCloseTo(1)
      expect(camera.view.lon).toBeCloseTo(95)
    })
  })

  describe('update', () => {
    it('eases faster on a narrow screen', () => {
      const wide = controller()
      wide.goal.lat = 0
      wide.update(1 / 60, false)
      const narrow = controller()
      narrow.goal.lat = 0
      narrow.update(1 / 60, true)
      expect(narrow.view.lat).toBeLessThan(wide.view.lat)
    })

    it('snaps to the goal once within a hair of it and stops', () => {
      const camera = controller()
      camera.goal.lat = 50.0005
      camera.update(1 / 60, false)
      expect(camera.view.lat).toBe(50.0005)
      expect(camera.isMoving()).toBe(false)
    })

    it.each([
      [170, -150],
      [-170, 150],
    ])(
      'keeps the longitude in range as a flight from %s crosses the date line to %s',
      (fromLon, toLon) => {
        const camera = controller()
        camera.goal.lon = fromLon
        camera.jumpToGoal()
        camera.flyTo({ lat: 50, lon: toLon })
        let frames = 0
        while (camera.isMoving() && frames++ < 1000) {
          camera.update(1 / 60, false)
          // Wrapped at the start of each frame, so at most one frame's step past it.
          expect(Math.abs(camera.view.lon)).toBeLessThan(185)
        }
        expect(camera.view.lon).toBeCloseTo(toLon)
      },
    )

    it('keeps the longitude in range while easing across the date line', () => {
      const camera = controller()
      camera.goal.lon = 179
      camera.jumpToGoal()
      camera.panBy(0, 5)
      settle(camera)
      expect(Math.abs(camera.view.lon)).toBeLessThanOrEqual(180)
      expect(camera.view.lon).toBeCloseTo(179 + 5 * (200 / 125) - 360)
    })

    it('is not settled while a drag is under way', () => {
      const camera = controller()
      camera.dragging = true
      expect(camera.isSettled()).toBe(false)
    })
  })
})
