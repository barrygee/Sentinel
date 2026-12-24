import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMeshApi, MeshApiError } from './meshApi'
import type { MeshStatus } from './meshTypes'

/**
 * The MeshCore API client. What matters: every call goes under the base URL
 * the host gave (so the same package works in COMMS and standalone), a non-2xx
 * answer is an error carrying its status rather than a half-read body, and the
 * global fetch is the one in force when a call is made.
 */

const STATUS: MeshStatus = {
  configured: true,
  configError: null,
  sources: [{ id: 'mqtt:lan', kind: 'mqtt', label: 'Shed', state: 'live', error: null }],
}

describe('createMeshApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads the status under the base URL, asking for JSON', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json(STATUS))
    const api = createMeshApi('/api/comms/mesh', fetchImpl)
    await expect(api.getStatus()).resolves.toEqual(STATUS)
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith('/api/comms/mesh/status', {
      headers: { Accept: 'application/json' },
    })
  })

  it.each([
    ['/api/mesh/', '/api/mesh'],
    ['/api/mesh///', '/api/mesh'],
    ['/api/mesh', '/api/mesh'],
  ])('ignores trailing slashes on %s', async (baseUrl, expected) => {
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json(STATUS))
    const api = createMeshApi(baseUrl, fetchImpl)
    expect(api.baseUrl).toBe(expected)
    await api.getStatus()
    expect(fetchImpl.mock.calls[0]![0]).toBe(`${expected}/status`)
  })

  it('raises a MeshApiError with the status for an error answer', async () => {
    const api = createMeshApi('/api/mesh', async () => new Response('nope', { status: 503 }))
    const failure = await api.getStatus().catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(MeshApiError)
    expect(failure).toMatchObject({
      name: 'MeshApiError',
      status: 503,
      message: 'MeshCore API /status answered 503',
    })
  })

  it('passes a network failure through unchanged', async () => {
    const offline = new TypeError('Failed to fetch')
    const api = createMeshApi('/api/mesh', async () => {
      throw offline
    })
    await expect(api.getStatus()).rejects.toBe(offline)
  })

  it('uses the global fetch in force at call time when none is given', async () => {
    const api = createMeshApi('/api/mesh')
    const laterFetch = vi.fn(async () => Response.json(STATUS))
    vi.stubGlobal('fetch', laterFetch)
    await expect(api.getStatus()).resolves.toEqual(STATUS)
    expect(laterFetch).toHaveBeenCalledOnce()
  })
})
