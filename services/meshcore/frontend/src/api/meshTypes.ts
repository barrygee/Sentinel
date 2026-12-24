/**
 * The MeshCore live map's API shapes, as `sentinel_meshcore.api.router` sends them.
 */

/** How a packet source is doing; the same words Sentinel's KISS TNC feed uses. */
export type MeshSourceState = 'disabled' | 'invalid-config' | 'connecting' | 'live' | 'reconnecting'

/** One packet source: the companion radio or an MQTT broker. */
export interface MeshSourceStatus {
  id: string
  kind: 'companion' | 'mqtt'
  label: string
  state: MeshSourceState
  error: string | null
}

/** `GET <base>/status`: whether any source is set, and how each is doing. */
export interface MeshStatus {
  /** True when a companion or an enabled broker is set. */
  configured: boolean
  /** Why the host's configuration was refused, or null when it was accepted. */
  configError: string | null
  sources: MeshSourceStatus[]
}
