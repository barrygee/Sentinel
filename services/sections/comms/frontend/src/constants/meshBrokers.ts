/**
 * The MeshCore MQTT brokers setting (`comms.meshBrokers`): its shape, defaults
 * and checks. The client-side twin of `backend/platform/mesh_brokers.py`, so a
 * mistake is explained beside its field before anything is saved.
 */

/** How a broker is reached: plain MQTT, MQTT over TLS, or MQTT over secure WebSockets. */
export type MeshBrokerTransport = 'tcp' | 'tls' | 'wss'

/** One broker as the setting stores it. Its password is never part of it. */
export interface MeshBroker {
  id: string
  label: string
  host: string
  port: number
  transport: MeshBrokerTransport
  websocketPath: string
  username: string
  topic: string
  enabled: boolean
}

/** The fields that can be wrong, each with the message to show under it. */
export type MeshBrokerErrors = Partial<Record<'host' | 'port' | 'websocketPath' | 'topic', string>>

export const MAX_MESH_BROKERS = 8
export const DEFAULT_MESH_TOPIC = 'meshcore/+/+/packets'
export const DEFAULT_WEBSOCKET_PATH = '/mqtt'

/** The usual port of each transport. */
export const DEFAULT_MESH_BROKER_PORTS: Record<MeshBrokerTransport, number> = {
  tcp: 1883,
  tls: 8883,
  wss: 443,
}

export const MESH_BROKER_TRANSPORTS: ReadonlyArray<{ value: MeshBrokerTransport; label: string }> =
  [
    { value: 'tcp', label: 'TCP' },
    { value: 'tls', label: 'TLS' },
    { value: 'wss', label: 'WSS' },
  ]

/** A bare host name or IP address: no scheme, port or path. */
export const MESH_HOST_PATTERN = /^([A-Za-z0-9.-]{1,253}|\[?[0-9A-Fa-f:.]{2,45}\]?)$/
const WEBSOCKET_PATH_PATTERN = /^\/[!-~]*$/

/** A new broker with nothing filled in, under an id no broker in `existing` has. */
export function newMeshBroker(existing: readonly MeshBroker[]): MeshBroker {
  const usedIds = new Set(existing.map((broker) => broker.id))
  let stamp = Date.now()
  while (usedIds.has(`broker-${stamp.toString(36)}`)) stamp += 1
  return {
    id: `broker-${stamp.toString(36)}`,
    label: '',
    host: '',
    port: DEFAULT_MESH_BROKER_PORTS.tcp,
    transport: 'tcp',
    websocketPath: DEFAULT_WEBSOCKET_PATH,
    username: '',
    topic: DEFAULT_MESH_TOPIC,
    enabled: true,
  }
}

/** The stored setting as a broker list, with defaults for fields a hand-edited file left out. */
export function readMeshBrokers(stored: unknown): MeshBroker[] {
  if (!Array.isArray(stored)) return []
  return stored
    .filter((entry): entry is Partial<MeshBroker> => typeof entry === 'object' && entry !== null)
    .filter((entry) => typeof entry.id === 'string' && typeof entry.host === 'string')
    .map((entry) => ({ ...newMeshBroker([]), ...entry }))
}

/** The broker as it is saved: text trimmed, and a blank topic or path back to its default. */
export function tidyMeshBroker(broker: MeshBroker): MeshBroker {
  return {
    ...broker,
    label: broker.label.trim(),
    host: broker.host.trim(),
    username: broker.username.trim(),
    topic: broker.topic.trim() || DEFAULT_MESH_TOPIC,
    websocketPath: broker.websocketPath.trim() || DEFAULT_WEBSOCKET_PATH,
  }
}

/** The address a saved password belongs to; the backend drops the password when it changes. */
export function meshBrokerAddress(broker: MeshBroker): string {
  const path = broker.transport === 'wss' ? broker.websocketPath : ''
  return `${broker.transport}://${broker.host.toLowerCase()}:${broker.port}${path}`
}

function topicError(topic: string): string | undefined {
  const levels = topic.split('/')
  const hashIndex = levels.findIndex((level) => level.includes('#'))
  if (hashIndex !== -1 && (levels[hashIndex] !== '#' || hashIndex !== levels.length - 1)) {
    return '# can only be the whole last part of a topic'
  }
  if (levels.some((level) => level.includes('+') && level !== '+')) {
    return '+ must be a whole part of a topic, e.g. meshcore/+/+/packets'
  }
  return /\s/.test(topic) ? 'A topic can’t contain spaces' : undefined
}

/** What is wrong with a tidied broker, by field; empty when it can be saved. */
export function meshBrokerErrors(broker: MeshBroker): MeshBrokerErrors {
  const errors: MeshBrokerErrors = {}
  if (!broker.host) errors.host = 'Enter the broker’s host name or IP address'
  else if (!MESH_HOST_PATTERN.test(broker.host)) {
    errors.host = 'Only the host name or IP address, without mqtt://, a port or a path'
  }
  if (!Number.isInteger(broker.port) || broker.port < 1 || broker.port > 65535) {
    errors.port = 'Enter a port from 1 to 65535'
  }
  if (broker.transport === 'wss' && !WEBSOCKET_PATH_PATTERN.test(broker.websocketPath)) {
    errors.websocketPath = 'Start the path with /, without spaces'
  }
  const topicProblem = topicError(broker.topic)
  if (topicProblem) errors.topic = topicProblem
  return errors
}
