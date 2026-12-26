import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { MESH_ACTIVE_WINDOW_MS, MESH_RATE_WINDOW_MS, useMeshStore } from './meshStore'
import {
  ahead,
  HEARD_AT,
  meshLink,
  meshNode,
  meshPacket,
  routeStop,
  travelled,
} from '../testing/meshFixtures'

/**
 * The mesh's state. What matters: the figures the operator reads (distinct
 * packets, not hearings; nodes active in 24 hours), and that a node counts as
 * active only for a packet it certainly handled.
 */

const MINUTE = 60_000

describe('useMeshStore', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: HEARD_AT })
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('counts the nodes, and those active in the last 24 hours', () => {
    const store = useMeshStore()
    store.setNodes([
      meshNode('edge', { lastActiveAt: HEARD_AT - MESH_ACTIVE_WINDOW_MS }),
      meshNode('old', { lastActiveAt: HEARD_AT - MESH_ACTIVE_WINDOW_MS - 1 }),
    ])
    expect(store.nodeCount).toBe(2)
    expect(store.activeNodeCount).toBe(1)

    vi.advanceTimersByTime(1)
    store.tick()
    expect(store.activeNodeCount).toBe(0)
  })

  it('shows traffic from before the page was opened only while that is wanted', () => {
    const store = useMeshStore()
    vi.advanceTimersByTime(10 * MINUTE)
    expect(store.shownSince(60 * MINUTE)).toBe(HEARD_AT - 50 * MINUTE)
    store.retainedShown = false
    expect(store.shownSince(60 * MINUTE)).toBe(HEARD_AT)
    expect(store.shownSince(MINUTE)).toBe(HEARD_AT + 9 * MINUTE)
    expect(store.shownSince(MINUTE, HEARD_AT + 5 * MINUTE)).toBe(HEARD_AT + 4 * MINUTE)
  })

  it('replaces the nodes and links with each list read', () => {
    const store = useMeshStore()
    store.setNodes([meshNode('a')])
    store.setNodes([meshNode('b')])
    store.setLinks([meshLink('a', 'b', 1)])
    expect([...store.nodes.keys()]).toEqual(['b'])
    expect(store.links).toEqual([meshLink('a', 'b', 1)])
  })

  it('adds an announced node, and updates a known one without losing later activity', () => {
    const store = useMeshStore()
    store.putNode(meshNode('a', { lastActiveAt: HEARD_AT }))
    store.putNode(meshNode('a', { name: 'Renamed', lastActiveAt: HEARD_AT - MINUTE }))
    expect(store.nodes.get('a')).toEqual(meshNode('a', { name: 'Renamed' }))
  })

  describe('packets per minute', () => {
    it('is unknown until the recent packets were read', () => {
      const store = useMeshStore()
      store.receivePacket(meshPacket('aa'))
      expect(store.packetsPerMinute).toBeNull()
    })

    it('averages the distinct packets of the last five minutes', () => {
      const store = useMeshStore()
      store.setRecentPackets({
        packets: Array.from({ length: 9 }, (_unused, index) => meshPacket(`p${index}`)),
        hasMore: false,
      })
      store.receivePacket(meshPacket('live'))
      store.receivePacket(meshPacket('live', { receivedAt: HEARD_AT + 1 }))
      expect(store.packetsPerMinute).toBe(2)
    })

    it('forgets packets as they leave the window', () => {
      const store = useMeshStore()
      store.setRecentPackets({
        packets: [
          meshPacket('early', { receivedAt: HEARD_AT - 4 * MINUTE }),
          meshPacket('late', { receivedAt: HEARD_AT }),
        ],
        hasMore: false,
      })
      expect(store.packetsPerMinute).toBe(2 / 5)
      vi.advanceTimersByTime(2 * MINUTE)
      store.tick()
      expect(store.packetsPerMinute).toBe(1 / 5)
      vi.advanceTimersByTime(MESH_RATE_WINDOW_MS)
      store.tick()
      expect(store.packetsPerMinute).toBe(0)
    })

    it('keeps a packet’s latest hearing, whichever arrives last', () => {
      const store = useMeshStore()
      store.setRecentPackets({ packets: [], hasMore: false })
      store.receivePacket(meshPacket('aa', { receivedAt: HEARD_AT }))
      store.receivePacket(meshPacket('aa', { receivedAt: HEARD_AT - 4 * MINUTE }))
      vi.advanceTimersByTime(2 * MINUTE)
      store.tick()
      expect(store.packetsPerMinute).toBe(1 / 5)
    })

    it('leaves out a packet that arrives after its hearing has left the window', () => {
      const store = useMeshStore()
      store.setRecentPackets({ packets: [], hasMore: false })
      store.receivePacket(meshPacket('late', { receivedAt: HEARD_AT - MESH_RATE_WINDOW_MS - 1 }))
      expect(store.packetsPerMinute).toBe(0)
    })

    it('averages over the time listed when there were too many packets to list', () => {
      const store = useMeshStore()
      store.setRecentPackets({
        packets: [
          meshPacket('new', { receivedAt: HEARD_AT }),
          meshPacket('old', { receivedAt: HEARD_AT - 2 * MINUTE }),
        ],
        hasMore: true,
      })
      expect(store.packetsPerMinute).toBe(1)
    })

    it('averages over a minute at least', () => {
      const store = useMeshStore()
      store.setRecentPackets({
        packets: [meshPacket('aa', { receivedAt: HEARD_AT - 1_000 })],
        hasMore: true,
      })
      expect(store.packetsPerMinute).toBe(1)
    })
  })

  describe('a live packet', () => {
    const LATER = HEARD_AT + MINUTE

    function activityAfter(route: ReturnType<typeof travelled>): number {
      const store = useMeshStore()
      store.setNodes([meshNode('a')])
      store.receivePacket(meshPacket('aa', { route, receivedAt: LATER }))
      return store.nodes.get('a')!.lastActiveAt
    }

    it('marks the nodes it certainly passed as active', () => {
      expect(activityAfter(travelled(routeStop('a', null)))).toBe(LATER)
    })

    it.each([
      ['it may not have passed', travelled(routeStop('a', null, { ambiguous: true }))],
      ['it had yet to reach', ahead(routeStop('a', null))],
    ])('leaves alone a node %s', (_label, route) => {
      expect(activityAfter(route)).toBe(HEARD_AT)
    })

    it('changes no node for stops it doesn’t know, or that were active since', () => {
      const store = useMeshStore()
      store.setNodes([meshNode('a')])
      const before = store.nodes
      const route = travelled(
        routeStop(null, null),
        routeStop('stranger', null),
        routeStop('a', null),
      )
      store.receivePacket(meshPacket('aa', { route, receivedAt: HEARD_AT }))
      expect(store.nodes).toBe(before)
    })

    it('reaches every listener until it stops listening', () => {
      const store = useMeshStore()
      const staying = vi.fn()
      const leaving = vi.fn()
      store.onLivePacket(staying)
      const stopListening = store.onLivePacket(leaving)
      store.receivePacket(meshPacket('aa'))
      stopListening()
      store.receivePacket(meshPacket('bb'))
      expect(staying.mock.calls.flat().map(({ hash }) => hash)).toEqual(['aa', 'bb'])
      expect(leaving.mock.calls.flat().map(({ hash }) => hash)).toEqual(['aa'])
    })
  })

  it('passes what is asked of the map to every listener until it stops listening', () => {
    const store = useMeshStore()
    const staying = vi.fn()
    const leaving = vi.fn()
    store.onMapRequest(staying)
    const stopListening = store.onMapRequest(leaving)
    const request = { kind: 'locate', position: [1, 2] } as const
    store.requestOnMap({ ...request, position: [1, 2] })
    stopListening()
    store.requestOnMap({ ...request, position: [3, 4] })
    expect(staying.mock.calls.map(([{ position }]) => position)).toEqual([
      [1, 2],
      [3, 4],
    ])
    expect(leaving).toHaveBeenCalledExactlyOnceWith(request)
  })
})
