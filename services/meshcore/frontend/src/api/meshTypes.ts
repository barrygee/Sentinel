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
  /** Whether a password (the companion radio: its Bluetooth PIN) is saved. It is never sent itself. */
  passwordSet: boolean
}

/** The id the source of the MQTT broker `brokerId` has in {@link MeshStatus.sources}. */
export function mqttSourceId(brokerId: string): string {
  return `mqtt:${brokerId}`
}

/** The id the companion radio has in {@link MeshStatus.sources}. */
export const COMPANION_SOURCE_ID = 'companion'

/**
 * Where a companion radio's Bluetooth PIN is typed: into Sentinel, or into the
 * operating system's own window on the computer Sentinel runs on (macOS).
 */
export type BluetoothPinEntry = 'sentinel' | 'system'

/** A companion radio in Bluetooth range, not connected to anything. */
export interface NearbyRadio {
  address: string
  name: string
  /** Signal strength in dBm. */
  rssi: number
}

/** `GET <base>/status`: whether any source is set, and how each is doing. */
export interface MeshStatus {
  /** True when a companion or broker is set and enabled. */
  configured: boolean
  /** Why the host's configuration was refused, or null when it was accepted. */
  configError: string | null
  bluetoothPinEntry: BluetoothPinEntry
  sources: MeshSourceStatus[]
}

/** What a node says it is in its advert; `none` when it doesn't say, or says something newer. */
export type MeshNodeRole = 'none' | 'companion' | 'repeater' | 'room' | 'sensor'

/** What a packet carries. */
export type MeshPacketType =
  | 'req'
  | 'response'
  | 'txt_msg'
  | 'ack'
  | 'advert'
  | 'grp_txt'
  | 'grp_data'
  | 'anon_req'
  | 'path'
  | 'trace'
  | 'multipart'
  | 'control'
  | 'reserved_12'
  | 'reserved_13'
  | 'reserved_14'
  | 'raw_custom'

/** How a packet travels: flooded through every repeater, or sent direct along a known path. */
export type MeshRouteType = 'transport_flood' | 'flood' | 'direct' | 'transport_direct'

/** A node that has announced itself (`GET <base>/nodes`, and the live `node` event). */
export interface MeshNode {
  /** 64 lower-case hex digits. */
  publicKey: string
  name: string | null
  role: MeshNodeRole
  latitude: number | null
  longitude: number | null
  firstHeardAt: number
  /** Its last advert (Unix ms). */
  lastHeardAt: number
  /**
   * Its last advert, or the last packet it certainly passed on or received
   * (Unix ms). A live `node` event only knows of the advert, so this can be
   * earlier there than in `GET <base>/nodes`.
   */
  lastActiveAt: number
}

/** Two nodes, the second of which heard the first (`GET <base>/links`). */
export interface MeshLink {
  fromPublicKey: string
  toPublicKey: string
  /** Over the link's whole life, whatever `since` was asked for. */
  packetCount: number
  firstHeardAt: number
  lastHeardAt: number
}

/** One of several nodes an ambiguous stop may be. */
export interface MeshStopCandidate {
  publicKey: string
  name: string | null
}

/** One place on a packet's way, and the node believed to be there. */
export interface MeshRouteStop {
  kind: 'sender' | 'hop' | 'observer' | 'destination'
  /** What the packet called it: a key, the start of one, or a claimed name. */
  namedAs: string
  /** Null when nothing known fits, or nothing tells the candidates apart. */
  publicKey: string | null
  name: string | null
  latitude: number | null
  longitude: number | null
  /** True when the node is uncertain; `publicKey`, if set, is then only the best guess. */
  ambiguous: boolean
  candidates: MeshStopCandidate[]
}

/** A packet's way through the mesh, as one hearing shows it. */
export interface MeshRoute {
  /** `travelled`: it went this way. `ahead`: these stops were still to come when it was heard. */
  meaning: 'travelled' | 'ahead'
  stops: MeshRouteStop[]
}

/** One observer hearing a packet. */
export interface MeshHearing {
  sourceId: string
  observer: MeshRouteStop
  routeType: MeshRouteType
  /** The path as sent: each hop's key prefix. */
  path: string[]
  snr: number | null
  rssi: number | null
  receivedAt: number
  rawHex: string
  route: MeshRoute
}

/** The channel message a packet carried, when one of the keys opened it. */
export interface MeshPacketMessage {
  /** What the sender calls itself: anyone can claim any name. */
  senderName: string | null
  text: string
  /** Unix **seconds**, by the sender's own clock. */
  senderTimestamp: number
}

/** What is true of a packet whoever heard it. */
export interface MeshPacketFacts {
  /** 16 lower-case hex digits; every hearing of one packet has the same. */
  hash: string
  type: MeshPacketType
  channelName: string | null
  message: MeshPacketMessage | null
  observationCount: number
  firstHeardAt: number
  lastHeardAt: number
}

/** A packet with one hearing of it: a row of the log, or one live `packet` event. */
export interface MeshPacket extends MeshPacketFacts {
  sender: MeshRouteStop | null
  destination: MeshRouteStop | null
  hearing: MeshHearing
}

/** A packet with everything known about it (`GET <base>/packets/{hash}`). */
export interface MeshPacketDetail extends MeshPacketFacts {
  /** The decoded payload; its fields depend on the type. */
  details: Record<string, unknown>
  /** Every hearing, the first first. */
  hearings: MeshHearing[]
}

/** `GET <base>/packets`: packets, latest heard first. */
export interface MeshPacketPage {
  packets: MeshPacket[]
  /** Older packets may match too. */
  hasMore: boolean
}

/** Which packets to list. A packet must meet every filter given. */
export interface MeshPacketFilters {
  /** Public key of the node it came from. */
  sender?: string | undefined
  /** The name a channel message's sender claims. With `sender` too, either will do. */
  senderName?: string | undefined
  /** Public key of the node it is for, or of one that heard it. */
  receiver?: string | undefined
  /** Public key of a repeater on its path. */
  via?: string | undefined
  /** Public key of the observer that heard it. */
  observer?: string | undefined
  /** Any of these types; none given means every type. */
  types?: readonly MeshPacketType[] | undefined
  /** Heard since (Unix ms). */
  since?: number | undefined
  /** 1 to 500; the API's default is 100. */
  limit?: number | undefined
}

/** Which links to list. */
export interface MeshLinkFilters {
  /** Used since (Unix ms). */
  since?: number | undefined
  /** 1 to 10,000, busiest first; the API's default is 2,000. */
  limit?: number | undefined
}

/** A readable message (`GET <base>/messages`). */
export interface MeshMessage {
  id: number
  direction: 'in' | 'out'
  /** `acked`: the node it was for confirmed it. `unknown`: the radio never said whether it went. */
  status: 'received' | 'queued' | 'sent' | 'acked' | 'failed' | 'unknown'
  packetHash: string | null
  channelName: string | null
  peerPublicKey: string | null
  senderName: string | null
  text: string
  /** Unix **seconds**, by the sender's own clock. */
  senderTimestamp: number
  recordedAt: number
}

/** A place, in degrees. */
export interface MeshPosition {
  latitude: number
  longitude: number
}

/** A channel on the companion radio. */
export interface MeshSendingChannel {
  index: number
  name: string
  /** The scope its messages are limited to; empty leaves them to the radio's own setting. */
  scope: string
}

/** The connected companion radio, and whom it can write to. */
export interface MeshSendingRadio {
  name: string
  channels: MeshSendingChannel[]
  contacts: { publicKey: string; name: string | null }[]
  /** Longest text in UTF-8 bytes; a channel's is shorter, as it also carries the radio's name. */
  channelTextBytes: number
  directTextBytes: number
  /** The scope it falls back on, '' for none, or null when its firmware has no such setting. */
  defaultScope: string | null
}

/** Whether a message can be sent now. */
export interface MeshSending {
  /** False means sending is off: no username and password have been set for it. */
  loginSet: boolean
  /** Whether this browser has signed in to send. */
  signedIn: boolean
  /** The scopes a channel can be limited to, by name. */
  scopes: string[]
  /** Null while no companion radio is connected. */
  radio: MeshSendingRadio | null
}

/** Whom a message is for: a channel by its place on the radio and its name, or a contact. */
export type MeshMessageTarget =
  | { channelIndex: number; channelName: string }
  | { contactKey: string }

/** Which messages to list. */
export interface MeshMessageFilters {
  channel?: string | undefined
  /** Recorded since (Unix ms). */
  since?: number | undefined
  /** 1 to 500; the API's default is 100. */
  limit?: number | undefined
}

/** A companion radio that is connected, or was. */
export interface MeshRadio {
  publicKey: string
  name: string
  /** How it is, or was last, connected. */
  transport: 'ble' | 'serial' | 'tcp'
  connected: boolean
  /** Where it last said it is, or null when it had no location. */
  location: MeshPosition | null
  /** Whether it includes its location when it announces itself. */
  sharesLocation: boolean
  /** Unix milliseconds. */
  lastConnectedAt: number
}

/** Every radio that has been connected, and whether this browser can change the connected one. */
export interface MeshRadios {
  loginSet: boolean
  signedIn: boolean
  /** The one connected last first. */
  radios: MeshRadio[]
}
