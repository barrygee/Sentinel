import { describe, expect, it } from 'vitest'
import type { MeshMessage } from '../api/meshTypes'
import { ALICE_KEY, meshMessage, meshSending } from '../testing/meshFixtures'
import { deliveryLabel, meshConversations, textBytes } from './conversations'

/**
 * Sorting messages into conversations. What matters: each is under the right
 * channel or person, only what the radio has can be written to, and a message's
 * fate is never overstated.
 */

const RADIO = meshSending().radio!
const nobody = () => null
const direct = (id: number, fields: Partial<MeshMessage> = {}) =>
  meshMessage(id, { channelName: null, peerPublicKey: ALICE_KEY, senderName: null, ...fields })

describe('meshConversations', () => {
  it('puts the latest conversation first, and each one’s oldest message first', () => {
    const conversations = meshConversations(
      [direct(3), meshMessage(2), direct(1)],
      null,
      () => 'Alice',
    )
    expect(conversations.map(({ key, messages }) => [key, messages.map(({ id }) => id)])).toEqual([
      [`node:${ALICE_KEY}`, [1, 3]],
      ['channel:#test', [2]],
    ])
  })

  it('offers what the radio has, channels first and by name, after those with messages', () => {
    const radio = {
      ...RADIO,
      channels: [
        { index: 2, name: 'Zulu', scope: '' },
        { index: 1, name: '#test', scope: '' },
        { index: 0, name: 'Public', scope: '' },
      ],
      contacts: [
        { publicKey: 'cc'.repeat(32), name: null },
        { publicKey: 'dd'.repeat(32), name: null },
        { publicKey: ALICE_KEY, name: 'Alice' },
      ],
    }
    const nameOf = (publicKey: string) => (publicKey.startsWith('dd') ? 'Dan' : null)
    const conversations = meshConversations([meshMessage(1)], radio, nameOf)
    expect(conversations.map(({ label, isChannel }) => [label, isChannel])).toEqual([
      ['#test', true],
      ['Public', true],
      ['Zulu', true],
      ['Alice', false],
      ['cccccccc', false],
      ['Dan', false],
    ])
    expect(conversations[0]!.target).toEqual({ channelIndex: 1, channelName: '#test' })
    expect(conversations[3]!.target).toEqual({ contactKey: ALICE_KEY })
  })

  it('has nobody to write to where the radio has no such channel or contact', () => {
    const elsewhere = [meshMessage(2, { channelName: 'Ops' }), direct(1, { peerPublicKey: 'ee' })]
    for (const { target } of meshConversations(elsewhere, RADIO, nobody).slice(0, 2)) {
      expect(target).toBeNull()
    }
  })

  it('completes a shortened key only when one contact fits', () => {
    const shortened = [direct(1, { peerPublicKey: ALICE_KEY.slice(0, 12) })]
    const twin = { publicKey: `${ALICE_KEY.slice(0, 60)}ffff`, name: 'Twin' }
    const keysWith = (radio: typeof RADIO | null) =>
      meshConversations(shortened, radio, nobody)
        .filter(({ messages }) => messages.length > 0)
        .map(({ key }) => key)
    expect(keysWith(RADIO)).toEqual([`node:${ALICE_KEY}`])
    expect(keysWith(null)).toEqual([`node:${ALICE_KEY.slice(0, 12)}`])
    expect(keysWith({ ...RADIO, contacts: [...RADIO.contacts, twin] })).toEqual([
      `node:${ALICE_KEY.slice(0, 12)}`,
    ])
  })

  it('names a node by what is known of it, else its own name, else its key', () => {
    const label = (message: MeshMessage, name: string | null = null) =>
      meshConversations([message], null, () => name)[0]!.label
    expect(label(direct(1, { senderName: 'Al' }), 'Alice')).toBe('Alice')
    expect(label(direct(1, { senderName: 'Al' }))).toBe('Al')
    expect(label(direct(1, { senderName: 'Base', direction: 'out' }))).toBe('a1a1a1a1')
    expect(label(direct(1, { peerPublicKey: null }))).toBe('')
    const written = direct(1, { direction: 'out', senderName: 'Base' })
    expect(meshConversations([written], RADIO, nobody)[0]!.label).toBe('Alice')
  })
})

describe('deliveryLabel', () => {
  it.each<[string, Partial<MeshMessage>, string | null]>([
    ['one that came in', { direction: 'in', status: 'received' }, null],
    ['one on its way', { status: 'queued' }, 'Transmitting…'],
    ['a refused one', { status: 'failed' }, 'Not transmitted'],
    ['one the radio never answered', { status: 'unknown' }, 'May not have been transmitted'],
    ['a confirmed one', { status: 'acked', channelName: null }, 'Delivered'],
    [
      'an unconfirmed direct one',
      { status: 'sent', channelName: null },
      'Transmitted, not confirmed',
    ],
    ['one on a channel', { status: 'sent' }, 'Transmitted'],
    [
      'one a repeater passed on',
      { status: 'sent', packetHash: 'ab' },
      'Transmitted, passed on by a repeater',
    ],
  ])('says what became of %s', (_label, fields, expected) => {
    expect(deliveryLabel(meshMessage(1, { direction: 'out', ...fields }))).toBe(expected)
  })
})

it('counts a text in bytes, without the spaces around it', () => {
  expect(textBytes(' hé😀 ')).toBe(7)
})
