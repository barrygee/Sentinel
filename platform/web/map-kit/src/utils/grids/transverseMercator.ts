/**
 * The transverse Mercator projection, on any ellipsoid: the maths under UTM (so
 * MGRS and USNG) and under the British National Grid.
 *
 * It is the Krüger series to 6th order in the third flattening, as in
 * C. F. F. Karney, "Transverse Mercator with an accuracy of a few nanometers"
 * (2011), equations 7–11, 35 and 36.
 */

/** The ellipsoid a projection is on, and its scale. */
export interface TransverseMercatorParameters {
  /** The ellipsoid's semi-major axis, metres. */
  readonly equatorialRadius: number
  /** The ellipsoid's flattening. */
  readonly flattening: number
  /** Scale on the central meridian. */
  readonly centralScale: number
}

/** A projected point, in metres from where the central meridian crosses the equator. */
export interface TransverseMercatorPoint {
  readonly east: number
  readonly north: number
}

/** A transverse Mercator projection and its inverse. */
export interface TransverseMercator {
  /** Project a position given as degrees east of the central meridian, and latitude. */
  project(longitudeOffset: number, latitude: number): TransverseMercatorPoint
  /** Turn a projected point back into [degrees east of the central meridian, latitude]. */
  unproject(east: number, north: number): [longitudeOffset: number, latitude: number]
}

/** Newton steps that take the inverse's latitude to full double precision. */
const LATITUDE_ITERATIONS = 4

const RADIANS_PER_DEGREE = Math.PI / 180

/** Set up the projection for an ellipsoid and scale. */
export function createTransverseMercator({
  equatorialRadius,
  flattening,
  centralScale,
}: TransverseMercatorParameters): TransverseMercator {
  const eccentricity = Math.sqrt(flattening * (2 - flattening))
  // The third flattening, which the series are written in.
  const thirdFlattening = flattening / (2 - flattening)

  /** A polynomial in the third flattening; `coefficients[0]` belongs to `firstPower`. */
  const flatteningSeries = (firstPower: number, coefficients: readonly number[]): number =>
    coefficients.reduce(
      (sum, coefficient, index) => sum + coefficient * thirdFlattening ** (firstPower + index),
      0,
    )

  // Metres on the grid per radian of the conformal sphere.
  const gridRadius =
    ((centralScale * equatorialRadius) / (1 + thirdFlattening)) *
    (1 + flatteningSeries(2, [1 / 4, 0, 1 / 64, 0, 1 / 256]))

  // Series from the conformal sphere to the grid (Karney's alpha 1–6).
  const toGridSeries = [
    flatteningSeries(1, [1 / 2, -2 / 3, 5 / 16, 41 / 180, -127 / 288, 7891 / 37800]),
    flatteningSeries(2, [13 / 48, -3 / 5, 557 / 1440, 281 / 630, -1983433 / 1935360]),
    flatteningSeries(3, [61 / 240, -103 / 140, 15061 / 26880, 167603 / 181440]),
    flatteningSeries(4, [49561 / 161280, -179 / 168, 6601661 / 7257600]),
    flatteningSeries(5, [34729 / 80640, -3418889 / 1995840]),
    flatteningSeries(6, [212378941 / 319334400]),
  ]

  // Series from the grid back to the conformal sphere (Karney's beta 1–6).
  const fromGridSeries = [
    flatteningSeries(1, [1 / 2, -2 / 3, 37 / 96, -1 / 360, -81 / 512, 96199 / 604800]),
    flatteningSeries(2, [1 / 48, 1 / 15, -437 / 1440, 46 / 105, -1118711 / 3870720]),
    flatteningSeries(3, [17 / 480, -37 / 840, -209 / 4480, 5569 / 90720]),
    flatteningSeries(4, [4397 / 161280, -11 / 504, -830251 / 7257600]),
    flatteningSeries(5, [4583 / 161280, -108847 / 3991680]),
    flatteningSeries(6, [20648693 / 638668800]),
  ]

  return {
    project(longitudeOffset, latitude) {
      const offsetRadians = longitudeOffset * RADIANS_PER_DEGREE
      const sinLatitude = Math.sin(latitude * RADIANS_PER_DEGREE)
      // Tangent of the conformal latitude.
      const conformalTangent = Math.sinh(
        Math.atanh(sinLatitude) - eccentricity * Math.atanh(eccentricity * sinLatitude),
      )
      const sphereNorth = Math.atan2(conformalTangent, Math.cos(offsetRadians))
      const sphereEast = Math.asinh(
        Math.sin(offsetRadians) / Math.hypot(conformalTangent, Math.cos(offsetRadians)),
      )
      let gridNorth = sphereNorth
      let gridEast = sphereEast
      toGridSeries.forEach((coefficient, index) => {
        const multiple = 2 * (index + 1)
        gridNorth +=
          coefficient * Math.sin(multiple * sphereNorth) * Math.cosh(multiple * sphereEast)
        gridEast +=
          coefficient * Math.cos(multiple * sphereNorth) * Math.sinh(multiple * sphereEast)
      })
      return { east: gridRadius * gridEast, north: gridRadius * gridNorth }
    },

    unproject(east, north) {
      const gridNorth = north / gridRadius
      const gridEast = east / gridRadius
      let sphereNorth = gridNorth
      let sphereEast = gridEast
      fromGridSeries.forEach((coefficient, index) => {
        const multiple = 2 * (index + 1)
        sphereNorth -= coefficient * Math.sin(multiple * gridNorth) * Math.cosh(multiple * gridEast)
        sphereEast -= coefficient * Math.cos(multiple * gridNorth) * Math.sinh(multiple * gridEast)
      })
      const conformalTangent =
        Math.sin(sphereNorth) / Math.hypot(Math.sinh(sphereEast), Math.cos(sphereNorth))
      const offsetRadians = Math.atan2(Math.sinh(sphereEast), Math.cos(sphereNorth))

      // Conformal latitude back to geographic latitude, by Newton's method on its tangent.
      const eccentricitySquared = eccentricity ** 2
      let latitudeTangent = conformalTangent
      for (let iteration = 0; iteration < LATITUDE_ITERATIONS; iteration++) {
        const latitudeSecant = Math.hypot(1, latitudeTangent)
        const correction = Math.sinh(
          eccentricity * Math.atanh((eccentricity * latitudeTangent) / latitudeSecant),
        )
        const estimate = latitudeTangent * Math.hypot(1, correction) - correction * latitudeSecant
        latitudeTangent +=
          ((conformalTangent - estimate) / Math.hypot(1, estimate)) *
          ((1 + (1 - eccentricitySquared) * latitudeTangent ** 2) /
            ((1 - eccentricitySquared) * latitudeSecant))
      }
      return [offsetRadians / RADIANS_PER_DEGREE, Math.atan(latitudeTangent) / RADIANS_PER_DEGREE]
    },
  }
}
