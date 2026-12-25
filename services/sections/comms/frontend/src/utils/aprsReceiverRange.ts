/** How far the APRS receiver is hearing: distances, bearings and the furthest stations. */
import { haversineNm } from '@sentinel/map-kit/utils/distanceUtils'
import { compassPoint } from '../filter/aprsReportCells'
import type { AprsStation } from '../stores/comms'
import { isDirectRoute, isGatewayRoute, type RoutePoint } from './aprsRoutes'

const KM_PER_NAUTICAL_MILE = 1.852

/** A heard station and how far it is from the receiver. */
export interface StationDistance {
  callsign: string
  distanceKm: number
}

/** What the receiver has heard within the retention window. */
export interface ReceiverRange {
  /** Stations heard at all (objects and items aren't stations). */
  heardCount: number
  /** Stations heard with no relay between. */
  directCount: number
  /** The furthest station heard direct; null with none, or no receiver position. */
  furthestDirect: StationDistance | null
  /** The furthest station heard only through digipeaters; null likewise. */
  furthestRelayed: StationDistance | null
}

/** Great-circle distance in km. */
export function distanceKm(from: RoutePoint, to: RoutePoint): number {
  return haversineNm(from[1], from[0], to[1], to[0]) * KM_PER_NAUTICAL_MILE
}

/** Initial bearing in degrees true, 0-360. */
export function bearingDegrees(from: RoutePoint, to: RoutePoint): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180
  const fromLatitude = toRadians(from[1])
  const toLatitude = toRadians(to[1])
  const longitudeDifference = toRadians(to[0] - from[0])
  const east = Math.sin(longitudeDifference) * Math.cos(toLatitude)
  const north =
    Math.cos(fromLatitude) * Math.sin(toLatitude) -
    Math.sin(fromLatitude) * Math.cos(toLatitude) * Math.cos(longitudeDifference)
  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360
}

/** A distance for display: one decimal under 10 km, whole km above. */
export function formatDistanceKm(kilometres: number): string {
  return `${kilometres < 10 ? kilometres.toFixed(1) : Math.round(kilometres)} KM`
}

/** How far a point is from the receiver and which way, e.g. "23 KM NNE". */
export function formatRangeFrom(receiver: RoutePoint, point: RoutePoint): string {
  const distance = formatDistanceKm(distanceKm(receiver, point))
  return `${distance} ${compassPoint(bearingDegrees(receiver, point))}`
}

/** A tracker with no GPS fix beacons 0°, 0°, which would win every "furthest". */
function hasRealPosition(station: AprsStation): boolean {
  return Math.abs(station.latitude) > 0.01 || Math.abs(station.longitude) > 0.01
}

/** The station furthest from the receiver, or null with none to measure. */
function furthest(stations: AprsStation[], receiver: RoutePoint | null): StationDistance | null {
  if (!receiver) return null
  return stations.filter(hasRealPosition).reduce<StationDistance | null>((best, station) => {
    const distance = distanceKm(receiver, [station.longitude, station.latitude])
    return best && best.distanceKm >= distance
      ? best
      : { callsign: station.callsign, distanceKm: distance }
  }, null)
}

/**
 * Sum up the receiver's range from the stations now held. Stations a gateway put
 * on air count as heard but take no part in the distances, since the radio never
 * carried their signal.
 */
export function receiverRange(entries: AprsStation[], receiver: RoutePoint | null): ReceiverRange {
  const stations = entries.filter((entry) => entry.kind === 'station')
  const direct = stations.filter((station) => station.routes.some(isDirectRoute))
  const relayed = stations.filter(
    (station) =>
      !station.routes.some(isDirectRoute) && station.routes.some((route) => !isGatewayRoute(route)),
  )
  return {
    heardCount: stations.length,
    directCount: direct.length,
    furthestDirect: furthest(direct, receiver),
    furthestRelayed: furthest(relayed, receiver),
  }
}
