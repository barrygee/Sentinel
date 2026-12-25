import type { MeshRoute } from '../api/meshTypes'
import type { MeshPacketKind } from './meshSymbols'
import { nodePosition, type MeshPosition } from './meshPositions'

/** One hop a packet is drawn making, between two places on the map. */
export interface RouteLeg {
  from: MeshPosition
  to: MeshPosition
  /** False when an end is a best guess, a stop between has no known place, or it is still to come. */
  certain: boolean
}

/** A packet being drawn along its route. */
export interface PacketAnimation {
  kind: MeshPacketKind
  /** Its hops in order. None when only one place on the route is known. */
  legs: RouteLeg[]
  /** Where it was last known to be; marked when there is no hop to draw. */
  place: MeshPosition
  /** When it set off, on the clock {@link frameOf} is given. */
  startedAt: number
  /** How long after that its first hop starts, with nothing drawn until then. */
  delayMs?: number
}

/** What to draw of one packet at one moment. */
export interface PacketFrame {
  /** The packet itself, or null once it has arrived (or while nothing may move). */
  packetAt: MeshPosition | null
  /** The hops made so far, the current one up to the packet. */
  trails: { from: MeshPosition; to: MeshPosition; certain: boolean; opacity: number }[]
  /** The mark at a packet's only known place, or null. `progress` runs from 0 to 1. */
  mark: { at: MeshPosition; progress: number; opacity: number } | null
}

/** How long a packet takes over each hop. Real hops are too quick, and too uneven, to follow. */
export const LEG_DURATION_MS = 700
/** How long a hop's trail takes to fade once the packet has made it. */
export const TRAIL_FADE_MS = 2_500

/** The hops of a route that can be drawn, skipping stops whose place isn't known. */
export function routeLegs(route: MeshRoute): RouteLeg[] {
  const legs: RouteLeg[] = []
  let from: MeshPosition | null = null
  let isCertain = route.meaning === 'travelled'
  for (const stop of route.stops) {
    const to = nodePosition(stop)
    if (to === null) {
      isCertain = false
      continue
    }
    if (from !== null && (from[0] !== to[0] || from[1] !== to[1])) {
      legs.push({ from, to, certain: isCertain && !stop.ambiguous })
    }
    from = to
    isCertain = route.meaning === 'travelled' && !stop.ambiguous
  }
  return legs
}

/** The last stop on a route whose place is known. */
export function lastKnownPlace(route: MeshRoute): MeshPosition | null {
  for (const stop of route.stops.toReversed()) {
    const position = nodePosition(stop)
    if (position) return position
  }
  return null
}

const DEGREES_TO_RADIANS = Math.PI / 180

function mercatorY(latitude: number): number {
  return Math.log(Math.tan(Math.PI / 4 + (latitude * DEGREES_TO_RADIANS) / 2))
}

function latitudeOf(y: number): number {
  return (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / DEGREES_TO_RADIANS
}

/**
 * The point `progress` (0 to 1) of the way along a hop as the map draws it: a
 * straight line in the map's projection, which isn't one in degrees.
 */
export function pointAlong({ from, to }: RouteLeg, progress: number): MeshPosition {
  const fromY = mercatorY(from[1])
  return [
    from[0] + (to[0] - from[0]) * progress,
    latitudeOf(fromY + (mercatorY(to[1]) - fromY) * progress),
  ]
}

function fadeAfter(elapsedMs: number): number {
  return Math.min(1, Math.max(0, 1 - elapsedMs / TRAIL_FADE_MS))
}

/**
 * What to draw of a packet at `now`, or null when it has finished. With
 * `isStill` (the operator asked for less motion) nothing travels: the whole
 * route shows at once, then fades.
 */
export function frameOf(
  animation: PacketAnimation,
  now: number,
  isStill: boolean,
): PacketFrame | null {
  const { legs, place } = animation
  const elapsedMs = Math.max(0, now - animation.startedAt) - (animation.delayMs ?? 0)
  if (elapsedMs < 0) return { packetAt: null, trails: [], mark: null }
  const travelMs = isStill ? 0 : legs.length * LEG_DURATION_MS
  if (elapsedMs >= travelMs + TRAIL_FADE_MS) return null

  if (legs.length === 0) {
    const progress = isStill ? 1 : Math.min(1, elapsedMs / LEG_DURATION_MS)
    return {
      packetAt: null,
      trails: [],
      mark: { at: place, progress, opacity: fadeAfter(elapsedMs) },
    }
  }
  if (isStill) {
    const opacity = fadeAfter(elapsedMs)
    return { packetAt: null, trails: legs.map((leg) => ({ ...leg, opacity })), mark: null }
  }

  const currentIndex = Math.floor(elapsedMs / LEG_DURATION_MS)
  const trails = legs.slice(0, currentIndex).map((leg, index) => ({
    ...leg,
    opacity: fadeAfter(elapsedMs - (index + 1) * LEG_DURATION_MS),
  }))
  const current = legs[currentIndex]
  if (!current) return { packetAt: null, trails, mark: null }
  const packetAt = pointAlong(current, (elapsedMs % LEG_DURATION_MS) / LEG_DURATION_MS)
  return { packetAt, trails: [...trails, { ...current, to: packetAt, opacity: 1 }], mark: null }
}
