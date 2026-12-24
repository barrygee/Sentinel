import type { MeshStatus } from './meshTypes'

/** The calls the MeshCore live map makes, bound to one host's API base URL. */
export interface MeshApi {
  /** The base URL every call is made under, e.g. `/api/comms/mesh`. */
  readonly baseUrl: string
  /** Whether a source is set and how each source is doing. */
  getStatus(): Promise<MeshStatus>
  /** Save a configured broker's password; an empty one forgets the saved password. */
  saveBrokerPassword(brokerId: string, password: string): Promise<void>
}

/** Raised when the API answers with an error status, carrying that status. */
export class MeshApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'MeshApiError'
  }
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

  async function getJson<ResponseBody>(path: string): Promise<ResponseBody> {
    const request = fetchImpl ?? globalThis.fetch
    const response = await request(`${base}${path}`, { headers: { Accept: 'application/json' } })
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

  return {
    baseUrl: base,
    getStatus: () => getJson<MeshStatus>('/status'),
    saveBrokerPassword: (brokerId, password) =>
      putJson(`/brokers/${encodeURIComponent(brokerId)}/password`, { password }),
  }
}
