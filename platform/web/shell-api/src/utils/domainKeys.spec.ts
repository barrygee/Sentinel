import { describe, it, expect } from 'vitest'
import { onlineKey, offgridKey } from './domainKeys'

describe('domainKeys', () => {
  it('returns the one online key every section uses', () => {
    expect(onlineKey('space')).toBe('onlineUrl')
    expect(onlineKey('sea')).toBe('onlineUrl')
  })

  it('returns the air-specific offgrid key and the generic fallback', () => {
    expect(offgridKey('air')).toBe('offgridDataSourceURL')
    expect(offgridKey('sdr')).toBe('offgridSource')
  })
})
