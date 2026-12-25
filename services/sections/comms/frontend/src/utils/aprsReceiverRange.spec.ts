import { describe, it, expect } from 'vitest'
import {
  bearingDegrees,
  distanceKm,
  formatDistanceKm,
  formatRangeFrom,
  receiverRange,
} from './aprsReceiverRange'
import type { RoutePoint } from './aprsRoutes'
import { aprsHopFixture, aprsRouteFixture, aprsStationFixture } from '../testing/aprsFixtures'

const RECEIVER: RoutePoint = [0, 51]
const direct = aprsRouteFixture()
const relayed = aprsRouteFixture([aprsHopFixture()])
const gated = aprsRouteFixture([aprsHopFixture({ gateway: true })])

/** A station due north of the receiver. */
function stationNorth(callsign: string, latitude: number, routes = [direct]) {
  return aprsStationFixture({ callsign, latitude, longitude: 0, routes })
}

describe('distance and bearing', () => {
  it('measures one degree of latitude as about 111 km', () => {
    expect(distanceKm(RECEIVER, [0, 52])).toBeCloseTo(111.2, 0)
  })

  it.each<[string, RoutePoint, number]>([
    ['north', [0, 52], 0],
    ['east', [0.001, 51], 90],
    ['south', [0, 50], 180],
    ['west', [-0.001, 51], 270],
  ])('points %s', (_name, point, bearing) => {
    expect(bearingDegrees(RECEIVER, point)).toBeCloseTo(bearing, 1)
  })

  it('shows a decimal only under 10 km', () => {
    expect([formatDistanceKm(9.94), formatDistanceKm(10), formatDistanceKm(68.4)]).toEqual([
      '9.9 KM',
      '10 KM',
      '68 KM',
    ])
  })

  it('says how far and which way', () => {
    expect(formatRangeFrom(RECEIVER, [0, 50])).toBe('111 KM S')
  })
})

describe('receiverRange', () => {
  it('counts direct stations and finds the furthest of each kind', () => {
    const range = receiverRange(
      [
        stationNorth('NEAR', 51.1),
        stationNorth('FAR', 51.5, [relayed, direct]),
        stationNorth('MIDDLE', 51.3),
        // Nearer than FAR, which was relayed too but doesn't count as only relayed.
        stationNorth('RELAYED', 51.4, [relayed]),
        stationNorth('GATED', 55, [gated]),
        stationNorth('NOROUTE', 56, []),
        aprsStationFixture({ callsign: 'RALLY', kind: 'object', latitude: 58, routes: [direct] }),
      ],
      RECEIVER,
    )
    expect(range).toMatchObject({ heardCount: 6, directCount: 3 })
    expect(range.furthestDirect?.callsign).toBe('FAR')
    expect(range.furthestDirect?.distanceKm).toBeCloseTo(55.6, 0)
    expect(range.furthestRelayed?.callsign).toBe('RELAYED')
  })

  it('ignores a tracker with no fix, but not a station on the meridian or equator', () => {
    const noFix = stationNorth('NOFIX', 0)
    expect(receiverRange([noFix], RECEIVER).furthestDirect).toBeNull()
    const equator = aprsStationFixture({
      callsign: 'EQ',
      latitude: 0,
      longitude: 5,
      routes: [direct],
    })
    expect(receiverRange([equator], RECEIVER).furthestDirect?.callsign).toBe('EQ')
  })

  it('still counts without a receiver position, but measures nothing', () => {
    expect(receiverRange([stationNorth('NEAR', 51.1)], null)).toEqual({
      heardCount: 1,
      directCount: 1,
      furthestDirect: null,
      furthestRelayed: null,
    })
  })
})
