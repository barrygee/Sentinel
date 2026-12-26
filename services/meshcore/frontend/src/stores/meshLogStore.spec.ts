import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { HEARD_AT, meshNode, meshPacket, routeStop } from '../testing/meshFixtures'
import { MESH_LOG_LIMIT, useMeshLogStore } from './meshLogStore'
import { useMeshStore } from './meshStore'

/**
 * The live log's state. What matters: a packet is one row however many hear
 * it, nothing heard during a read is lost, a pause holds the rows still, and
 * the filters apply at once to what is listed and what arrives.
 */

const HOUR = 60 * 60 * 1000
const from = (publicKey: string) => ({ sender: routeStop(publicKey, null) })

function logWith(...hashes: string[]) {
  const log = useMeshLogStore()
  log.finishRead({
    packets: hashes.map((hash, index) => meshPacket(hash, { receivedAt: HEARD_AT - index })),
    hasMore: false,
  })
  return log
}
const hashesOf = (log: ReturnType<typeof useMeshLogStore>) =>
  log.shownPackets.map(({ hash }) => hash)

describe('useMeshLogStore', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: HEARD_AT })
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  describe('rows', () => {
    it('lists packets newest first', () => {
      const log = logWith('b', 'a')
      log.receive(meshPacket('c', { receivedAt: HEARD_AT + 1 }))
      expect(hashesOf(log)).toEqual(['c', 'b', 'a'])
    })

    it('updates a listed packet in place, keeping the hearing it was listed for', () => {
      const log = logWith('b')
      const listed = meshPacket('a', {
        ...from('alice'),
        observationCount: 3,
        receivedAt: HEARD_AT - 9,
      })
      log.receive(listed)
      const later = {
        ...meshPacket('a', { observationCount: 4, receivedAt: HEARD_AT + 5 }),
        firstHeardAt: HEARD_AT - 9,
      }
      log.receive(later)
      expect(hashesOf(log)).toEqual(['b', 'a'])
      expect(log.shownPackets[1]).toEqual({
        ...listed,
        observationCount: 4,
        lastHeardAt: HEARD_AT + 5,
      })
      // A hearing that arrives late takes nothing back.
      log.receive({ ...later, observationCount: 2, lastHeardAt: HEARD_AT })
      expect(log.shownPackets[1]).toMatchObject({ observationCount: 4, lastHeardAt: HEARD_AT + 5 })
    })

    it('drops packets that have left the window', () => {
      const log = useMeshLogStore()
      const mesh = useMeshStore()
      mesh.tick()
      log.receive(meshPacket('edge', { receivedAt: HEARD_AT - HOUR }))
      log.receive(meshPacket('old', { receivedAt: HEARD_AT - HOUR - 1 }))
      expect(hashesOf(log)).toEqual(['edge'])
      log.setWindow(6)
      expect(hashesOf(log)).toEqual(['edge', 'old'])
    })

    it('lets the oldest go when full, and says there are more', () => {
      const log = logWith(
        ...Array.from({ length: MESH_LOG_LIMIT }, (_unused, index) => `p${index}`),
      )
      expect(log.hasMore).toBe(false)
      log.receive(meshPacket('new', { receivedAt: HEARD_AT + 1 }))
      expect(log.shownPackets).toHaveLength(MESH_LOG_LIMIT)
      expect(hashesOf(log)[0]).toBe('new')
      expect(hashesOf(log)).not.toContain(`p${MESH_LOG_LIMIT - 1}`)
      expect(log.hasMore).toBe(true)
    })
  })

  describe('reading', () => {
    it('replaces the rows, adding what was heard meanwhile', () => {
      const log = logWith('gone')
      log.beginRead()
      expect(log.readState).toBe('reading')
      log.receive(meshPacket('live', { receivedAt: HEARD_AT + 1 }))
      log.receive(meshPacket('both', { observationCount: 5 }))
      log.finishRead({ packets: [meshPacket('both', { observationCount: 4 })], hasMore: true })
      expect(hashesOf(log)).toEqual(['live', 'both'])
      expect(log.shownPackets[1]!.observationCount).toBe(5)
      expect(log).toMatchObject({ readState: 'ready', hasMore: true })
    })

    it('keeps the rows when it fails, and forgets what the next read will hold', () => {
      const log = logWith('kept')
      log.beginRead()
      log.receive(meshPacket('live'))
      log.failRead()
      expect(log.readState).toBe('failed')
      expect(hashesOf(log)).toContain('kept')
      log.finishRead({ packets: [], hasMore: false })
      expect(hashesOf(log)).toEqual([])
    })
  })

  describe('filters', () => {
    it('narrows the rows at once and what arrives after', () => {
      const log = useMeshLogStore()
      log.receive(meshPacket('a', from('alice')))
      log.receive(meshPacket('b', from('bob')))
      log.filterByNode('sender', 'alice')
      expect(hashesOf(log)).toEqual(['a'])
      log.receive(meshPacket('c', from('bob')))
      expect(hashesOf(log)).toEqual(['a'])
      expect(log.accepts(meshPacket('d', from('alice')))).toBe(true)
    })

    it('knows a sender by name once its node is known', () => {
      const log = useMeshLogStore()
      log.filterByNode('sender', 'alice')
      const named = meshPacket('a', { sender: routeStop(null, null, { namedAs: 'Alice' }) })
      expect(log.accepts(named)).toBe(false)
      useMeshStore().setNodes([meshNode('alice', { name: 'Alice' })])
      expect(log.accepts(named)).toBe(true)
    })

    it('adds and removes kinds, counting them as one filter', () => {
      const log = useMeshLogStore()
      log.toggleKind('advert')
      log.toggleKind('trace')
      log.filterByNode('via', 'hilltop')
      expect(log.kinds).toEqual(['advert', 'trace'])
      expect(log.activeFilterCount).toBe(2)
      log.toggleKind('advert')
      expect(log.kinds).toEqual(['trace'])
      log.clearKinds()
      expect(log.activeFilterCount).toBe(1)
      log.toggleKind('trace')
      log.clearFilters()
      expect(log.activeFilterCount).toBe(0)
      expect(log.nodeFilters).toEqual({ sender: null, via: null, receiver: null })
    })

    it('asks the API for the same', () => {
      const log = useMeshLogStore()
      expect(log.apiFilters()).toEqual({
        sender: undefined,
        via: undefined,
        receiver: undefined,
        types: undefined,
        since: HEARD_AT - HOUR,
        limit: MESH_LOG_LIMIT,
      })
      log.filterByNode('sender', 'alice')
      log.filterByNode('via', 'hilltop')
      log.filterByNode('receiver', 'shed')
      log.toggleKind('channel')
      log.setWindow(24)
      expect(log.apiFilters()).toEqual({
        sender: 'alice',
        via: 'hilltop',
        receiver: 'shed',
        types: ['grp_txt', 'grp_data'],
        since: HEARD_AT - 24 * HOUR,
        limit: MESH_LOG_LIMIT,
      })
    })
  })

  describe('pausing', () => {
    it('holds the rows still, counting what waits, until resumed', () => {
      const log = logWith('a')
      expect(log.waitingCount).toBe(0)
      log.pause()
      log.receive(meshPacket('b', { receivedAt: HEARD_AT + 1 }))
      log.receive(meshPacket('a', { observationCount: 9 }))
      expect(log.isPaused).toBe(true)
      expect(hashesOf(log)).toEqual(['a'])
      expect(log.shownPackets[0]!.observationCount).toBe(1)
      expect(log.waitingCount).toBe(1)
      log.resume()
      expect(log.isPaused).toBe(false)
      expect(hashesOf(log)).toEqual(['b', 'a'])
    })

    it('keeps held rows as the window moves past them', () => {
      const log = logWith('a')
      log.pause()
      vi.advanceTimersByTime(2 * HOUR)
      useMeshStore().tick()
      expect(hashesOf(log)).toEqual(['a'])
    })

    it('holds what is in the window at that moment, not at the last tick', () => {
      const log = logWith('a')
      vi.advanceTimersByTime(HOUR + 1)
      log.pause()
      expect(hashesOf(log)).toEqual([])
    })

    it('shows what a new filter finds, then holds still again', () => {
      const log = useMeshLogStore()
      log.receive(meshPacket('a', from('alice')))
      log.receive(meshPacket('b', from('bob')))
      log.pause()
      log.filterByNode('sender', 'alice')
      expect(hashesOf(log)).toEqual(['a'])
      const found = [meshPacket('a', from('alice')), meshPacket('older', from('alice'))]
      log.finishRead({ packets: found, hasMore: false })
      expect(hashesOf(log)).toEqual(['a', 'older'])
      expect(log.isPaused).toBe(true)
      // The next read is not the filter's doing, so the rows stay held.
      log.finishRead({ packets: [], hasMore: false })
      expect(hashesOf(log)).toEqual(['a', 'older'])
    })
  })
})
