/**
 * A satellite as the 3D globe draws it, built from the same
 * `{position, ground_track, footprint}` document the flat map uses
 * (`/api/space/iss`, `/api/space/satellite/<id>`). The globe doesn't read the
 * footprint (only the flat map does): it draws it as a circle on the sphere from the altitude
 * (`satelliteLayer.footprintRing`), which needs none of the flat map's
 * antimeridian splitting.
 *
 * Pure data: the renderer (`satelliteLayer.ts`) knows nothing about the API.
 */

/** Mean Earth radius in kilometres: altitudes are scaled against it. */
export const EARTH_RADIUS_KM = 6371

/** One point of an orbit: longitude and latitude in degrees, altitude in km. */
export type OrbitPoint = readonly [lon: number, lat: number, altKm: number]

/** One orbit of the track: 0 = the previous one, 1 = now, 2 and 3 = the next two. */
export interface GlobeOrbit {
  index: number
  points: OrbitPoint[]
}

/**
 * Where a satellite will be over the next orbit: the track's `orbit1`, which
 * starts at the moment the API answered, with `stepSeconds` between points.
 * The globe moves the satellite along it between polls instead of jumping.
 */
export interface SatellitePath {
  points: OrbitPoint[]
  stepSeconds: number
  /** When the reply arrived (`performance.now()` ms): the time of the first point. */
  startMs: number
}

/** A satellite's place at one moment. */
export interface SatellitePlace {
  lat: number
  lon: number
  altKm: number
}

/** Everything the globe draws for one satellite. */
export interface GlobeSatellite {
  noradId: string
  name: string
  lat: number
  lon: number
  altKm: number
  velocityKms: number
  orbits: GlobeOrbit[]
  /** Its path from the reply onward, or null when the reply has no usable orbit. */
  path: SatellitePath | null
  /** The Space section's selected satellite (highlighted, follows the map's toggles). */
  active: boolean
}

/** The part of the API's position the globe and flat map use. */
export interface SatellitePositionDocument {
  lon: number
  lat: number
  alt_km: number
  velocity_kms: number
  /** Heading in degrees clockwise from north (the flat map turns its marker to it). */
  track_deg?: number
}

/** The satellite document the Space API returns. */
export interface SatelliteDocument {
  position: SatellitePositionDocument
  ground_track: GeoJSON.FeatureCollection
  /** The ground the satellite can see, split at the antimeridian (the flat map draws it). */
  footprint?: GeoJSON.Polygon | GeoJSON.MultiPolygon
}

const ORBIT_PATTERN = /^orbit(\d)$/

/** The orbit that starts at the moment of the reply. */
const PATH_ORBIT = 'orbit1'

/**
 * The track's orbits with an altitude on every point. The backend sends
 * `[lon, lat, altKm]`; a point without one (an older backend) takes the
 * satellite's current altitude, which is close for a near-circular orbit.
 */
function orbitsFrom(track: GeoJSON.FeatureCollection, fallbackAltKm: number): GlobeOrbit[] {
  const orbits: GlobeOrbit[] = []
  for (const feature of track.features) {
    if (feature.geometry.type !== 'LineString') continue
    const name = (feature.properties as { track?: unknown } | null)?.track
    const match = typeof name === 'string' ? ORBIT_PATTERN.exec(name) : null
    if (!match) continue
    const points = feature.geometry.coordinates.map(
      ([lon, lat, altKm]) =>
        [lon ?? 0, lat ?? 0, Number.isFinite(altKm) ? altKm! : fallbackAltKm] as const,
    )
    orbits.push({ index: Number(match[1]), points })
  }
  return orbits
}

/**
 * The seconds between `orbit1`'s points. The backend sends them
 * (`properties.step_s`); an older backend doesn't, so they are estimated from
 * the orbital period of a circular orbit at this height and speed, which is
 * close for the near-circular orbits most satellites fly.
 */
function pathStepSeconds(
  track: GeoJSON.FeatureCollection,
  position: SatellitePositionDocument,
  pointCount: number,
): number {
  const feature = track.features.find(
    (each) => (each.properties as { track?: unknown } | null)?.track === PATH_ORBIT,
  )
  const sent = (feature?.properties as { step_s?: unknown } | null)?.step_s
  if (typeof sent === 'number' && sent > 0) return sent
  const periodSeconds =
    (2 * Math.PI * (EARTH_RADIUS_KM + position.alt_km)) / Math.max(0.1, position.velocity_kms)
  return periodSeconds / Math.max(1, pointCount - 1)
}

/**
 * Where a satellite is at `nowMs` (`performance.now()` time): along its path,
 * interpolated between the two points either side, or where the reply put it
 * when it has no path. Past the path's end it stays at the last point.
 */
export function placeAt(satellite: GlobeSatellite, nowMs: number): SatellitePlace {
  const path = satellite.path
  if (!path) return { lat: satellite.lat, lon: satellite.lon, altKm: satellite.altKm }
  const along = Math.max(0, (nowMs - path.startMs) / 1000 / path.stepSeconds)
  const index = Math.min(Math.floor(along), path.points.length - 1)
  const next = Math.min(index + 1, path.points.length - 1)
  const share = along - index
  const [lon, lat, altKm] = path.points[index]!
  const [nextLon, nextLat, nextAltKm] = path.points[next]!
  return {
    // Longitudes along a track are unwrapped (no jump at ±180), so a straight blend is safe.
    lon: lon + (nextLon - lon) * share,
    lat: lat + (nextLat - lat) * share,
    altKm: altKm + (nextAltKm - altKm) * share,
  }
}

/**
 * Builds the globe's view of one satellite from its API document.
 *
 * @param noradId the satellite's NORAD catalogue number.
 * @param name its display name.
 * @param document the API's `{position, ground_track, footprint}`.
 * @param active true for the Space section's selected satellite.
 * @param receivedAtMs when the reply arrived (`performance.now()` ms), the
 *   start of its path.
 */
export function toGlobeSatellite(
  noradId: string,
  name: string,
  document: SatelliteDocument,
  active: boolean,
  receivedAtMs: number,
): GlobeSatellite {
  const { position } = document
  const orbits = orbitsFrom(document.ground_track, position.alt_km)
  const pathOrbit = orbits.find((orbit) => orbit.index === 1)
  const path =
    pathOrbit && pathOrbit.points.length >= 2
      ? {
          points: pathOrbit.points,
          stepSeconds: pathStepSeconds(document.ground_track, position, pathOrbit.points.length),
          startMs: receivedAtMs,
        }
      : null
  return {
    noradId,
    name,
    lat: position.lat,
    lon: position.lon,
    altKm: position.alt_km,
    velocityKms: position.velocity_kms,
    orbits,
    path,
    active,
  }
}

/** Scene units above the surface for an altitude, at the globe's true scale. */
export function altitudeToHeight(altKm: number, globeRadius: number): number {
  return (Math.max(0, altKm) / EARTH_RADIUS_KM) * globeRadius
}
