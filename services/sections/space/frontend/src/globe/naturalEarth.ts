/**
 * Canvas painting for the Natural Earth rings the globe draws its Earth from.
 *
 * The data, its decoder and its loaders live in `@sentinel/map-kit`, shared
 * with the Offline Maps area map; they are re-exported here so the globe's
 * modules (and their test mocks) keep importing from one place.
 */
import { unwrapRing, worldShiftsFor, type Ring } from '@sentinel/map-kit/natural-earth/naturalEarth'

export {
  decodeNaturalEarthSet,
  loadEuropeSet,
  loadGlobalSet,
  type NaturalEarthSet,
  type Ring,
  type RingGroup,
} from '@sentinel/map-kit/natural-earth/naturalEarth'

/**
 * Adds one land ring to the current canvas path in an equirectangular frame.
 *
 * The ring is unwrapped across the date line (`unwrapRing`) and drawn at each
 * shift (0 and ±360°) that puts part of it on the canvas.
 *
 * @param projectX longitude in degrees → canvas x.
 * @param projectY latitude in degrees → canvas y.
 */
export function addRingToPath(
  context: CanvasRenderingContext2D,
  ring: Ring,
  projectX: (lon: number) => number,
  projectY: (lat: number) => number,
): void {
  const { coordinates, minLon, maxLon } = unwrapRing(ring)
  for (const shift of worldShiftsFor(minLon, maxLon)) {
    context.moveTo(projectX(coordinates[0]! + shift), projectY(coordinates[1]!))
    for (let index = 2; index < coordinates.length; index += 2) {
      context.lineTo(projectX(coordinates[index]! + shift), projectY(coordinates[index + 1]!))
    }
    context.closePath()
  }
}

/** Strokes one open border line (no unwrapping: borders don't cross ±180). */
export function strokeLine(
  context: CanvasRenderingContext2D,
  ring: Ring,
  projectX: (lon: number) => number,
  projectY: (lat: number) => number,
): void {
  context.beginPath()
  context.moveTo(projectX(ring[0]!), projectY(ring[1]!))
  for (let index = 2; index < ring.length; index += 2) {
    context.lineTo(projectX(ring[index]!), projectY(ring[index + 1]!))
  }
  context.stroke()
}
