import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SETTINGS_CHANGED_EVENT } from '@sentinel/shell-api/services/settingsApi'
import { newMeshBroker } from '../constants/meshBrokers'
import { loadMeshBrokers, saveMeshBrokers } from './meshBrokersApi'

/**
 * Reading and saving the broker list. What matters: a refusal is reported with
 * the backend's reason, never passed off as saved, and only a real save tells
 * the rest of the app that settings changed.
 */

const BROKER = { ...newMeshBroker([]), id: 'lan', host: '192.168.1.20' }
const fetchMock = vi.fn<typeof fetch>()
const settingsChanged = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  settingsChanged.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  document.addEventListener(SETTINGS_CHANGED_EVENT, settingsChanged)
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.removeEventListener(SETTINGS_CHANGED_EVENT, settingsChanged)
})

describe('loadMeshBrokers', () => {
  it('reads the stored list', async () => {
    fetchMock.mockResolvedValue(Response.json({ meshBrokers: [BROKER] }))
    await expect(loadMeshBrokers()).resolves.toEqual([BROKER])
    expect(fetchMock).toHaveBeenCalledWith('/api/settings/comms')
  })

  it('tells unreadable settings apart from no brokers', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }))
    await expect(loadMeshBrokers()).resolves.toBeNull()
    fetchMock.mockResolvedValueOnce(Response.json({}))
    await expect(loadMeshBrokers()).resolves.toEqual([])
  })
})

describe('saveMeshBrokers', () => {
  it('saves the whole list and says settings changed', async () => {
    fetchMock.mockResolvedValue(Response.json({}))
    await saveMeshBrokers([BROKER])
    const [url, request] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/settings/comms/meshBrokers')
    expect(request?.method).toBe('PUT')
    expect(JSON.parse(request?.body as string)).toEqual({ value: [BROKER] })
    expect(settingsChanged).toHaveBeenCalledOnce()
  })

  it.each([
    ['the backend’s reason', Response.json({ detail: 'bad host' }, { status: 400 }), 'bad host'],
    [
      'a general reason when the detail is not text',
      Response.json({ detail: [{ msg: 'x' }] }, { status: 422 }),
      'Sentinel refused the broker list.',
    ],
    [
      'a general reason when the answer is not JSON',
      new Response('<html>', { status: 502 }),
      'Sentinel refused the broker list.',
    ],
  ])('reports a refusal with %s', async (_label, response, message) => {
    fetchMock.mockResolvedValue(response)
    await expect(saveMeshBrokers([BROKER])).rejects.toThrow(message)
    expect(settingsChanged).not.toHaveBeenCalled()
  })

  it('says so when Sentinel can’t be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(saveMeshBrokers([BROKER])).rejects.toThrow('Could not reach Sentinel')
    expect(settingsChanged).not.toHaveBeenCalled()
  })
})
