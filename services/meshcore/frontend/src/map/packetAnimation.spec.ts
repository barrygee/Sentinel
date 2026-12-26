import { describe, expect, it } from 'vitest'
import { ahead, routeStop, travelled } from '../testing/meshFixtures'
import {
  frameOf,
  lastKnownPlace,
  LEG_DURATION_MS,
  pointAlong,
  routeLegs,
  TRAIL_FADE_MS,
  type PacketAnimation,
  type RouteLeg,
} from './packetAnimation'

/**
 * How a packet is drawn along its route. What matters: a hop is only called
 * certain when both its ends are and it was made, and the packet, its fading
 * trail and its end come at the right moments, or all at once for an operator
 * who asked for less motion.
 */

const WEST: [number, number] = [0, 0]
const MIDDLE: [number, number] = [1, 0]
const EAST: [number, number] = [2, 0]

const FIRST_LEG: RouteLeg = { from: WEST, to: MIDDLE, certain: true }
const SECOND_LEG: RouteLeg = { from: MIDDLE, to: EAST, certain: false }

describe('routeLegs', () => {
  it('joins each stop to the next, certain when it travelled between known nodes', () => {
    const route = travelled(routeStop('a', WEST), routeStop('b', MIDDLE), routeStop('c', EAST))
    expect(routeLegs(route)).toEqual([
      { from: WEST, to: MIDDLE, certain: true },
      { from: MIDDLE, to: EAST, certain: true },
    ])
  })

  it('is uncertain on both sides of a stop that is a best guess', () => {
    const route = travelled(
      routeStop('a', WEST),
      routeStop('b', MIDDLE, { ambiguous: true }),
      routeStop('c', EAST),
      routeStop('d', WEST),
    )
    expect(routeLegs(route).map(({ certain }) => certain)).toEqual([false, false, true])
  })

  it('jumps a stop whose place isn’t known, uncertainly', () => {
    const route = travelled(routeStop('a', WEST), routeStop('b', null), routeStop('c', EAST))
    expect(routeLegs(route)).toEqual([{ from: WEST, to: EAST, certain: false }])
  })

  it('is uncertain all along a route still to come', () => {
    const route = ahead(routeStop('a', WEST), routeStop('b', MIDDLE), routeStop('c', EAST))
    expect(routeLegs(route).map(({ certain }) => certain)).toEqual([false, false])
  })

  it('draws no hop between two nodes in one place, but one that differs either way', () => {
    const NORTH: [number, number] = [0, 1]
    const route = travelled(routeStop('a', WEST), routeStop('b', WEST), routeStop('c', NORTH))
    expect(routeLegs(route)).toEqual([{ from: WEST, to: NORTH, certain: true }])
  })

  it('has none for a route with no stops', () => {
    expect(routeLegs(travelled())).toEqual([])
  })
})

describe('lastKnownPlace', () => {
  it('is the last stop with a place', () => {
    const route = travelled(routeStop('a', WEST), routeStop('b', MIDDLE), routeStop('c', null))
    expect(lastKnownPlace(route)).toEqual(MIDDLE)
  })

  it('is null when no stop has one', () => {
    expect(lastKnownPlace(travelled(routeStop('a', null)))).toBeNull()
  })
})

describe('pointAlong', () => {
  it('starts and ends at the hop’s ends', () => {
    const leg: RouteLeg = { from: [-2, 50], to: [4, 60], certain: true }
    for (const [progress, end] of [
      [0, leg.from],
      [1, leg.to],
    ] as const) {
      const [longitude, latitude] = pointAlong(leg, progress)
      expect(longitude).toBeCloseTo(end[0])
      expect(latitude).toBeCloseTo(end[1])
    }
  })

  it('is halfway on the map, which is north of the middle latitude', () => {
    const [longitude, latitude] = pointAlong({ from: [0, 0], to: [10, 60], certain: true }, 0.5)
    expect(longitude).toBe(5)
    // The mean of the two Mercator heights, back in degrees.
    expect(latitude).toBeCloseTo(35.2644, 3)
  })
})

describe('frameOf', () => {
  const STARTED_AT = 5_000
  const twoHops: PacketAnimation = {
    kind: 'advert',
    legs: [FIRST_LEG, SECOND_LEG],
    place: EAST,
    startedAt: STARTED_AT,
  }
  const noHops: PacketAnimation = { ...twoHops, legs: [] }
  const frameAt = (elapsedMs: number, animation = twoHops, isStill = false) =>
    frameOf(animation, STARTED_AT + elapsedMs, isStill)

  it('moves the packet along its first hop, with the trail up to it', () => {
    const frame = frameAt(LEG_DURATION_MS / 2)!
    expect(frame.packetAt![0]).toBeCloseTo(0.5)
    expect(frame.trails).toEqual([{ ...FIRST_LEG, to: frame.packetAt, opacity: 1 }])
    expect(frame.mark).toBeNull()
  })

  it('goes on to the next hop while the trail of the last one fades', () => {
    const frame = frameAt(LEG_DURATION_MS * 1.5)!
    expect(frame.packetAt![0]).toBeCloseTo(1.5)
    expect(frame.trails).toEqual([
      { ...FIRST_LEG, opacity: 1 - (LEG_DURATION_MS * 0.5) / TRAIL_FADE_MS },
      { ...SECOND_LEG, to: frame.packetAt, opacity: 1 },
    ])
  })

  it('leaves only the trails once the packet has arrived, then nothing', () => {
    const travelMs = 2 * LEG_DURATION_MS
    const arrived = frameAt(travelMs)!
    expect(arrived.packetAt).toBeNull()
    expect(arrived.trails.map(({ opacity }) => opacity)).toEqual([
      1 - LEG_DURATION_MS / TRAIL_FADE_MS,
      1,
    ])
    // The first hop's trail is long gone by the last moment, never below nothing.
    expect(frameAt(travelMs + TRAIL_FADE_MS - 1)!.trails[0]!.opacity).toBe(0)
    expect(frameAt(travelMs + TRAIL_FADE_MS)).toBeNull()
  })

  it('waits at the start when the frame’s clock is behind', () => {
    expect(frameAt(-20)!.packetAt).toEqual(WEST)
  })

  it('draws nothing until its delay is over, then sets off', () => {
    const delayed = { ...twoHops, delayMs: 300 }
    expect(frameAt(299, delayed)).toEqual({ packetAt: null, trails: [], mark: null })
    expect(frameAt(300, delayed)).toEqual(frameAt(0))
    expect(frameAt(300 + 2 * LEG_DURATION_MS + TRAIL_FADE_MS, delayed)).toBeNull()
  })

  it('grows and fades a mark at the only place known', () => {
    expect(frameAt(LEG_DURATION_MS / 2, noHops)).toEqual({
      packetAt: null,
      trails: [],
      mark: { at: EAST, progress: 0.5, opacity: 1 - LEG_DURATION_MS / 2 / TRAIL_FADE_MS },
    })
    expect(frameAt(LEG_DURATION_MS * 2, noHops)!.mark!.progress).toBe(1)
    expect(frameAt(TRAIL_FADE_MS, noHops)).toBeNull()
  })

  describe('with less motion asked for', () => {
    it('shows the whole route at once, then fades it, with no packet moving', () => {
      expect(frameAt(TRAIL_FADE_MS / 2, twoHops, true)).toEqual({
        packetAt: null,
        trails: [
          { ...FIRST_LEG, opacity: 0.5 },
          { ...SECOND_LEG, opacity: 0.5 },
        ],
        mark: null,
      })
      expect(frameAt(TRAIL_FADE_MS, twoHops, true)).toBeNull()
    })

    it('shows a mark at its full size from the start', () => {
      expect(frameAt(0, noHops, true)!.mark).toEqual({ at: EAST, progress: 1, opacity: 1 })
    })
  })
})
