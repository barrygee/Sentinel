/**
 * Globe geometry: where a latitude/longitude sits on the 3D sphere, and back.
 *
 * Ported from the sentinel-site header globe (`V`/`toLL`/`sunVec`), so the
 * axes match three.js's `SphereGeometry` texture coordinates: an
 * equirectangular texture drawn with longitude -180 at its left edge lands on
 * the right place without any rotation.
 */
import { Vector3 } from 'three'

/** The globe's radius in scene units. Everything else is sized from it. */
export const GLOBE_RADIUS = 100

/** Degrees to radians. */
export const DEGREES_TO_RADIANS = Math.PI / 180

/** A latitude/longitude pair in degrees. */
export interface LatLon {
  lat: number
  lon: number
}

/**
 * The scene position of a point on (or above) the globe.
 *
 * @param lat latitude in degrees.
 * @param lon longitude in degrees.
 * @param heightAboveSurface extra radius in scene units (0 = on the surface).
 * @param target optional vector to write into, to avoid an allocation per call.
 */
export function latLonToVector(
  lat: number,
  lon: number,
  heightAboveSurface = 0,
  target: Vector3 = new Vector3(),
): Vector3 {
  const polarAngle = (90 - lat) * DEGREES_TO_RADIANS
  const azimuth = (lon + 180) * DEGREES_TO_RADIANS
  const radius = GLOBE_RADIUS + heightAboveSurface
  return target.set(
    -radius * Math.cos(azimuth) * Math.sin(polarAngle),
    radius * Math.cos(polarAngle),
    radius * Math.sin(azimuth) * Math.sin(polarAngle),
  )
}

/** The latitude/longitude under a scene position (its length is ignored). */
export function vectorToLatLon(position: Vector3): LatLon {
  const direction = position.clone().normalize()
  const lat = 90 - Math.acos(direction.y) / DEGREES_TO_RADIANS
  return {
    lat,
    lon: wrapLongitude(Math.atan2(direction.z, -direction.x) / DEGREES_TO_RADIANS - 180),
  }
}

/** A longitude brought into -180..180. */
export function wrapLongitude(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180
}

/** Days since the J2000.0 epoch (2000-01-01 12:00 TT, taken as UTC: close enough here). */
function daysSinceJ2000(date: Date): number {
  return date.getTime() / 864e5 + 2440587.5 - 2451545
}

/**
 * The ground point under a body at right ascension/declination (degrees) at
 * `days` since J2000: the declination is the latitude, and the longitude is
 * the right ascension less Greenwich sidereal time.
 */
function groundPointUnder(rightAscension: number, declination: number, days: number): LatLon {
  const siderealHours = (18.697374558 + 24.06570982441908 * days) % 24
  return { lat: declination, lon: wrapLongitude(rightAscension - siderealHours * 15) }
}

/**
 * Right ascension and declination (degrees) of a point at ecliptic longitude
 * and latitude (radians), for the obliquity at `days` since J2000.
 */
function eclipticToEquatorial(
  eclipticLongitude: number,
  eclipticLatitude: number,
  days: number,
): { rightAscension: number; declination: number } {
  const obliquity = (23.439 - 3.6e-7 * days) * DEGREES_TO_RADIANS
  const rightAscension =
    Math.atan2(
      Math.sin(eclipticLongitude) * Math.cos(obliquity) -
        Math.tan(eclipticLatitude) * Math.sin(obliquity),
      Math.cos(eclipticLongitude),
    ) / DEGREES_TO_RADIANS
  const declination =
    Math.asin(
      Math.sin(eclipticLatitude) * Math.cos(obliquity) +
        Math.cos(eclipticLatitude) * Math.sin(obliquity) * Math.sin(eclipticLongitude),
    ) / DEGREES_TO_RADIANS
  return { rightAscension, declination }
}

/**
 * The point on Earth with the Sun directly overhead at `date` (a low-precision
 * solar ephemeris, good to a fraction of a degree, which is all a day/night
 * shading needs).
 */
export function subsolarPoint(date: Date): LatLon {
  const days = daysSinceJ2000(date)
  const meanAnomaly = (357.529 + 0.98560028 * days) * DEGREES_TO_RADIANS
  const meanLongitude = 280.459 + 0.98564736 * days
  const eclipticLongitude =
    (meanLongitude + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) *
    DEGREES_TO_RADIANS
  const { rightAscension, declination } = eclipticToEquatorial(eclipticLongitude, 0, days)
  return groundPointUnder(rightAscension, declination, days)
}

/** Where the Moon is: the ground point under it and its distance from Earth's centre. */
export interface MoonPosition extends LatLon {
  distanceKm: number
}

/** Earth's equatorial radius in km, the unit the lunar parallax is measured in. */
const EARTH_EQUATORIAL_RADIUS_KM = 6378.14

/** `amplitude` × sin of an angle given in degrees: the shape of every ephemeris term. */
function sineTerm(amplitude: number, degrees: number): number {
  return amplitude * Math.sin(degrees * DEGREES_TO_RADIANS)
}

/** `amplitude` × cos of an angle given in degrees. */
function cosineTerm(amplitude: number, degrees: number): number {
  return amplitude * Math.cos(degrees * DEGREES_TO_RADIANS)
}

/**
 * The point on Earth with the Moon directly overhead at `date`, and how far
 * away it is. The Astronomical Almanac's low-precision lunar series: good to
 * about 0.3° in position and 0.2% in distance, far finer than a 0.5°-wide disc
 * on screen needs. Geocentric (no parallax for the viewer's own spot).
 */
export function sublunarPoint(date: Date): MoonPosition {
  const days = daysSinceJ2000(date)
  const centuries = days / 36525
  const eclipticLongitude =
    218.32 +
    481267.881 * centuries +
    sineTerm(6.29, 135.0 + 477198.87 * centuries) +
    sineTerm(-1.27, 259.3 - 413335.36 * centuries) +
    sineTerm(0.66, 235.7 + 890534.22 * centuries) +
    sineTerm(0.21, 269.9 + 954397.74 * centuries) +
    sineTerm(-0.19, 357.5 + 35999.05 * centuries) +
    sineTerm(-0.11, 186.5 + 966404.03 * centuries)
  const eclipticLatitude =
    sineTerm(5.13, 93.3 + 483202.02 * centuries) +
    sineTerm(0.28, 228.2 + 960400.89 * centuries) +
    sineTerm(-0.28, 318.3 + 6003.15 * centuries) +
    sineTerm(-0.17, 217.6 - 407332.21 * centuries)
  // Horizontal parallax: the angle Earth's radius covers seen from the Moon.
  const parallax =
    0.9508 +
    cosineTerm(0.0518, 135.0 + 477198.87 * centuries) +
    cosineTerm(0.0095, 259.3 - 413335.36 * centuries) +
    cosineTerm(0.0078, 235.7 + 890534.22 * centuries) +
    cosineTerm(0.0028, 269.9 + 954397.74 * centuries)
  const { rightAscension, declination } = eclipticToEquatorial(
    eclipticLongitude * DEGREES_TO_RADIANS,
    eclipticLatitude * DEGREES_TO_RADIANS,
    days,
  )
  return {
    ...groundPointUnder(rightAscension, declination, days),
    distanceKm: EARTH_EQUATORIAL_RADIUS_KM / Math.sin(parallax * DEGREES_TO_RADIANS),
  }
}
