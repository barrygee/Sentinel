import type { MeshStatus } from '../api/meshTypes'

/**
 * Why no packets can be arriving, in terms the operator can act on, or null
 * when at least one source is listening.
 */
export function sourceProblem(status: MeshStatus | null): string | null {
  if (status === null) return 'Checking the MeshCore sources…'
  if (status.configError) return 'The MeshCore settings can’t be used.'
  if (!status.configured) return 'No MeshCore source is set.'
  if (status.sources.some((source) => source.state === 'live')) return null
  const dropped = status.sources.find((source) => source.state === 'reconnecting')
  if (dropped) return `Can’t reach ${dropped.label}: ${dropped.error ?? 'no answer'}. Trying again.`
  return 'Connecting…'
}
