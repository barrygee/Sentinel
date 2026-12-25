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
  /** Valid packets heard since the source was started. */
  packets: number
  /** When the last of them arrived (Unix ms), or null for none yet. */
  lastPacketAt: number | null
  /** When a dropped connection is tried again (Unix ms), or null while it isn't waiting. */
  nextAttemptAt: number | null
  /** Whether a broker has a saved password. The password itself is never sent. */
  passwordSet: boolean
}

/** The id the source of the MQTT broker `brokerId` has in {@link MeshStatus.sources}. */
export function mqttSourceId(brokerId: string): string {
  return `mqtt:${brokerId}`
}

/** `GET <base>/status`: whether any source is set, and how each is doing. */
export interface MeshStatus {
  /** True when a companion or an enabled broker is set. */
  configured: boolean
  /** Why the host's configuration was refused, or null when it was accepted. */
  configError: string | null
  sources: MeshSourceStatus[]
}
