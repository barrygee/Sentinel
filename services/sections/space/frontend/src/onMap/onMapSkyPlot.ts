/**
 * Pure helpers for the ON THE MAP sky plot: which pass each satellite shows,
 * where it is on that pass now, and which satellite is highlighted.
 */
import type { AccPass, SkyPoint } from '../spacePassesUtils'

/**
 * The pass a satellite's arc shows: the one under way, else the next to rise.
 *
 * @param passes the satellite's passes, soonest first.
 * @returns that pass, or null when none is left.
 */
export function currentOrNextPass(passes: readonly AccPass[], nowMs: number): AccPass | null {
  const underWay = passes.find((pass) => nowMs >= pass.aos_unix_ms && nowMs <= pass.los_unix_ms)
  return underWay ?? passes.find((pass) => pass.aos_unix_ms > nowMs) ?? null
}

/** Whether the pass is under way at `nowMs`. */
export function isPassUnderWay(pass: AccPass, nowMs: number): boolean {
  return nowMs >= pass.aos_unix_ms && nowMs <= pass.los_unix_ms
}

/**
 * Where the satellite is on its pass now, read off the arc. The backend
 * samples the arc evenly in time from AOS to LOS, so the time elapsed picks
 * the two samples either side and the position is eased between them. Saves
 * polling each satellite's look-angles just to place a dot.
 *
 * @returns the look-angle, or null when the pass isn't under way or has no arc.
 */
export function liveSkyPointOnPass(pass: AccPass, nowMs: number): SkyPoint | null {
  const track = pass.sky_track
  if (!track || track.length < 2 || !isPassUnderWay(pass, nowMs)) return null
  const span = pass.los_unix_ms - pass.aos_unix_ms
  const position = span > 0 ? ((nowMs - pass.aos_unix_ms) / span) * (track.length - 1) : 0
  const beforeIndex = Math.min(Math.floor(position), track.length - 2)
  const fraction = position - beforeIndex
  const before = track[beforeIndex]!
  const after = track[beforeIndex + 1]!
  // Take the short way round when the arc crosses north (359° → 1°).
  let azimuthStep = after.az - before.az
  if (azimuthStep > 180) azimuthStep -= 360
  if (azimuthStep < -180) azimuthStep += 360
  return {
    az: (before.az + azimuthStep * fraction + 360) % 360,
    el: before.el + (after.el - before.el) * fraction,
  }
}

/**
 * The satellite the plot highlights: the one pointed at on the map, globe or
 * list, else the selected one, else the first. Only a satellite on the map
 * can be highlighted; one with no pass to draw still can, so pointing at it
 * says it has none rather than leaving the last highlight up.
 *
 * @param noradIds the satellites on the map, selected first.
 * @returns its NORAD id, or null when none is on the map.
 */
export function highlightedNoradId(
  noradIds: readonly string[],
  hoveredNoradId: string | null,
  selectedNoradId: string | null,
): string | null {
  if (hoveredNoradId && noradIds.includes(hoveredNoradId)) return hoveredNoradId
  if (selectedNoradId && noradIds.includes(selectedNoradId)) return selectedNoradId
  return noradIds[0] ?? null
}
