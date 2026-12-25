import { describe, expect, it } from 'vitest'
import { ahead, HEARD_AT, routeStop, travelled } from '../testing/meshFixtures'
import {
  ageLabel,
  countLabel,
  dateAndTime,
  durationLabel,
  hopsLabel,
  nodeLabel,
  readingLabel,
  stopLabel,
  timeOfDay,
} from './packetText'

/** The log's wording: names where they are known, and units a person would use. */

const KEY = '0123456789abcdef'

describe('names', () => {
  it.each([
    ['its name', 'Hilltop', 'Hilltop'],
    ['the start of its key with no name', null, '01234567'],
    ['the start of its key with a blank name', '  ', '01234567'],
  ])('calls a node by %s', (_label, name, expected) => {
    expect(nodeLabel({ name, publicKey: KEY })).toBe(expected)
  })

  it.each([
    ['its node’s name', { publicKey: KEY, name: 'Hilltop', namedAs: '01' }, 'Hilltop'],
    ['its node’s key', { publicKey: KEY, name: null, namedAs: '01' }, '01234567'],
    ['the key it was given, cut short', { publicKey: null, namedAs: KEY }, '01234567'],
    ['a claimed name, whole', { publicKey: null, namedAs: 'Somebody else' }, 'Somebody else'],
  ])('calls a stop by %s', (_label, fields, expected) => {
    expect(stopLabel(routeStop(null, null, fields))).toBe(expected)
  })
})

describe('counts', () => {
  it('uses the singular for one only', () => {
    expect([0, 1, 2].map((count) => countLabel(count, 'hop'))).toEqual([
      '0 hops',
      '1 hop',
      '2 hops',
    ])
  })

  it('counts the repeaters, not the ends', () => {
    const sender = routeStop('a', null, { kind: 'sender' })
    const hop = routeStop('b', null)
    expect(hopsLabel({ route: travelled(sender) })).toBe('Heard directly')
    expect(hopsLabel({ route: travelled(sender, hop) })).toBe('1 hop')
    expect(hopsLabel({ route: ahead(hop, hop) })).toBe('2 hops to go')
    expect(hopsLabel({ route: ahead() })).toBe('0 hops to go')
  })
})

describe('times', () => {
  it('gives the operator’s own clock, without am or pm', () => {
    const options = { hour12: false }
    expect(timeOfDay(HEARD_AT)).toBe(new Date(HEARD_AT).toLocaleTimeString(undefined, options))
    expect(dateAndTime(HEARD_AT)).toBe(new Date(HEARD_AT).toLocaleString(undefined, options))
  })

  it.each([
    [-5, '0 ms'],
    [999, '999 ms'],
    [1_000, '1.0 s'],
    [59_900, '59.9 s'],
    [60_000, '1 min'],
    [3_599_999, '59 min'],
    [3_600_000, '1 h'],
    [86_399_999, '23 h'],
    [86_400_000, '1 d'],
  ])('says %d ms as %s', (durationMs, expected) => {
    expect(durationLabel(durationMs)).toBe(expected)
  })

  it('doesn’t count the seconds of an age', () => {
    expect(ageLabel(59_999)).toBe('just now')
    expect(ageLabel(60_000)).toBe('1 min ago')
  })
})

describe('readingLabel', () => {
  it('tells zero from no reading', () => {
    expect(readingLabel(0, 'dB')).toBe('0 dB')
    expect(readingLabel(null, 'dB')).toBe('–')
  })
})
