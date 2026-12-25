import { describe, expect, it } from 'vitest'
import type { MeshPacket } from '../api/meshTypes'
import { meshHearing, meshNode, meshPacket, routeStop, travelled } from '../testing/meshFixtures'
import { packetMeets, type MeshPacketCriteria } from './packetFilter'

/**
 * Which live packets the log keeps. What matters: the same answer as the API's
 * own filters (`packet_log.py`), and never hiding a packet that may be wanted.
 */

const ALICE = meshNode('aa', { name: 'Alice' })
const HILLTOP = meshNode('bb', { name: 'Hilltop' })

function meets(packet: MeshPacket, criteria: Partial<MeshPacketCriteria>): boolean {
  return packetMeets(packet, { sender: null, via: null, receiver: null, kinds: [], ...criteria })
}
const maybe = (publicKey: string) =>
  routeStop(null, null, { ambiguous: true, candidates: [{ publicKey, name: null }] })

describe('packetMeets', () => {
  it('keeps everything while no filter is set', () => {
    expect(meets(meshPacket('p'), {})).toBe(true)
  })

  it('keeps any of the kinds wanted', () => {
    const packet = meshPacket('p', { type: 'grp_data' })
    expect(meets(packet, { kinds: ['advert', 'channel'] })).toBe(true)
    expect(meets(packet, { kinds: ['advert'] })).toBe(false)
  })

  it.each([
    ['its sender', routeStop('aa', null), true],
    ['one of those its sender may be', maybe('aa'), true],
    ['only named as its sender', routeStop(null, null, { namedAs: 'Alice' }), true],
    ['not its sender', routeStop('cc', null), false],
    ['unknown, the packet giving none', null, false],
  ])('looks for a sender that is %s', (_label, sender, expected) => {
    expect(meets(meshPacket('p', { sender }), { sender: ALICE })).toBe(expected)
  })

  it('never matches a nameless node by name', () => {
    const sender = routeStop(null, null, { namedAs: 'null' })
    const nameless = meshNode('aa', { name: null })
    expect(meets(meshPacket('p', { sender }), { sender: nameless })).toBe(false)
  })

  it.each([
    ['a repeater it passed', routeStop('bb', null), true],
    ['one it may have passed', maybe('bb'), true],
    ['its sender, which passes nothing on', routeStop('bb', null, { kind: 'sender' }), false],
    ['nowhere on its path', routeStop('cc', null), false],
  ])('looks for a repeater that is %s', (_label, stop, expected) => {
    expect(meets(meshPacket('p', { route: travelled(stop) }), { via: HILLTOP })).toBe(expected)
  })

  it.each([
    ['the observer', 'bb', null, true],
    ['who it is for', 'cc', routeStop('bb', null), true],
    ['who it may be for', 'cc', maybe('bb'), true],
    ['neither', 'cc', routeStop('dd', null), false],
    ['not the observer of a packet for nobody', 'cc', null, false],
  ])('looks for a receiver that is %s', (_label, observerKey, destination, expected) => {
    const hearing = meshHearing({ observer: routeStop(observerKey, null, { kind: 'observer' }) })
    expect(meets(meshPacket('p', { hearing, destination }), { receiver: HILLTOP })).toBe(expected)
  })

  it('wants every filter met', () => {
    const packet = meshPacket('p', { sender: routeStop('aa', null) })
    expect(meets(packet, { sender: ALICE, via: HILLTOP })).toBe(false)
  })
})
