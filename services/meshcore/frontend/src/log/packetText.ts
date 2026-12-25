import type { MeshHearing, MeshRouteStop } from '../api/meshTypes'

/** Enough of a key to tell nodes apart, for one that gives no name. */
const SHORT_KEY_DIGITS = 8

/** A node by its name, or the start of its key when it gives none. */
export function nodeLabel({ name, publicKey }: { name: string | null; publicKey: string }): string {
  return name?.trim() || publicKey.slice(0, SHORT_KEY_DIGITS)
}

/** A stop by its node's name, or by what the packet called it when the node isn't known. */
export function stopLabel({ name, publicKey, namedAs }: MeshRouteStop): string {
  if (publicKey !== null) return nodeLabel({ name, publicKey })
  // A key or part of one is cut short; a name someone claims is kept whole.
  return /^[0-9a-f]+$/.test(namedAs) ? namedAs.slice(0, SHORT_KEY_DIGITS) : namedAs
}

/** `1 hop`, `2 hops`. */
export function countLabel(count: number, singular: string): string {
  return `${count.toLocaleString()} ${singular}${count === 1 ? '' : 's'}`
}

/** How many repeaters the packet had passed, or still had ahead of it, when it was heard. */
export function hopsLabel({ route }: Pick<MeshHearing, 'route'>): string {
  const hopCount = route.stops.filter((stop) => stop.kind === 'hop').length
  if (route.meaning === 'ahead') return `${countLabel(hopCount, 'hop')} to go`
  return hopCount === 0 ? 'Heard directly' : countLabel(hopCount, 'hop')
}

/** A time of day to the second, by the operator's own clock. */
export function timeOfDay(timeMs: number): string {
  return new Date(timeMs).toLocaleTimeString(undefined, { hour12: false })
}

/** A date and time by the operator's own clock. */
export function dateAndTime(timeMs: number): string {
  return new Date(timeMs).toLocaleString(undefined, { hour12: false })
}

/** A length of time to a sensible precision: `240 ms`, `3.4 s`, `2 min`, `5 h`, `3 d`. */
export function durationLabel(durationMs: number): string {
  if (durationMs < 1_000) return `${Math.max(0, Math.round(durationMs))} ms`
  if (durationMs < 60_000) return `${(durationMs / 1_000).toFixed(1)} s`
  if (durationMs < 3_600_000) return `${Math.floor(durationMs / 60_000)} min`
  if (durationMs < 86_400_000) return `${Math.floor(durationMs / 3_600_000)} h`
  return `${Math.floor(durationMs / 86_400_000)} d`
}

/** How long ago something was: `just now`, `5 min ago`. */
export function ageLabel(ageMs: number): string {
  return ageMs < 60_000 ? 'just now' : `${durationLabel(ageMs)} ago`
}

/** A reading with its unit, or a dash when the observer gave none. */
export function readingLabel(reading: number | null, unit: string): string {
  return reading === null ? '–' : `${reading} ${unit}`
}
