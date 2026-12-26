import type {
  MeshLink,
  MeshLinkFilters,
  MeshMessage,
  MeshMessageFilters,
  MeshMessageTarget,
  MeshNode,
  MeshPacketDetail,
  MeshPacketFilters,
  MeshPacketPage,
  MeshPosition,
  MeshRadios,
  MeshSending,
  MeshStatus,
  NearbyRadio,
} from './meshTypes'

/** The calls the MeshCore live map makes, bound to one host's API base URL. */
export interface MeshApi {
  /** The base URL every call is made under, e.g. `/api/comms/mesh`. */
  readonly baseUrl: string
  /** Whether a source is set and how each source is doing. */
  getStatus(): Promise<MeshStatus>
  /** Save a configured broker's password; an empty one forgets the saved password. */
  saveBrokerPassword(brokerId: string, password: string): Promise<void>
  /**
   * Look for companion radios over Bluetooth for a few seconds, strongest first. A
   * {@link MeshApiError} carries the reason when this computer's Bluetooth can't be used.
   */
  scanForRadios(): Promise<NearbyRadio[]>
  /** Save the configured Bluetooth radio's PIN; an empty one forgets the saved PIN. */
  saveRadioPin(pin: string): Promise<void>
  /** Every node that has announced itself, latest heard first, with or without a position. */
  listNodes(): Promise<MeshNode[]>
  /** The links packets certainly passed over, busiest first. */
  listLinks(filters?: MeshLinkFilters): Promise<MeshLink[]>
  /** The latest packets meeting every filter, each with the first hearing that does. */
  listPackets(filters?: MeshPacketFilters): Promise<MeshPacketPage>
  /** One packet with every hearing of it; a {@link MeshApiError} of 404 when it isn't kept. */
  getPacket(packetHash: string): Promise<MeshPacketDetail>
  /** The readable messages, newest first. */
  listMessages(filters?: MeshMessageFilters): Promise<MeshMessage[]>
  /** Whether sending is on, and the channels and contacts of the connected radio. */
  getSending(): Promise<MeshSending>
  /**
   * Set the username and password sending needs, change them, or (with an empty new password) turn
   * sending off. The current password is needed once there is one. This browser can then send;
   * every other must sign in again. A {@link MeshApiError} of 403 is a wrong current password.
   */
  saveSendingLogin(currentPassword: string, username: string, newPassword: string): Promise<void>
  /**
   * Transmit one message, once, and return the record of it. A {@link MeshApiError} carries the
   * reason when it isn't sent: 403 is a browser that must {@link signInToSend} first, and 504 that
   * it may have been sent after all.
   */
  sendMessage(target: MeshMessageTarget, text: string): Promise<MeshMessage>
  /** Sign in once, so that this browser can send from then on. 403 is a wrong username or password. */
  signInToSend(username: string, password: string): Promise<void>
  /** Add a scope for channels to use. A {@link MeshApiError} of 409 says why the name won't do. */
  addScope(name: string): Promise<void>
  /** Remove a scope. A {@link MeshApiError} of 409 names the channel that still uses it. */
  removeScope(name: string): Promise<void>
  /** Limit a channel's messages to a scope in the list; an empty one is the radio's own setting. */
  setChannelScope(channelIndex: number, channelName: string, scope: string): Promise<void>
  /** Set the scope the companion radio falls back on; an empty one is none. */
  setDefaultScope(scope: string): Promise<void>
  /** The companion radios that have been connected, with their locations. */
  listRadios(): Promise<MeshRadios>
  /** Take a radio that isn't connected off that list. */
  forgetRadio(publicKey: string): Promise<void>
  /** Set the connected radio's own location, or remove it with null. */
  setRadioLocation(publicKey: string, location: MeshPosition | null): Promise<void>
}

/** Raised when the API answers with an error status, carrying that status. */
export class MeshApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Why, in the API's own words, when it said. */
    readonly reason: string | null = null,
  ) {
    super(message)
    this.name = 'MeshApiError'
  }
}

type QueryValue = string | number | readonly string[] | undefined

/** `?name=value…` for the values given (a list repeats its name), or `''` for none. */
function queryString(parameters: Record<string, QueryValue>): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(parameters)) {
    if (value === undefined) continue
    for (const item of typeof value === 'object' ? value : [value]) query.append(name, String(item))
  }
  return query.size > 0 ? `?${query}` : ''
}

/**
 * Build the API client for one host. Sentinel's COMMS section passes
 * `/api/comms/mesh`; the standalone app passes `/api/mesh`. A trailing slash
 * on `baseUrl` is ignored. Without `fetchImpl`, the global `fetch` is looked
 * up on each call rather than when the client is made, because hosts build
 * their client at import time.
 */
export function createMeshApi(baseUrl: string, fetchImpl?: typeof fetch): MeshApi {
  const base = baseUrl.replace(/\/+$/, '')

  async function getJson<ResponseBody>(
    path: string,
    parameters: Record<string, QueryValue> = {},
  ): Promise<ResponseBody> {
    const request = fetchImpl ?? globalThis.fetch
    const response = await request(`${base}${path}${queryString(parameters)}`, {
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) {
      throw new MeshApiError(response.status, `MeshCore API ${path} answered ${response.status}`)
    }
    return (await response.json()) as ResponseBody
  }

  /** Make a change, and return the answer's body (null when it has none). */
  async function sendJson(
    method: 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    const request = fetchImpl ?? globalThis.fetch
    const response = await request(`${base}${path}`, {
      method,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
    const answer: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const reason = (answer as { detail?: unknown } | null)?.detail
      throw new MeshApiError(
        response.status,
        `MeshCore API ${path} answered ${response.status}`,
        typeof reason === 'string' ? reason : null,
      )
    }
    return answer
  }

  async function scanForRadios(): Promise<NearbyRadio[]> {
    const answer = (await sendJson('POST', '/companion/scan')) as { radios?: NearbyRadio[] } | null
    return answer?.radios ?? []
  }

  return {
    baseUrl: base,
    getStatus: () => getJson<MeshStatus>('/status'),
    saveBrokerPassword: async (brokerId, password) => {
      await sendJson('PUT', `/brokers/${encodeURIComponent(brokerId)}/password`, { password })
    },
    scanForRadios,
    saveRadioPin: async (pin) => {
      await sendJson('PUT', '/companion/pin', { pin })
    },
    listNodes: async () => (await getJson<{ nodes: MeshNode[] }>('/nodes')).nodes,
    listLinks: async ({ since, limit } = {}) =>
      (await getJson<{ links: MeshLink[] }>('/links', { since, limit })).links,
    listPackets: ({ types, ...filters } = {}) =>
      getJson<MeshPacketPage>('/packets', { ...filters, type: types }),
    getPacket: (packetHash) =>
      getJson<MeshPacketDetail>(`/packets/${encodeURIComponent(packetHash)}`),
    listMessages: async ({ channel, since, limit } = {}) =>
      (await getJson<{ messages: MeshMessage[] }>('/messages', { channel, since, limit })).messages,
    getSending: () => getJson<MeshSending>('/sending'),
    saveSendingLogin: async (currentPassword, username, newPassword) => {
      await sendJson('PUT', '/sending/login', { currentPassword, username, newPassword })
    },
    sendMessage: async (target, text) =>
      (await sendJson('POST', '/messages', { text, ...target })) as MeshMessage,
    signInToSend: async (username, password) => {
      await sendJson('POST', '/sending/sign-in', { username, password })
    },
    addScope: async (name) => {
      await sendJson('POST', '/sending/scopes', { name })
    },
    removeScope: async (name) => {
      await sendJson('DELETE', `/sending/scopes/${encodeURIComponent(name)}`)
    },
    setChannelScope: async (channelIndex, channelName, scope) => {
      await sendJson('PUT', '/sending/channel-scope', { channelIndex, channelName, scope })
    },
    setDefaultScope: async (scope) => {
      await sendJson('PUT', '/sending/default-scope', { scope })
    },
    listRadios: () => getJson('/sending/radios'),
    forgetRadio: async (publicKey) => {
      await sendJson('DELETE', `/sending/radios/${publicKey}`)
    },
    setRadioLocation: async (publicKey, location) => {
      const place = location ?? { latitude: null, longitude: null }
      await sendJson('PUT', '/sending/location', { publicKey, ...place })
    },
  }
}
