import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  meshBrokerAddress,
  meshBrokerErrors,
  newMeshBroker,
  readMeshBrokers,
  tidyMeshBroker,
  type MeshBroker,
} from './meshBrokers'

/**
 * The broker list's client-side contract, the twin of
 * `backend/platform/mesh_brokers.py`. What matters: a mistake is caught beside
 * its field, a stored list missing fields still loads, and no two brokers
 * share an id.
 */

function broker(fields: Partial<MeshBroker> = {}): MeshBroker {
  return { ...newMeshBroker([]), id: 'lan', host: '192.168.1.20', ...fields }
}

describe('newMeshBroker', () => {
  afterEach(() => vi.useRealTimers())

  it('starts blank, on plain MQTT’s port, listening to every observer', () => {
    expect(newMeshBroker([])).toEqual({
      id: expect.stringMatching(/^broker-[0-9a-z]+$/),
      label: '',
      host: '',
      port: 1883,
      transport: 'tcp',
      websocketPath: '/mqtt',
      username: '',
      topic: 'meshcore/+/+/packets',
      enabled: true,
    })
  })

  it('never reuses an id, even for brokers added in the same millisecond', () => {
    vi.useFakeTimers({ now: 1_800_000_000_000 })
    const first = newMeshBroker([])
    const second = newMeshBroker([first])
    const third = newMeshBroker([first, second])
    expect(new Set([first.id, second.id, third.id]).size).toBe(3)
  })
})

describe('readMeshBrokers', () => {
  it.each([undefined, null, 'text', {}])('reads %j as no brokers', (stored) => {
    expect(readMeshBrokers(stored)).toEqual([])
  })

  it('fills in what a hand-edited file left out and skips what is not a broker', () => {
    const stored = [
      { id: 'eu', host: 'mqtt.example', port: 8883 },
      null,
      'x',
      { id: 'nohost' },
      { host: 'noid' },
    ]
    expect(readMeshBrokers(stored)).toEqual([
      broker({ id: 'eu', host: 'mqtt.example', port: 8883 }),
    ])
  })
})

describe('tidyMeshBroker', () => {
  it('trims text and puts a blank topic and path back to their defaults', () => {
    const untidy = broker({
      label: ' Shed ',
      host: ' h ',
      username: ' me ',
      topic: ' ',
      websocketPath: '',
    })
    expect(tidyMeshBroker(untidy)).toEqual(broker({ label: 'Shed', host: 'h', username: 'me' }))
  })

  it('keeps a topic and path of the operator’s own', () => {
    const own = broker({ topic: ' meshcore/EU/# ', websocketPath: ' /feed ' })
    expect(tidyMeshBroker(own)).toMatchObject({ topic: 'meshcore/EU/#', websocketPath: '/feed' })
  })
})

describe('meshBrokerAddress', () => {
  it('ignores the host’s case, and the path unless it is used', () => {
    expect(meshBrokerAddress(broker({ host: 'MQTT.Example' }))).toBe('tcp://mqtt.example:1883')
    expect(meshBrokerAddress(broker({ transport: 'wss', port: 443, websocketPath: '/feed' }))).toBe(
      'wss://192.168.1.20:443/feed',
    )
  })
})

describe('meshBrokerErrors', () => {
  it.each<Partial<MeshBroker>>([
    {},
    { host: 'mqtt.example.org' },
    { host: '[fd00::1]' },
    { port: 1 },
    { port: 65535 },
    { topic: '#' },
    { topic: 'meshcore/EU/#' },
    { transport: 'wss', websocketPath: '/' },
    // Not used by plain MQTT, so not worth stopping for.
    { transport: 'tcp', websocketPath: 'mqtt' },
  ])('accepts %j', (fields) => {
    expect(meshBrokerErrors(broker(fields))).toEqual({})
  })

  it.each<[Partial<MeshBroker>, string, RegExp]>([
    [{ host: '' }, 'host', /Enter the broker’s host name/],
    [{ host: 'mqtt://broker' }, 'host', /without mqtt:\/\//],
    [{ host: 'broker/path' }, 'host', /without mqtt:\/\//],
    [{ host: 'broker.example:1883' }, 'host', /without mqtt:\/\//],
    [{ port: 0 }, 'port', /1 to 65535/],
    [{ port: 65536 }, 'port', /1 to 65535/],
    [{ port: 1.5 }, 'port', /1 to 65535/],
    [{ port: NaN }, 'port', /1 to 65535/],
    [{ transport: 'wss', websocketPath: 'mqtt' }, 'websocketPath', /Start the path with \//],
    [{ transport: 'wss', websocketPath: '/a b' }, 'websocketPath', /without spaces/],
    [{ topic: 'a/#/b' }, 'topic', /whole last part/],
    [{ topic: 'a/b#' }, 'topic', /whole last part/],
    [{ topic: 'a/b+/c' }, 'topic', /whole part/],
    [{ topic: 'a b' }, 'topic', /can’t contain spaces/],
  ])('explains %j under its field alone', (fields, field, message) => {
    expect(meshBrokerErrors(broker(fields))).toEqual({ [field]: expect.stringMatching(message) })
  })
})
