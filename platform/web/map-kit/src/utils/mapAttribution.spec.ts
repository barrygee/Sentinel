import { describe, expect, it } from 'vitest'
import { MAP_ATTRIBUTION_CONTROL, TERRAIN_ATTRIBUTION } from './mapAttribution'

describe('mapAttribution', () => {
  it('uses the compact credit, which shows on load and collapses on the first drag', () => {
    expect(MAP_ATTRIBUTION_CONTROL).toEqual({ compact: true })
  })

  it('credits Mapterhorn with a link to its list of terrain sources', () => {
    const credit = new DOMParser().parseFromString(TERRAIN_ATTRIBUTION, 'text/html').body
    const link = credit.querySelector('a')
    expect(link?.textContent).toBe('© Mapterhorn')
    expect(link?.getAttribute('href')).toBe('https://mapterhorn.com/attribution/')
    // Opens in a new tab without handing the new page a reference back.
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener')
  })
})
