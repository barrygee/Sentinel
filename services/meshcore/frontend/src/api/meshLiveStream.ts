import type { MeshNode, MeshPacket } from './meshTypes'

/** How the live stream is doing. `reconnecting` covers every wait after the first attempt. */
export type MeshStreamState = 'connecting' | 'live' | 'reconnecting'

/** What a host of the live stream is told. */
export interface MeshLiveStreamHandlers {
  /**
   * One hearing of a packet. The same packet comes again, with the same hash,
   * for each observer that hears it.
   */
  onPacket(packet: MeshPacket): void
  /** A node has announced itself, for the first time or again. */
  onNode(node: MeshNode): void
  /**
   * Called on every connection, the first included. The stream replays
   * nothing, so this is when to read `GET /nodes` and `GET /packets`.
   */
  onConnected(): void
  onStateChange?(state: MeshStreamState): void
}

/** An open live stream. */
export interface MeshLiveStream {
  /** Stop listening for good. No handler is called afterwards. */
  close(): void
}

/** Reconnect back-off after a refusal: doubles from the first delay up to the cap. */
export const MESH_RECONNECT_FIRST_DELAY_MS = 1_000
export const MESH_RECONNECT_MAX_DELAY_MS = 30_000

function parseEvent<Payload>(event: MessageEvent<string>): Payload | null {
  try {
    return JSON.parse(event.data) as Payload
  } catch {
    return null
  }
}

/**
 * Listen to a MeshCore API's live stream until {@link MeshLiveStream.close}.
 *
 * `baseUrl` is the client's own `baseUrl`. The browser reconnects a dropped
 * stream itself, but gives up on a refused one (a 503 while every stream slot
 * is taken, or while the server restarts behind a proxy), so that is retried
 * here.
 */
export function openMeshLiveStream(
  baseUrl: string,
  handlers: MeshLiveStreamHandlers,
): MeshLiveStream {
  let source: EventSource | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectDelayMs = MESH_RECONNECT_FIRST_DELAY_MS
  let state: MeshStreamState | null = null

  function setState(nextState: MeshStreamState): void {
    if (nextState === state) return
    state = nextState
    handlers.onStateChange?.(nextState)
  }

  function connect(): void {
    const opened = new EventSource(`${baseUrl}/live/stream`)
    source = opened
    opened.addEventListener('open', () => {
      reconnectDelayMs = MESH_RECONNECT_FIRST_DELAY_MS
      setState('live')
      handlers.onConnected()
    })
    opened.addEventListener('packet', (event) => {
      const packet = parseEvent<MeshPacket>(event as MessageEvent<string>)
      if (packet !== null) handlers.onPacket(packet)
    })
    opened.addEventListener('node', (event) => {
      const node = parseEvent<MeshNode>(event as MessageEvent<string>)
      if (node !== null) handlers.onNode(node)
    })
    opened.addEventListener('error', () => {
      setState('reconnecting')
      if (opened.readyState !== EventSource.CLOSED) return
      reconnectTimer = setTimeout(connect, reconnectDelayMs)
      reconnectDelayMs = Math.min(reconnectDelayMs * 2, MESH_RECONNECT_MAX_DELAY_MS)
    })
  }

  setState('connecting')
  connect()

  return {
    close: () => {
      if (reconnectTimer !== null) clearTimeout(reconnectTimer)
      source?.close()
    },
  }
}
