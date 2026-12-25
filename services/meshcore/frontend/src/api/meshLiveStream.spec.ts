import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MESH_RECONNECT_FIRST_DELAY_MS,
  MESH_RECONNECT_MAX_DELAY_MS,
  openMeshLiveStream,
} from './meshLiveStream'
import { meshNode, meshPacket } from '../testing/meshFixtures'

/**
 * The live stream. What matters: every connection is announced (the stream
 * replays nothing), a refused stream is retried with a growing delay, a
 * dropped one is left to the browser, and nothing happens after `close`.
 */

class FakeEventSource extends EventTarget {
  static readonly CLOSED = 2
  static opened: FakeEventSource[] = []
  static get latest(): FakeEventSource {
    return FakeEventSource.opened.at(-1)!
  }
  readyState = 0
  readonly close = vi.fn(() => {
    this.readyState = FakeEventSource.CLOSED
  })

  constructor(readonly url: string) {
    super()
    FakeEventSource.opened.push(this)
  }

  accept(): void {
    this.readyState = 1
    this.dispatchEvent(new Event('open'))
  }
  drop(): void {
    this.readyState = 0
    this.dispatchEvent(new Event('error'))
  }
  refuse(): void {
    this.readyState = FakeEventSource.CLOSED
    this.dispatchEvent(new Event('error'))
  }
  send(type: string, body: string): void {
    this.dispatchEvent(new MessageEvent(type, { data: body }))
  }
}

function openStream() {
  const handlers = {
    onPacket: vi.fn(),
    onNode: vi.fn(),
    onConnected: vi.fn(),
    onStateChange: vi.fn(),
  }
  return { handlers, stream: openMeshLiveStream('/api/mesh', handlers) }
}

describe('openMeshLiveStream', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    FakeEventSource.opened = []
    vi.stubGlobal('EventSource', FakeEventSource)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('connects under the base URL and says when it is live', () => {
    const { handlers } = openStream()
    expect(FakeEventSource.latest.url).toBe('/api/mesh/live/stream')
    expect(handlers.onStateChange.mock.calls).toEqual([['connecting']])
    expect(handlers.onConnected).not.toHaveBeenCalled()

    FakeEventSource.latest.accept()
    expect(handlers.onStateChange.mock.calls).toEqual([['connecting'], ['live']])
    expect(handlers.onConnected).toHaveBeenCalledOnce()
  })

  it('hands on packets and nodes, and skips what it can’t read', () => {
    const { handlers } = openStream()
    const source = FakeEventSource.latest
    source.send('packet', JSON.stringify(meshPacket('aa')))
    source.send('node', JSON.stringify(meshNode('n1')))
    source.send('packet', '{broken')
    source.send('node', '{broken')
    expect(handlers.onPacket.mock.calls).toEqual([[meshPacket('aa')]])
    expect(handlers.onNode.mock.calls).toEqual([[meshNode('n1')]])
  })

  it('leaves a dropped stream to the browser, and announces the new connection', () => {
    const { handlers } = openStream()
    FakeEventSource.latest.accept()
    FakeEventSource.latest.drop()
    // Every failed attempt fires another error; the state changes once.
    FakeEventSource.latest.drop()
    vi.advanceTimersByTime(MESH_RECONNECT_MAX_DELAY_MS * 2)
    expect(FakeEventSource.opened).toHaveLength(1)
    expect(handlers.onStateChange.mock.calls.flat()).toEqual(['connecting', 'live', 'reconnecting'])

    FakeEventSource.latest.accept()
    expect(handlers.onConnected).toHaveBeenCalledTimes(2)
  })

  it('retries a refused stream after a delay that doubles up to a cap', () => {
    openStream()
    const expectedDelays = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000]
    for (const [index, delayMs] of expectedDelays.entries()) {
      FakeEventSource.latest.refuse()
      vi.advanceTimersByTime(delayMs - 1)
      expect(FakeEventSource.opened).toHaveLength(index + 1)
      vi.advanceTimersByTime(1)
      expect(FakeEventSource.opened).toHaveLength(index + 2)
    }
  })

  it('starts from the shortest delay again once a connection was made', () => {
    openStream()
    FakeEventSource.latest.refuse()
    vi.advanceTimersByTime(MESH_RECONNECT_FIRST_DELAY_MS)
    FakeEventSource.latest.accept()
    FakeEventSource.latest.refuse()
    vi.advanceTimersByTime(MESH_RECONNECT_FIRST_DELAY_MS)
    expect(FakeEventSource.opened).toHaveLength(3)
  })

  it('closes the stream', () => {
    const { stream } = openStream()
    stream.close()
    expect(FakeEventSource.latest.close).toHaveBeenCalledOnce()
  })

  it('doesn’t retry after it was closed', () => {
    const { stream } = openStream()
    FakeEventSource.latest.refuse()
    stream.close()
    vi.advanceTimersByTime(MESH_RECONNECT_MAX_DELAY_MS)
    expect(FakeEventSource.opened).toHaveLength(1)
  })

  it('needs no state handler', () => {
    const onConnected = vi.fn()
    openMeshLiveStream('/api/mesh', { onPacket: vi.fn(), onNode: vi.fn(), onConnected })
    FakeEventSource.latest.accept()
    expect(onConnected).toHaveBeenCalledOnce()
  })
})
