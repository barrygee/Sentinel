import { describe, it, expect } from 'vitest'
import {
  APRS_BULLETINS_GROUP_LABEL,
  APRS_MESSAGES_GROUP_LABEL,
  aprsMessageIdFromSearchKey,
  aprsMessageSearchKey,
  bulletinAddress,
  isBulletin,
  messageMatches,
  messageRecipient,
  messageRow,
  messageRows,
  messagesForStation,
} from './aprsMessageRows'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'
import { APRS_FIXTURE_HEARD_MS, aprsMessageFixture } from '../testing/aprsFixtures'

const bulletin = aprsMessageFixture({
  id: 7,
  kind: 'group-bulletin',
  sender: 'G4BLN',
  addressee: null,
  message_id: null,
  bulletin_id: '2',
  bulletin_group: 'WX',
  text: 'Gale warning',
})

describe('message row keys', () => {
  it('round-trips a message id through its row key', () => {
    expect(aprsMessageSearchKey(12)).toBe('aprs-msg:12')
    expect(aprsMessageIdFromSearchKey(aprsMessageSearchKey(12))).toBe(12)
  })

  it('reads station keys and malformed ids as not messages', () => {
    expect(aprsMessageIdFromSearchKey('M0ABC-9')).toBeNull()
    expect(aprsMessageIdFromSearchKey('aprs-msg:abc')).toBeNull()
    expect(aprsMessageIdFromSearchKey('aprs-msg:1.5')).toBeNull()
  })
})

describe('recipients', () => {
  it('tells bulletins and announcements from messages', () => {
    expect(isBulletin(aprsMessageFixture())).toBe(false)
    for (const kind of ['bulletin', 'group-bulletin', 'announcement'] as const) {
      expect(isBulletin(aprsMessageFixture({ kind }))).toBe(true)
    }
  })

  it('spells a bulletin address as it is sent', () => {
    expect(bulletinAddress(bulletin)).toBe('BLN2WX')
    expect(bulletinAddress(aprsMessageFixture({ kind: 'announcement', bulletin_id: 'A' }))).toBe(
      'BLNA',
    )
    expect(bulletinAddress(aprsMessageFixture({ kind: 'bulletin' }))).toBe('BLN')
  })

  it('names the addressee of a message and the address of a bulletin', () => {
    expect(messageRecipient(aprsMessageFixture())).toBe('G0XYZ')
    expect(messageRecipient(aprsMessageFixture({ addressee: null }))).toBe('—')
    expect(messageRecipient(bulletin)).toBe('BLN2WX')
  })
})

describe('messageMatches', () => {
  it('finds a message by sender, recipient or text, ignoring case', () => {
    const message = aprsMessageFixture()
    expect(messageMatches(message, 'm0abc')).toBe(true)
    expect(messageMatches(message, 'g0xyz')).toBe(true)
    expect(messageMatches(message, 's20')).toBe(true)
    expect(messageMatches(bulletin, 'bln2wx')).toBe(true)
    expect(messageMatches(message, 'nothing')).toBe(false)
  })
})

describe('messagesForStation', () => {
  it('keeps what the station sent or was sent, in order', () => {
    const sent = aprsMessageFixture({ id: 1 })
    const received = aprsMessageFixture({ id: 2, sender: 'G0XYZ', addressee: 'M0ABC-9' })
    const unrelated = aprsMessageFixture({ id: 3, sender: 'G0XYZ', addressee: 'G4AAA' })
    expect(messagesForStation([sent, unrelated, received, bulletin], 'M0ABC-9')).toEqual([
      sent,
      received,
    ])
  })
})

describe('messageRow', () => {
  const heard = formatHeardTime(APRS_FIXTURE_HEARD_MS)

  it('reads a message as sender → addressee under MESSAGES', () => {
    expect(messageRow(aprsMessageFixture(), 3)).toEqual({
      key: 'aprs-msg:1',
      primary: 'M0ABC-9 → G0XYZ',
      secondary: `Meet on S20 · ${heard}`,
      optionLabel: `Message from M0ABC-9 to G0XYZ, heard ${heard}: Meet on S20`,
      groupLabel: APRS_MESSAGES_GROUP_LABEL,
      groupMeta: '3',
    })
  })

  it('reads a bulletin under BULLETINS', () => {
    const row = messageRow(bulletin, 1)
    expect(row.primary).toBe('G4BLN → BLN2WX')
    expect(row.groupLabel).toBe(APRS_BULLETINS_GROUP_LABEL)
    expect(row.optionLabel).toMatch(/^Bulletin from G4BLN to BLN2WX/)
  })

  it('clips long text in the row but keeps it whole in the accessible name', () => {
    const text = 'x'.repeat(60)
    const row = messageRow(aprsMessageFixture({ text }), 1)
    expect(row.secondary).toBe(`${'x'.repeat(47)}… · ${heard}`)
    expect(row.optionLabel).toContain(text)
    // Exactly at the limit is not clipped.
    expect(messageRow(aprsMessageFixture({ text: 'y'.repeat(48) }), 1).secondary).toBe(
      `${'y'.repeat(48)} · ${heard}`,
    )
  })
})

describe('messageRows', () => {
  it('puts bulletins first, each group contiguous and counted', () => {
    const first = aprsMessageFixture({ id: 1 })
    const second = aprsMessageFixture({ id: 2 })
    const rows = messageRows([first, bulletin, second])
    expect(rows.map((row) => row.key)).toEqual(['aprs-msg:7', 'aprs-msg:1', 'aprs-msg:2'])
    expect(rows.map((row) => row.groupMeta)).toEqual(['1', '2', '2'])
  })

  it('is empty with no messages', () => {
    expect(messageRows([])).toEqual([])
  })
})
