import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMeshApi, MeshApiError, type MeshApi } from './meshApi'
import { mqttSourceId, type MeshStatus } from './meshTypes'

/**
 * The MeshCore API client. What matters: every call goes under the base URL
 * the host gave (so the same package works in COMMS and standalone), a non-2xx
 * answer is an error carrying its status rather than a half-read body, and the
 * global fetch is the one in force when a call is made.
 */

const STATUS: MeshStatus = {
  configured: true,
  configError: null,
  bluetoothPinEntry: 'sentinel',
  sources: [
    {
      id: 'mqtt:lan',
      kind: 'mqtt',
      label: 'Shed',
      state: 'live',
      error: null,
      packets: 2,
      lastPacketAt: 1_800_000_000_000,
      nextAttemptAt: null,
      passwordSet: true,
    },
  ],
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

  it('saves a broker’s password to that broker, escaping its id', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }))
    await createMeshApi('/api/mesh', fetchImpl).saveBrokerPassword('a/b', 'hunter2')
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith('/api/mesh/brokers/a%2Fb/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{"password":"hunter2"}',
    })
  })

  it('raises when a password isn’t saved, without repeating it', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }))
    const failure = await createMeshApi('/api/mesh')
      .saveBrokerPassword('lan', 'hunter2')
      .catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(MeshApiError)
    expect(failure).toMatchObject({ status: 404 })
    expect(String(failure)).not.toContain('hunter2')
  })

  describe('the companion radio', () => {
    const RADIO = { address: 'AA:BB', name: 'T096', rssi: -58 }

    it('scans with a POST and gives the radios found', async () => {
      const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ radios: [RADIO] }))
      await expect(createMeshApi('/api/mesh', fetchImpl).scanForRadios()).resolves.toEqual([RADIO])
      expect(fetchImpl).toHaveBeenCalledExactlyOnceWith('/api/mesh/companion/scan', {
        method: 'POST',
      })
    })

    it('finds none in an answer it can’t read', async () => {
      vi.stubGlobal('fetch', async () => new Response('<html>'))
      await expect(createMeshApi('/api/mesh').scanForRadios()).resolves.toEqual([])
    })

    it.each([
      [
        'the reason given',
        Response.json({ detail: 'Bluetooth is off' }, { status: 503 }),
        503,
        'Bluetooth is off',
      ],
      ['no reason when it isn’t text', Response.json({ detail: [1] }, { status: 422 }), 422, null],
      ['no reason when there is no JSON', new Response('', { status: 502 }), 502, null],
    ])('raises a failed scan with %s', async (_label, response, status, reason) => {
      const api = createMeshApi('/api/mesh', async () => response)
      const failure = await api.scanForRadios().catch((error: unknown) => error)
      expect(failure).toBeInstanceOf(MeshApiError)
      expect(failure).toMatchObject({ status, reason })
    })

    it('saves the PIN to its own endpoint', async () => {
      const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }))
      await createMeshApi('/api/mesh', fetchImpl).saveRadioPin('123456')
      expect(fetchImpl).toHaveBeenCalledExactlyOnceWith('/api/mesh/companion/pin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: '{"pin":"123456"}',
      })
    })
  })

  it('names a broker’s source as the status does', () => {
    expect(mqttSourceId('lan')).toBe(STATUS.sources[0]!.id)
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

  describe('the packet store', () => {
    /** Make one call and return the address it read. */
    async function addressOf(
      call: (api: MeshApi) => Promise<unknown>,
      answer: unknown = {},
    ): Promise<string> {
      const fetchImpl = vi.fn<typeof fetch>(async () => Response.json(answer))
      await call(createMeshApi('/api/mesh', fetchImpl))
      return String(fetchImpl.mock.calls[0]![0])
    }

    it.each<[string, (api: MeshApi) => Promise<unknown>, string]>([
      ['nodes', (api) => api.listNodes(), '/nodes'],
      ['links', (api) => api.listLinks(), '/links'],
      ['chosen links', (api) => api.listLinks({ since: 5, limit: 10 }), '/links?since=5&limit=10'],
      ['packets', (api) => api.listPackets(), '/packets'],
      ['messages', (api) => api.listMessages(), '/messages'],
      [
        'a channel’s messages, escaping its name',
        (api) => api.listMessages({ channel: '#a&b', since: 0, limit: 1 }),
        '/messages?channel=%23a%26b&since=0&limit=1',
      ],
      ['one packet, escaping its hash', (api) => api.getPacket('a/b'), '/packets/a%2Fb'],
    ])('reads %s', async (_label, call, path) => {
      expect(await addressOf(call)).toBe(`/api/mesh${path}`)
    })

    it('sends each packet filter given, repeating `type` for each type', async () => {
      const address = await addressOf((api) =>
        api.listPackets({ sender: 'aa', via: undefined, types: ['advert', 'ack'], limit: 5 }),
      )
      expect([...new URL(address, 'http://host').searchParams]).toEqual([
        ['sender', 'aa'],
        ['limit', '5'],
        ['type', 'advert'],
        ['type', 'ack'],
      ])
    })

    it('sends no `type` for an empty list of types', async () => {
      expect(await addressOf((api) => api.listPackets({ types: [] }))).toBe('/api/mesh/packets')
    })

    it('unwraps the lists, and gives a packet page and a packet whole', async () => {
      const answers: Record<string, unknown> = {
        '/api/mesh/nodes': { nodes: ['node'] },
        '/api/mesh/links': { links: ['link'] },
        '/api/mesh/messages': { messages: ['message'] },
        '/api/mesh/packets': { packets: ['packet'], hasMore: true },
        '/api/mesh/packets/aa': { hash: 'aa' },
      }
      const api = createMeshApi('/api/mesh', async (address) =>
        Response.json(answers[String(address)]),
      )
      expect(await api.listNodes()).toEqual(['node'])
      expect(await api.listLinks()).toEqual(['link'])
      expect(await api.listMessages()).toEqual(['message'])
      expect(await api.listPackets()).toEqual({ packets: ['packet'], hasMore: true })
      expect(await api.getPacket('aa')).toEqual({ hash: 'aa' })
    })

    it('raises the 404 of a packet that isn’t kept', async () => {
      const api = createMeshApi('/api/mesh', async () => new Response('', { status: 404 }))
      await expect(api.getPacket('aa')).rejects.toMatchObject({ status: 404 })
    })
  })

  describe('sending', () => {
    const JSON_REQUEST = { headers: { 'Content-Type': 'application/json' } }

    it('reads whether a message can be sent', async () => {
      const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ loginSet: false }))
      const api = createMeshApi('/api/mesh', fetchImpl)
      expect(await api.getSending()).toEqual({ loginSet: false })
      expect(fetchImpl.mock.calls[0]![0]).toBe('/api/mesh/sending')
    })

    it.each<[string, (api: MeshApi) => Promise<unknown>, string, string, unknown]>([
      [
        'a message to a channel',
        (api) => api.sendMessage({ channelIndex: 1, channelName: '#test' }, 'hi'),
        'POST',
        '/messages',
        { text: 'hi', channelIndex: 1, channelName: '#test' },
      ],
      [
        'a message to a contact',
        (api) => api.sendMessage({ contactKey: 'aa' }, 'hi'),
        'POST',
        '/messages',
        { text: 'hi', contactKey: 'aa' },
      ],
      [
        'the username and password, once',
        (api) => api.signInToSend('barney', 'long enough'),
        'POST',
        '/sending/sign-in',
        { username: 'barney', password: 'long enough' },
      ],
      [
        'a new login',
        (api) => api.saveSendingLogin('old password', 'wilma', 'new password'),
        'PUT',
        '/sending/login',
        { currentPassword: 'old password', username: 'wilma', newPassword: 'new password' },
      ],
      [
        'a new scope',
        (api) => api.addScope('northeast'),
        'POST',
        '/sending/scopes',
        { name: 'northeast' },
      ],
      [
        'a channel’s scope',
        (api) => api.setChannelScope(1, '#test', 'northeast'),
        'PUT',
        '/sending/channel-scope',
        { channelIndex: 1, channelName: '#test', scope: 'northeast' },
      ],
      [
        'the radio’s location',
        (api) => api.setRadioLocation('ab', { latitude: 54.9, longitude: -1.6 }),
        'PUT',
        '/sending/location',
        { publicKey: 'ab', latitude: 54.9, longitude: -1.6 },
      ],
      [
        'the radio’s default scope',
        (api) => api.setDefaultScope('northeast'),
        'PUT',
        '/sending/default-scope',
        { scope: 'northeast' },
      ],
      [
        'the removal of the radio’s location',
        (api) => api.setRadioLocation('ab', null),
        'PUT',
        '/sending/location',
        { publicKey: 'ab', latitude: null, longitude: null },
      ],
    ])('sends %s', async (_label, call, method, path, body) => {
      const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }))
      await call(createMeshApi('/api/mesh', fetchImpl))
      const [address, request] = fetchImpl.mock.calls[0]!
      expect(address).toBe(`/api/mesh${path}`)
      expect(request).toEqual({ method, ...JSON_REQUEST, body: expect.any(String) })
      expect(JSON.parse(request!.body as string)).toEqual(body)
    })

    it('lists the radios, and forgets one', async () => {
      const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ radios: ['radio'] }))
      const api = createMeshApi('/api/mesh', fetchImpl)
      expect(await api.listRadios()).toEqual({ radios: ['radio'] })
      await api.forgetRadio('ab')
      expect(fetchImpl.mock.calls.map(([address]) => address)).toEqual([
        '/api/mesh/sending/radios',
        '/api/mesh/sending/radios/ab',
      ])
      expect(fetchImpl.mock.calls[1]![1]!.method).toBe('DELETE')
    })

    it('removes a scope, whatever its name has in it', async () => {
      const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }))
      await createMeshApi('/api/mesh', fetchImpl).removeScope('a/b?')
      expect(fetchImpl.mock.calls[0]![0]).toBe('/api/mesh/sending/scopes/a%2Fb%3F')
      expect(fetchImpl.mock.calls[0]![1]).toMatchObject({ method: 'DELETE' })
    })

    it('gives the stored message back, and the API’s reason for a refusal', async () => {
      const sent = createMeshApi('/api/mesh', async () => Response.json({ id: 7 }))
      expect(await sent.sendMessage({ contactKey: 'aa' }, 'hi')).toEqual({ id: 7 })
      const refused = createMeshApi('/api/mesh', async () =>
        Response.json({ detail: 'Wrong username or password.' }, { status: 403 }),
      )
      await expect(refused.signInToSend('barney', 'wrong')).rejects.toMatchObject({
        status: 403,
        reason: 'Wrong username or password.',
      })
    })
  })
})
