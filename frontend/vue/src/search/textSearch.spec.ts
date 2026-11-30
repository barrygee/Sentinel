import { describe, it, expect } from 'vitest'
import { createSearchRecord, searchRecords, splitQueryWords } from './textSearch'

describe('splitQueryWords', () => {
  it('trims, lower-cases and splits on whitespace', () => {
    expect(splitQueryWords('  Record   AUDIO\tNow ')).toEqual(['record', 'audio', 'now'])
  })

  it('returns no words for an empty or blank query', () => {
    expect(splitQueryWords('')).toEqual([])
    expect(splitQueryWords('   \t ')).toEqual([])
  })

  it('keeps one-letter words', () => {
    expect(splitQueryWords('a b')).toEqual(['a', 'b'])
  })
})

describe('createSearchRecord', () => {
  it('keeps the item and a lower-cased copy of each text', () => {
    expect(createSearchRecord('item', ['Alpha BETA', ''])).toEqual({
      item: 'item',
      lowerCaseTexts: ['alpha beta', ''],
    })
  })

  it('does not change the texts it was given', () => {
    const texts = ['Alpha']
    createSearchRecord('item', texts)
    expect(texts).toEqual(['Alpha'])
  })
})

describe('searchRecords', () => {
  const records = [
    createSearchRecord('radios', ['Connect a radio and record audio']),
    createSearchRecord('maps', ['Offline maps and tiles']),
    createSearchRecord('audio-only', ['Audio levels']),
  ]

  it('returns nothing for an empty or blank query', () => {
    expect(searchRecords(records, '')).toEqual([])
    expect(searchRecords(records, '    ')).toEqual([])
  })

  it('matches case-insensitively', () => {
    expect(searchRecords(records, 'OFFLINE')).toEqual(['maps'])
  })

  it('finds a typed word as a substring, including inside a word', () => {
    expect(searchRecords(records, 'ecor')).toEqual(['radios'])
  })

  it('returns matches in source order', () => {
    expect(searchRecords(records, 'audio')).toEqual(['radios', 'audio-only'])
  })

  it('requires every word, in any order and not as a phrase', () => {
    expect(searchRecords(records, 'audio record')).toEqual(['radios'])
    // Not adjacent in the text, and in a different order from the text.
    expect(searchRecords(records, 'record connect')).toEqual(['radios'])
  })

  it('excludes a record that is missing one of the words', () => {
    expect(searchRecords(records, 'audio offline')).toEqual([])
  })

  it('finds each word in any one of the record texts', () => {
    const multiTextRecords = [createSearchRecord('item', ['Alpha', 'beta gamma'])]
    expect(searchRecords(multiTextRecords, 'alpha gamma')).toEqual(['item'])
    expect(searchRecords(multiTextRecords, 'alpha delta')).toEqual([])
  })

  it('never matches an empty text', () => {
    expect(searchRecords([createSearchRecord('empty', [''])], 'a')).toEqual([])
  })
})
