/**
 * How an APRS station's packets reached the receiver, as the map draws it and
 * the FILTER pane words it. No Vue, no stores, no map.
 */
import type { AprsRoute, AprsRouteHop, AprsStation } from '../stores/comms'

/** A place on the map, as MapLibre takes it: longitude, then latitude. */
export type RoutePoint = [longitude: number, latitude: number]

/**
 * How long after one another copies of a single transmission can arrive.
 * Digipeaters repeat a packet within seconds; a station's next beacon is
 * normally at least half a minute away.
 */
const SAME_TRANSMISSION_MS = 20_000

/** One straight stretch of a drawn route. */
export interface RouteLeg {
  from: RoutePoint
  to: RoutePoint
  /**
   * True when the leg is not one known radio hop: a digipeater between its ends
   * has no known position, or a gateway brought the packet in from elsewhere.
   */
  inferred: boolean
}

/** A relay whose position is known. */
export interface RouteRelay {
  callsign: string
  position: RoutePoint
}

/** Whether the receiver heard the station itself, with no relay between. */
export function isDirectRoute(route: AprsRoute): boolean {
  return route.hops.length === 0
}

/** Whether the packet was put on air by a gateway, so the station itself was not heard. */
export function isGatewayRoute(route: AprsRoute): boolean {
  return route.hops.some((hop) => hop.gateway)
}

/**
 * The routes the station's newest transmission took. One beacon is often heard
 * several times, direct and from digipeaters; older routes are left out because
 * a moving station was somewhere else when it used them.
 */
export function latestRoutes(routes: AprsRoute[]): AprsRoute[] {
  const newestMs = Math.max(...routes.map((route) => route.last_heard_ms))
  return routes.filter((route) => newestMs - route.last_heard_ms <= SAME_TRANSMISSION_MS)
}

/** One relay in words. */
function hopText(hop: AprsRouteHop): string {
  const name = hop.callsign ?? 'UNNAMED DIGIPEATER'
  return hop.gateway ? `GATEWAY ${name}` : name
}

/** A route in words: "DIRECT", or its relays in order ("MB7UXX → MB7UYY"). */
export function routeText(route: AprsRoute): string {
  return isDirectRoute(route) ? 'DIRECT' : route.hops.map(hopText).join(' → ')
}

/** Where a relay is, or null when unknown. */
function hopPosition(hop: AprsRouteHop): RoutePoint | null {
  return hop.latitude === null || hop.longitude === null ? null : [hop.longitude, hop.latitude]
}

/** The relays of a route that can be placed on the map, in order. */
export function placedRelays(route: AprsRoute): RouteRelay[] {
  return route.hops.flatMap((hop) => {
    const position = hopPosition(hop)
    return hop.callsign !== null && position ? [{ callsign: hop.callsign, position }] : []
  })
}

/**
 * The legs of a route between the points whose position is known. A point with
 * none is passed over and the leg that spans it marked `inferred`, so the line
 * never claims a radio hop nobody knows happened.
 *
 * @param origin the transmitting station, or null when it has no known position
 * @param receiver the receiver, or null when it has no known position
 */
export function routeLegs(
  route: AprsRoute,
  origin: RoutePoint | null,
  receiver: RoutePoint | null,
): RouteLeg[] {
  const stops = [
    { position: origin, gateway: false },
    ...route.hops.map((hop) => ({ position: hopPosition(hop), gateway: hop.gateway })),
    { position: receiver, gateway: false },
  ]
  const legs: RouteLeg[] = []
  let previous: RoutePoint | null = null
  let inferred = false
  for (const { position, gateway } of stops) {
    if (gateway) inferred = true
    if (!position) {
      inferred = true
      continue
    }
    if (previous) legs.push({ from: previous, to: position, inferred })
    previous = position
    inferred = false
  }
  return legs
}

/**
 * Where the packets of a plotted entry were sent from: a station's own position,
 * or for an object or item that of the station that placed it (its own position is
 * the thing it describes). Null when that station's position isn't held.
 */
export function transmitterPosition(
  entry: AprsStation,
  stations: AprsStation[],
): RoutePoint | null {
  const sender =
    entry.kind === 'station'
      ? entry
      : stations.find((station) => station.kind === 'station' && station.callsign === entry.owner)
  return sender ? [sender.longitude, sender.latitude] : null
}
