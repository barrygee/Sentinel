/**
 * The flat map's ground-track fade: the orbits ahead (1-3) start at
 * {@link TRACK_FADE_START_OPACITY} and ease down to nothing at the end of the
 * third, as the 3D globe draws them (globe/satelliteLayer.ts). A fixed
 * opacity per orbit left a visible step at each join, which looked like the
 * line suddenly getting thinner.
 *
 * Each orbit stays its own feature (its longitudes run past ±180°, so joining
 * them would carry the line off the map's world copies), and each gets a
 * `line-gradient` covering its third of the one overall fade. The opacity
 * where one orbit ends is exactly where the next begins, so the joins don't
 * show. A `line-gradient` needs its source added with `lineMetrics: true`.
 */
import type { ExpressionSpecification } from 'maplibre-gl'

/** The opacity the track ahead starts at (the old current orbit's). */
export const TRACK_FADE_START_OPACITY = 0.8

/** The orbits ahead, which share the fade; orbit 0 (already flown) is drawn dotted instead. */
export const FADING_ORBITS = [1, 2, 3] as const
export type FadingOrbit = (typeof FADING_ORBITS)[number]

/**
 * Gradient stops per orbit. Between stops the opacity is interpolated
 * linearly, so eight per third keeps the ease's curve smooth.
 */
const STOPS_PER_ORBIT = 8

/**
 * The opacity at `along` (0 = start of orbit 1, 1 = end of orbit 3): full
 * strength easing down through the middle and flattening to nothing at the
 * end (a smoothstep), so the fade has no corner anywhere along it.
 */
export function trackFadeOpacity(along: number): number {
  const clamped = Math.min(1, Math.max(0, along))
  return TRACK_FADE_START_OPACITY * (1 - clamped * clamped * (3 - 2 * clamped))
}

/** `#rrggbb` as `rgba(r, g, b, alpha)`, for a gradient stop. */
function withAlpha(hexColour: string, alpha: number): string {
  const red = Number.parseInt(hexColour.slice(1, 3), 16)
  const green = Number.parseInt(hexColour.slice(3, 5), 16)
  const blue = Number.parseInt(hexColour.slice(5, 7), 16)
  return `rgba(${red}, ${green}, ${blue}, ${Number(alpha.toFixed(4))})`
}

/**
 * The `line-gradient` for one orbit ahead: its third of the overall fade, in
 * `hexColour` (`#rrggbb`), along the line's length (`line-progress`).
 */
export function trackFadeGradient(hexColour: string, orbit: FadingOrbit): ExpressionSpecification {
  const stops: Array<number | string> = []
  for (let stop = 0; stop <= STOPS_PER_ORBIT; stop++) {
    const progress = stop / STOPS_PER_ORBIT
    const along = (orbit - 1 + progress) / FADING_ORBITS.length
    stops.push(progress, withAlpha(hexColour, trackFadeOpacity(along)))
  }
  return ['interpolate', ['linear'], ['line-progress'], ...stops] as ExpressionSpecification
}
