/**
 * The geometry every Space sky plot shares: a square SVG space with the
 * observer's zenith at the centre and the horizon as the outer ring.
 * Elevation maps linearly to radius; azimuth 0° (north) is up and grows
 * clockwise, as on a compass.
 */
import type { SkyPoint } from '../spacePassesUtils'

/** The SVG coordinate space (width and height). */
export const SKY_PLOT_SIZE = 200
/** The centre of the plot: the zenith (90° elevation). */
export const SKY_PLOT_CENTRE = SKY_PLOT_SIZE / 2
/** The radius of the horizon ring (0° elevation). */
export const SKY_PLOT_HORIZON_RADIUS = 88

/** The radius an elevation sits at: 90° (zenith) is 0, 0° (horizon) is the horizon ring. */
export function elevationRadius(elevationDeg: number): number {
  const clamped = Math.max(0, Math.min(90, elevationDeg))
  return SKY_PLOT_HORIZON_RADIUS * (1 - clamped / 90)
}

/** Where a look-angle lands in the plot's SVG space, as `[x, y]`. */
export function projectSkyPoint(point: SkyPoint): [number, number] {
  const radius = elevationRadius(point.el)
  // Turn so 0° points up rather than right.
  const angle = (point.az - 90) * (Math.PI / 180)
  return [SKY_PLOT_CENTRE + radius * Math.cos(angle), SKY_PLOT_CENTRE + radius * Math.sin(angle)]
}

/** A track as a `<polyline points>` string. */
export function skyTrackPolylinePoints(track: readonly SkyPoint[]): string {
  return track
    .map((point) =>
      projectSkyPoint(point)
        .map((coordinate) => coordinate.toFixed(1))
        .join(','),
    )
    .join(' ')
}
