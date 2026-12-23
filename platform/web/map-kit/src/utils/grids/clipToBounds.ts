import type { GridBounds } from '@sentinel/map-kit/utils/grids/gridSystem'

/** A map position as [longitude, latitude]. */
type Position = [number, number]

/** One side of a window: how far inside it a position is (negative = outside). */
type InsideDistance = (position: Position) => number

/** The four sides of a window. */
function windowSides(bounds: GridBounds): InsideDistance[] {
  return [
    ([longitude]) => longitude - bounds.west,
    ([longitude]) => bounds.east - longitude,
    ([, latitude]) => latitude - bounds.south,
    ([, latitude]) => bounds.north - latitude,
  ]
}

/** The position a fraction of the way from one position to another. */
function interpolate(start: Position, end: Position, fraction: number): Position {
  return [start[0] + (end[0] - start[0]) * fraction, start[1] + (end[1] - start[1]) * fraction]
}

/**
 * Cut a line to a window. A curved line can leave the window and come back, so
 * the result is a list of pieces, empty when the line misses the window.
 */
export function clipLineToBounds(line: readonly Position[], bounds: GridBounds): Position[][] {
  const sides = windowSides(bounds)
  const pieces: Position[][] = []
  let openPiece: Position[] | null = null
  for (let index = 1; index < line.length; index++) {
    const start = line[index - 1]!
    const end = line[index]!
    // Narrow the segment to the fractions of it that are inside every side.
    let enterFraction = 0
    let leaveFraction = 1
    for (const insideDistance of sides) {
      const startDistance = insideDistance(start)
      const endDistance = insideDistance(end)
      if (startDistance < 0 && endDistance < 0) {
        leaveFraction = -1
      } else if (startDistance < 0) {
        enterFraction = Math.max(enterFraction, startDistance / (startDistance - endDistance))
      } else if (endDistance < 0) {
        leaveFraction = Math.min(leaveFraction, startDistance / (startDistance - endDistance))
      }
    }
    if (enterFraction >= leaveFraction) {
      openPiece = null
      continue
    }
    if (openPiece === null || enterFraction > 0) {
      openPiece = [interpolate(start, end, enterFraction)]
      pieces.push(openPiece)
    }
    openPiece.push(interpolate(start, end, leaveFraction))
  }
  return pieces
}

/**
 * Cut a polygon to a window, one side at a time (Sutherland–Hodgman).
 *
 * @param ring the polygon's corners, without repeating the first at the end
 * @returns the corners of the part inside, in the same form; empty when none is
 */
export function clipRingToBounds(ring: readonly Position[], bounds: GridBounds): Position[] {
  let corners: Position[] = [...ring]
  for (const insideDistance of windowSides(bounds)) {
    const kept: Position[] = []
    corners.forEach((corner, index) => {
      const previous = corners.at(index - 1)!
      const cornerDistance = insideDistance(corner)
      const previousDistance = insideDistance(previous)
      if (cornerDistance >= 0 !== previousDistance >= 0) {
        kept.push(
          interpolate(previous, corner, previousDistance / (previousDistance - cornerDistance)),
        )
      }
      if (cornerDistance >= 0) kept.push(corner)
    })
    corners = kept
  }
  return corners
}
