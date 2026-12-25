import type {
  MeshLink,
  MeshLinkFilters,
  MeshMessage,
  MeshMessageFilters,
  MeshNode,
  MeshPacketDetail,
  MeshPacketFilters,
  MeshPacketPage,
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

  async function putJson(path: string, body: unknown): Promise<void> {
    const request = fetchImpl ?? globalThis.fetch
    const response = await request(`${base}${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      throw new MeshApiError(response.status, `MeshCore API ${path} answered ${response.status}`)
    }
  }

  async function scanForRadios(): Promise<NearbyRadio[]> {
    const path = '/companion/scan'
    const request = fetchImpl ?? globalThis.fetch
    const response = await request(`${base}${path}`, { method: 'POST' })
    const body = (await response.json().catch(() => null)) as {
      radios?: NearbyRadio[]
      detail?: unknown
    } | null
    if (!response.ok) {
      const reason = typeof body?.detail === 'string' ? body.detail : null
      throw new MeshApiError(
        response.status,
        `MeshCore API ${path} answered ${response.status}`,
        reason,
      )
    }
    return body?.radios ?? []
  }

  return {
    baseUrl: base,
    getStatus: () => getJson<MeshStatus>('/status'),
    saveBrokerPassword: (brokerId, password) =>
      putJson(`/brokers/${encodeURIComponent(brokerId)}/password`, { password }),
    scanForRadios,
    saveRadioPin: (pin) => putJson('/companion/pin', { pin }),
    listNodes: async () => (await getJson<{ nodes: MeshNode[] }>('/nodes')).nodes,
    listLinks: async ({ since, limit } = {}) =>
      (await getJson<{ links: MeshLink[] }>('/links', { since, limit })).links,
    listPackets: ({ types, ...filters } = {}) =>
      getJson<MeshPacketPage>('/packets', { ...filters, type: types }),
    getPacket: (packetHash) =>
      getJson<MeshPacketDetail>(`/packets/${encodeURIComponent(packetHash)}`),
    listMessages: async ({ channel, since, limit } = {}) =>
      (await getJson<{ messages: MeshMessage[] }>('/messages', { channel, since, limit })).messages,
  }
}
