import { describe, expect, it } from 'vitest'
import { summariseKnownFrequencyLabels } from './knownFrequencyLabelSummary'

describe('summariseKnownFrequencyLabels', () => {
  it('returns no lines for no names', () => {
    expect(summariseKnownFrequencyLabels([])).toEqual([])
  })

  it('keeps a lone numbered name as it is', () => {
    expect(summariseKnownFrequencyLabels(['PMR446 Ch 8'])).toEqual(['PMR446 Ch 8'])
  })

  it('collapses consecutive channel numbers into one range', () => {
    const labels = Array.from({ length: 16 }, (_unused, index) => `PMR446 Ch ${index + 1}`)
    expect(summariseKnownFrequencyLabels(labels)).toEqual(['PMR446 Ch 1–16'])
  })

  it('writes a pair of neighbours as a range too', () => {
    expect(summariseKnownFrequencyLabels(['Ch 7', 'Ch 8'])).toEqual(['Ch 7–8'])
  })

  it('splits the numbers at every gap, keeping lone numbers bare', () => {
    expect(summariseKnownFrequencyLabels(['Ch 1', 'Ch 3', 'Ch 4', 'Ch 5', 'Ch 9'])).toEqual([
      'Ch 1, 3–5, 9',
    ])
  })

  it('sorts the numbers whatever order the names arrive in', () => {
    expect(summariseKnownFrequencyLabels(['Ch 3', 'Ch 1', 'Ch 2'])).toEqual(['Ch 1–3'])
  })

  it('counts a repeated number once', () => {
    expect(summariseKnownFrequencyLabels(['Ch 2', 'Ch 2', 'Ch 3'])).toEqual(['Ch 2–3'])
  })

  it('gives each prefix its own line, in the order each first appears', () => {
    const interleaved: string[] = []
    for (let channel = 1; channel <= 32; channel++) {
      interleaved.push(`Digital PMR446 Ch ${channel}`)
      if (channel % 2 === 0) interleaved.push(`PMR446 Ch ${channel / 2}`)
    }
    expect(summariseKnownFrequencyLabels(interleaved)).toEqual([
      'Digital PMR446 Ch 1–32',
      'PMR446 Ch 1–16',
    ])
  })

  it('keeps names without a trailing number, dropping duplicates, in first-appearance order', () => {
    expect(
      summariseKnownFrequencyLabels(['Tyne Tunnel', 'Ch 1', 'Buses', 'Tyne Tunnel', 'Ch 2']),
    ).toEqual(['Tyne Tunnel', 'Ch 1–2', 'Buses'])
  })

  it('treats a name with a number in the middle as un-numbered', () => {
    expect(summariseKnownFrequencyLabels(['PMR446 calling', 'PMR446 calling'])).toEqual([
      'PMR446 calling',
    ])
  })

  it('keeps a plain name apart from numbered names that share its text', () => {
    expect(summariseKnownFrequencyLabels(['Ch ', 'Ch 1'])).toEqual(['Ch ', 'Ch 1'])
  })

  it('ignores trailing spaces after the number', () => {
    expect(summariseKnownFrequencyLabels(['Ch 1 ', 'Ch 2'])).toEqual(['Ch 1–2'])
  })

  it('handles names that are only a number', () => {
    expect(summariseKnownFrequencyLabels(['146', '147', '150'])).toEqual(['146–147, 150'])
  })
})
