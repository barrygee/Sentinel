import { describe, expect, it } from 'vitest'
import { meshMessage, meshPacket, routeStop, travelled } from '../testing/meshFixtures'
import { searchPackets } from './packetSearch'

const named = (key: string, name: string) => ({ ...routeStop(key, [1, 2]), name })

const PACKET = meshPacket('aa', {
  type: 'grp_txt',
  channelName: '#walking',
  message: meshMessage(1, { senderName: 'Bob', text: 'Lunch at noon' }),
  sender: named('b1', 'Sender Sam'),
  destination: named('b2', 'Target Tess'),
  route: travelled(named('b3', 'Hilltop')),
})
const OTHER = meshPacket('bb', { type: 'trace' })

describe('searchPackets', () => {
  it.each([
    ['its kind', 'channel mess'],
    ['its channel', '#WALK'],
    ['who wrote it', 'bob'],
    ['what it says', ' noon '],
    ['who it came from', 'sam'],
    ['who it was for', 'tess'],
    ['a node it went through', 'hilltop'],
  ])('finds a packet by %s', (_label, text) => {
    expect(searchPackets([OTHER, PACKET], text)).toEqual([PACKET])
  })

  it('finds packets by the radio that heard them', () => {
    const observer = { ...PACKET.hearing.observer, name: 'Shed radio' }
    const heard = { ...OTHER, hearing: { ...OTHER.hearing, observer } }
    expect(searchPackets([PACKET, heard], 'shed')).toEqual([heard])
  })

  it('gives them all for a blank search, and none when nothing fits', () => {
    expect(searchPackets([OTHER, PACKET], '  ')).toEqual([OTHER, PACKET])
    expect(searchPackets([OTHER, PACKET], 'zebra')).toEqual([])
  })
})
