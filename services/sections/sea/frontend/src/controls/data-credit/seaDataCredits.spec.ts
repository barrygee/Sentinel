import { describe, it, expect } from 'vitest'
import { creditForSource, creditsForSources, SEA_DATA_CREDITS } from './seaDataCredits'

/**
 * Which credit each Open Waters `source` calls for. The wording is Open Waters'
 * licence FAQ's; what matters here is that every source lands on the right
 * licence and that the radio's own ships are never credited.
 */
describe('creditForSource', () => {
  it.each([
    ['kystverket', SEA_DATA_CREDITS.kystverket],
    ['barentswatch', SEA_DATA_CREDITS.barentswatch],
    ['digitraffic', SEA_DATA_CREDITS.digitraffic],
    ['aishub', SEA_DATA_CREDITS.aishub],
  ])('gives the open feed %s its own credit', (source, credit) => {
    expect(creditForSource(source)).toBe(credit)
  })

  it.each(['station:ed25519:abc', 'udp:84a377dcf41b', 'mmsi:2320001', 'peer:relay/udp:1f'])(
    'gives the volunteer receiver %s the ODbL notice',
    (source) => {
      expect(creditForSource(source)).toBe(SEA_DATA_CREDITS.volunteers)
    },
  )

  it('credits Open Waters itself for a source it has no wording for', () => {
    expect(creditForSource('some-new-feed')).toBe(SEA_DATA_CREDITS.openWaters)
  })

  it.each([['sdr'], [null], [undefined], ['']])('credits nothing for %s', (source) => {
    expect(creditForSource(source)).toBeNull()
  })

  it('does not take a volunteer prefix from the middle of a name', () => {
    expect(creditForSource('my-udp:feed')).toBe(SEA_DATA_CREDITS.openWaters)
  })
})

describe('creditsForSources', () => {
  it('lists each credit once, in the fixed order, whatever order the ships came in', () => {
    const credits = creditsForSources(['udp:1', 'aishub', 'udp:2', 'kystverket', 'aishub'])
    expect(credits.map((credit) => credit.id)).toEqual(['kystverket', 'aishub', 'volunteers'])
  })

  it('is empty for ships heard by the radio or with no source', () => {
    expect(creditsForSources(['sdr', null, undefined])).toEqual([])
    expect(creditsForSources([])).toEqual([])
  })
})

describe('SEA_DATA_CREDITS', () => {
  it('gives every credit a unique id and a link that opens in a new tab', () => {
    const credits = Object.values(SEA_DATA_CREDITS)
    expect(new Set(credits.map((credit) => credit.id)).size).toBe(credits.length)
    for (const credit of credits) {
      expect(credit.attribution).toContain('target="_blank" rel="noopener"')
    }
  })

  it('names each licence the sources require', () => {
    expect(SEA_DATA_CREDITS.kystverket.attribution).toContain('NLOD 2.0')
    expect(SEA_DATA_CREDITS.barentswatch.attribution).toContain('BarentsWatch')
    expect(SEA_DATA_CREDITS.digitraffic.attribution).toContain('CC BY 4.0')
    expect(SEA_DATA_CREDITS.digitraffic.attribution).toContain('(modified)')
    expect(SEA_DATA_CREDITS.volunteers.attribution).toContain('ODbL 1.0')
    expect(SEA_DATA_CREDITS.aishub.attribution).toContain('AISHub contributors')
  })
})
