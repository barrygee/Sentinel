/**
 * The globe's camera: a hand-written orbit (as on the sentinel-site globe, not
 * three's OrbitControls). The camera always looks at the globe's centre from
 * `view = {lat, lon, distance}`, which moves toward `goal` every frame; input
 * only ever moves `goal`. Two kinds of motion:
 *  - hand input (drag, wheel, keys) eases toward the goal a share of the way
 *    each frame, so the globe keeps up with the hand;
 *  - a flight (`flyTo`, `goHome`) is a timed ease-in-out, so a long turn
 *    starts gently and settles gently instead of lurching off at full speed.
 * Unlike the site's globe it never turns on its own:
 * a still view lets the scene stop drawing (`isMoving`), which a constant
 * spin would never allow.
 */
import type { PerspectiveCamera } from 'three'
import { DEGREES_TO_RADIANS, GLOBE_RADIUS, latLonToVector, type LatLon } from './geo'

/** Where the camera sits: over `lat`/`lon`, `distance` from the globe's centre. */
export interface CameraView extends LatLon {
  distance: number
}

/** Closest the camera may come (scene units from the centre; the globe's radius is 100). */
export const MIN_DISTANCE = 112
/**
 * Furthest the camera may go. Far enough to see geostationary satellites,
 * whose orbit (about 35,800 km up) is 6.6 times the globe's radius from its
 * centre, with the whole ring in view.
 */
export const MAX_DISTANCE = 2400
/** Latitude limits, so the camera never flips over a pole. */
const MIN_LAT = -70
const MAX_LAT = 80
/** One zoom-button step (each press moves 25% closer, or back). */
export const ZOOM_STEP = 0.75
/**
 * The auto-rotate speed in degrees of longitude a second, at the start view's
 * distance: a full turn in about three minutes. Slower closer in, so the
 * ground never races past.
 */
const AUTO_ROTATE_DEGREES_PER_SECOND = 2
/** The distance the auto-rotate speed is quoted at (scene units above the surface). */
const AUTO_ROTATE_REFERENCE_HEIGHT = 125

/** Closer to the goal than this (degrees, or scene units of distance), the view snaps to it and is still. */
const SETTLE_EPSILON = 0.001
/** Shortest and longest flight, in seconds. */
const MIN_FLIGHT_SECONDS = 0.8
const MAX_FLIGHT_SECONDS = 2
/**
 * Longest step a flight takes in one frame (seconds). A one-off slow frame (a
 * satellite redrawn, a texture uploaded) then slows the flight for a moment
 * instead of making it jump, while a device that only manages 10-15 frames a
 * second still flies in about the planned time.
 */
const MAX_FLIGHT_STEP_SECONDS = 0.1
/**
 * Below this turn (degrees) and zoom change (ratio), a flyTo just moves the
 * goal: the small step a followed satellite makes between updates, which a
 * full flight would turn into a stop-start nudge.
 */
const NUDGE_DEGREES = 1.5
const NUDGE_ZOOM_RATIO = 1.05

/** A timed glide from one view to another. */
interface Flight {
  from: CameraView
  to: CameraView
  elapsedSeconds: number
  durationSeconds: number
}

/** Slow in, slow out. */
function easeInOutCubic(progress: number): number {
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2
}

/** The angle in degrees between two points on the globe. */
function angleBetween(from: LatLon, to: LatLon): number {
  const fromLat = from.lat * DEGREES_TO_RADIANS
  const toLat = to.lat * DEGREES_TO_RADIANS
  const cosine =
    Math.sin(fromLat) * Math.sin(toLat) +
    Math.cos(fromLat) * Math.cos(toLat) * Math.cos((to.lon - from.lon) * DEGREES_TO_RADIANS)
  return Math.acos(clamp(cosine, -1, 1)) / DEGREES_TO_RADIANS
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** `target` moved by whole turns to within 180° of `current` (the short way round). */
function nearestLongitude(target: number, current: number): number {
  return current + ((((target - current) % 360) + 540) % 360) - 180
}

/**
 * The camera distance at which the whole globe fills `fillFraction` of the
 * smaller side of the view.
 */
export function fitDistance(
  width: number,
  height: number,
  verticalFovDegrees: number,
  fillFraction = 0.9,
): number {
  const halfFovTangent = Math.tan((verticalFovDegrees * DEGREES_TO_RADIANS) / 2)
  const tangent = fillFraction * Math.min(1, width / Math.max(1, height)) * halfFovTangent
  return clamp(GLOBE_RADIUS / Math.sin(Math.atan(tangent)), MIN_DISTANCE, MAX_DISTANCE)
}

/** Drives one PerspectiveCamera round the globe. */
export class CameraController {
  readonly view: CameraView
  readonly goal: CameraView
  private home: CameraView
  /** Set by the first pan, zoom or drag. */
  private viewerMoved = false
  /** True while a drag or pinch is under way (touch drags follow the finger closely). */
  dragging = false
  /**
   * Turns the globe slowly eastward while true (the Space rail's AUTO-ROTATE
   * switch). It holds off during a drag or a flight, and a followed satellite
   * (`track`) sets the goal each frame, so following wins.
   */
  autoRotate = false
  /** The glide under way, or null when the view eases (hand input) or is still. */
  private flight: Flight | null = null

  constructor(
    private readonly camera: PerspectiveCamera,
    home: CameraView,
    private readonly reducedMotion: boolean,
  ) {
    this.home = { ...home }
    this.view = { ...home }
    this.goal = { ...home }
  }

  /**
   * Moves the home view (the start view and what {@link goHome} returns to).
   * The camera follows unless the viewer has already moved it.
   */
  setHome(home: CameraView): void {
    const locationMoved = home.lat !== this.home.lat || home.lon !== this.home.lon
    this.home = { ...home }
    if (this.viewerMoved) return
    this.goal.lat = home.lat
    this.goal.distance = home.distance
    // Only a new location re-centres; a resize leaves the longitude alone.
    if (locationMoved) this.goal.lon = nearestLongitude(home.lon, this.view.lon)
  }

  /** Snaps the view to its goal with no glide (the first layout, so the globe doesn't zoom in on open). */
  jumpToGoal(): void {
    Object.assign(this.view, this.goal)
  }

  /** Back to the home view. */
  goHome(): void {
    Object.assign(this.goal, this.home, { lon: nearestLongitude(this.home.lon, this.view.lon) })
    this.startFlight()
  }

  /** The viewer has taken control: the home view no longer moves the camera. */
  takeControl(): void {
    this.viewerMoved = true
  }

  /**
   * Zooms by a factor of the distance (< 1 moves in).
   *
   * @param towards the point under the cursor: zooming in drifts the view
   *   toward it, so the spot under the pointer stays (roughly) put.
   */
  zoomBy(factor: number, towards?: LatLon | null): void {
    this.flight = null
    const previous = this.goal.distance
    this.goal.distance = clamp(previous * factor, MIN_DISTANCE, MAX_DISTANCE)
    this.takeControl()
    if (towards && factor < 1) {
      const share = 1 - this.goal.distance / previous
      this.goal.lat = clamp(this.goal.lat + (towards.lat - this.goal.lat) * share, MIN_LAT, MAX_LAT)
      this.goal.lon += (nearestLongitude(towards.lon, this.goal.lon) - this.goal.lon) * share
    }
  }

  /** Turns the globe by whole degrees (keyboard panning). Scaled so a step feels the same at any zoom. */
  panBy(latDegrees: number, lonDegrees: number): void {
    this.flight = null
    const scale = (this.goal.distance - GLOBE_RADIUS) / 125
    this.goal.lat = clamp(this.goal.lat + latDegrees * scale, MIN_LAT, MAX_LAT)
    this.goal.lon += lonDegrees * scale
    this.takeControl()
  }

  /** Sets the goal straight from a drag that started at `start`. */
  dragTo(start: LatLon, deltaX: number, deltaY: number, isTouch: boolean): void {
    this.flight = null
    // Degrees per pixel, scaled with the zoom; touch drags move further per pixel.
    const degreesPerPixel = ((0.18 * this.view.distance) / 390) * (isTouch ? 2.2 : 1)
    this.goal.lon = start.lon - deltaX * degreesPerPixel
    this.goal.lat = clamp(start.lat + deltaY * degreesPerPixel, MIN_LAT, MAX_LAT)
    if (isTouch) {
      // Follow the finger closely: half the remaining way at once.
      this.view.lon += (this.goal.lon - this.view.lon) * 0.5
      this.view.lat += (this.goal.lat - this.view.lat) * 0.5
    }
  }

  /** Glides the camera to look straight down on a point. */
  flyTo(target: LatLon, distance?: number): void {
    this.goal.lat = clamp(target.lat, MIN_LAT, MAX_LAT)
    this.goal.lon = nearestLongitude(target.lon, this.view.lon)
    if (distance !== undefined) this.goal.distance = clamp(distance, MIN_DISTANCE, MAX_DISTANCE)
    this.takeControl()
    this.startFlight()
  }

  /**
   * Keeps the camera over a moving point (a followed satellite), called every
   * frame: moves the goal, and a flight under way, without starting a new one,
   * so the view eases along with it.
   */
  track(target: LatLon): void {
    this.goal.lat = clamp(target.lat, MIN_LAT, MAX_LAT)
    this.goal.lon = nearestLongitude(target.lon, this.view.lon)
    if (this.flight) {
      this.flight.to.lat = this.goal.lat
      this.flight.to.lon = this.goal.lon
    }
  }

  /**
   * Glides from where the camera is now to `goal`. A flight already under way
   * is retargeted, and a small move with none under way is left to the ease.
   */
  private startFlight(): void {
    if (this.reducedMotion) return
    if (this.flight) {
      this.flight.to = { ...this.goal }
      return
    }
    const turn = angleBetween(this.view, this.goal)
    const zoomRatio =
      Math.max(this.view.distance, this.goal.distance) /
      Math.min(this.view.distance, this.goal.distance)
    if (turn < NUDGE_DEGREES && zoomRatio < NUDGE_ZOOM_RATIO) return
    // Longer turns and bigger zooms take longer, within limits.
    const durationSeconds = clamp(
      MIN_FLIGHT_SECONDS + turn / 120 + Math.log(zoomRatio) * 0.4,
      MIN_FLIGHT_SECONDS,
      MAX_FLIGHT_SECONDS,
    )
    this.flight = {
      from: { ...this.view },
      to: { ...this.goal },
      elapsedSeconds: 0,
      durationSeconds,
    }
  }

  /** True until the view has reached its goal: the scene only draws every frame while it is. */
  isMoving(): boolean {
    return (
      this.flight !== null ||
      Math.abs(this.view.distance - this.goal.distance) > SETTLE_EPSILON ||
      Math.abs(this.view.lat - this.goal.lat) > SETTLE_EPSILON ||
      Math.abs(this.view.lon - this.goal.lon) > SETTLE_EPSILON
    )
  }

  /**
   * True once the camera has stopped, so expensive redraws can run: started
   * any earlier, their frame-long stall shows as a hitch in the glide.
   */
  isSettled(): boolean {
    return !this.dragging && !this.isMoving()
  }

  /**
   * Advances the view one frame toward the goal and places the camera.
   *
   * @param deltaSeconds time since the last frame (capped by the caller).
   * @param narrow true on narrow screens, where the camera eases a little faster.
   */
  update(deltaSeconds: number, narrow: boolean): void {
    const frames = deltaSeconds * 60
    if (this.autoRotate && !this.dragging && !this.flight) {
      const closeness = Math.min(
        1,
        (this.goal.distance - GLOBE_RADIUS) / AUTO_ROTATE_REFERENCE_HEIGHT,
      )
      this.goal.lon += deltaSeconds * AUTO_ROTATE_DEGREES_PER_SECOND * closeness
    }

    // Keep longitudes bounded without a visible jump: shift view and goal together.
    if (this.view.lon > 180 || this.view.lon < -180) {
      const shift = this.view.lon > 180 ? -360 : 360
      this.view.lon += shift
      this.goal.lon += shift
      if (this.flight) {
        this.flight.from.lon += shift
        this.flight.to.lon += shift
      }
    }

    if (this.flight) {
      this.advanceFlight(this.flight, deltaSeconds)
    } else if (this.reducedMotion || !this.isMoving()) {
      Object.assign(this.view, this.goal)
    } else {
      const easing = 1 - Math.pow(1 - (narrow ? 0.14 : 0.08), frames)
      this.view.lat += (this.goal.lat - this.view.lat) * easing
      this.view.lon += (this.goal.lon - this.view.lon) * easing
      this.view.distance += (this.goal.distance - this.view.distance) * easing
    }

    latLonToVector(
      this.view.lat,
      this.view.lon,
      this.view.distance - GLOBE_RADIUS,
      this.camera.position,
    )
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateMatrixWorld()
  }

  private advanceFlight(flight: Flight, deltaSeconds: number): void {
    flight.elapsedSeconds += Math.min(deltaSeconds, MAX_FLIGHT_STEP_SECONDS)
    const progress = Math.min(1, flight.elapsedSeconds / flight.durationSeconds)
    const eased = easeInOutCubic(progress)
    const { from, to } = flight
    this.view.lat = from.lat + (to.lat - from.lat) * eased
    this.view.lon = from.lon + (to.lon - from.lon) * eased
    // Zoom in proportion (log scale), so a big zoom doesn't rush its far end.
    this.view.distance = from.distance * (to.distance / from.distance) ** eased
    if (progress >= 1) {
      this.flight = null
      Object.assign(this.view, this.goal)
    }
  }
}
