import { describe, it, expect } from 'vitest'
import {
  isDirectRoute,
  isGatewayRoute,
  latestRoutes,
  placedRelays,
  routeLegs,
  routeText,
  transmitterPosition,
  type RoutePoint,
} from './aprsRoutes'
import { aprsHopFixture, aprsRouteFixture, aprsStationFixture } from '../testing/aprsFixtures'

const STATION: RoutePoint = [-1, 52]
const RECEIVER: RoutePoint = [0, 51]
const DIGIPEATER: RoutePoint = [-0.4, 51.6]
const unplaced = aprsHopFixture({ callsign: 'MB7UZZ', latitude: null, longitude: null })

describe('route kinds', () => {
  it('tells a direct route from a relayed one, and a gateway from a digipeater', () => {
    const direct = aprsRouteFixture()
    const relayed = aprsRouteFixture([aprsHopFixture()])
    const gated = aprsRouteFixture([aprsHopFixture({ gateway: true })])
    expect([direct, relayed, gated].map(isDirectRoute)).toEqual([true, false, false])
    expect([direct, relayed, gated].map(isGatewayRoute)).toEqual([false, false, true])
  })
})

describe('latestRoutes', () => {
  it('keeps copies of the newest transmission and drops older routes', () => {
    const newest = aprsRouteFixture([], { last_heard_ms: 100_000 })
    const copy = aprsRouteFixture([aprsHopFixture()], { last_heard_ms: 80_000 })
    const older = aprsRouteFixture([], { last_heard_ms: 79_999 })
    expect(latestRoutes([newest, copy, older])).toEqual([newest, copy])
  })

  it('is empty with no routes', () => {
    expect(latestRoutes([])).toEqual([])
  })
})

describe('routeText', () => {
  it('names the relays in order', () => {
    expect(routeText(aprsRouteFixture())).toBe('DIRECT')
    expect(
      routeText(
        aprsRouteFixture([
          aprsHopFixture({ callsign: 'MB7UGW', gateway: true }),
          aprsHopFixture(),
          aprsHopFixture({ callsign: null }),
        ]),
      ),
    ).toBe('GATEWAY MB7UGW → MB7UAA → UNNAMED DIGIPEATER')
  })
})

describe('placedRelays', () => {
  it('lists only relays with both a name and a position', () => {
    const route = aprsRouteFixture([
      aprsHopFixture(),
      unplaced,
      aprsHopFixture({ longitude: null }),
      aprsHopFixture({ callsign: null }),
    ])
    expect(placedRelays(route)).toEqual([{ callsign: 'MB7UAA', position: DIGIPEATER }])
  })
})

describe('routeLegs', () => {
  it('draws a direct packet as one radio hop', () => {
    expect(routeLegs(aprsRouteFixture(), STATION, RECEIVER)).toEqual([
      { from: STATION, to: RECEIVER, inferred: false },
    ])
  })

  it('passes through each digipeater', () => {
    expect(routeLegs(aprsRouteFixture([aprsHopFixture()]), STATION, RECEIVER)).toEqual([
      { from: STATION, to: DIGIPEATER, inferred: false },
      { from: DIGIPEATER, to: RECEIVER, inferred: false },
    ])
  })

  it('infers only the leg that passes over an unplaced digipeater', () => {
    const route = aprsRouteFixture([unplaced, aprsHopFixture()])
    expect(routeLegs(route, STATION, RECEIVER).map((leg) => leg.inferred)).toEqual([true, false])
  })

  it('infers the leg into a gateway, which was not a radio hop', () => {
    const route = aprsRouteFixture([aprsHopFixture({ gateway: true })])
    expect(routeLegs(route, STATION, RECEIVER).map((leg) => leg.inferred)).toEqual([true, false])
  })

  it('starts at the first known point, and stops at the last', () => {
    const route = aprsRouteFixture([aprsHopFixture()])
    expect(routeLegs(route, null, RECEIVER)).toEqual([
      { from: DIGIPEATER, to: RECEIVER, inferred: false },
    ])
    expect(routeLegs(route, STATION, null)).toEqual([
      { from: STATION, to: DIGIPEATER, inferred: false },
    ])
    expect(routeLegs(aprsRouteFixture(), STATION, null)).toEqual([])
  })
})

describe('transmitterPosition', () => {
  const owner = aprsStationFixture({ callsign: 'G4OBJ', longitude: -1, latitude: 52 })
  const object = aprsStationFixture({ callsign: 'RALLY', kind: 'object', owner: 'G4OBJ' })

  it('is a station’s own position, and an object’s owner’s', () => {
    expect(transmitterPosition(owner, [])).toEqual([-1, 52])
    expect(transmitterPosition(object, [object, owner])).toEqual([-1, 52])
  })

  it('is unknown when the owner has not been heard, whatever shares its name', () => {
    const namesake = aprsStationFixture({ callsign: 'G4OBJ', kind: 'item' })
    expect(transmitterPosition(object, [object, namesake])).toBeNull()
  })
})
