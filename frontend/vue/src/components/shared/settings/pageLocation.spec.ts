import { describe, expect, it } from 'vitest'
import { isPageEncrypted, pageLocation } from './pageLocation'

describe('pageLocation', () => {
  it('is the window’s own location', () => {
    expect(pageLocation()).toBe(window.location)
  })
})

describe('isPageEncrypted', () => {
  it('is true only for an HTTPS page', () => {
    expect(isPageEncrypted({ protocol: 'https:' })).toBe(true)
    expect(isPageEncrypted({ protocol: 'http:' })).toBe(false)
  })

  it('reads the page’s own location by default (jsdom serves http://localhost)', () => {
    expect(isPageEncrypted()).toBe(false)
  })
})
