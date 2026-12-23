import { describe, expect, it } from 'vitest'
import { GRID_SYSTEMS, gridSystemForId } from './gridSystems'

describe('GRID_SYSTEMS', () => {
  it('offers Maidenhead, British National Grid, MGRS, USNG, then GARS', () => {
    expect(GRID_SYSTEMS.map((gridSystem) => gridSystem.id)).toEqual([
      'maidenhead',
      'bng',
      'mgrs',
      'usng',
      'gars',
    ])
  })

  it.each(GRID_SYSTEMS)('$id: says its on-screen glyph in its accessible name', (gridSystem) => {
    // Voice control goes by what is written on the button (WCAG 2.5.3).
    expect(gridSystem.accessibleLabel).toContain(gridSystem.glyph)
  })
})

describe('gridSystemForId', () => {
  it('finds a grid by id', () => {
    expect(gridSystemForId('maidenhead')?.label).toBe('MAIDENHEAD LOCATOR')
  })

  it('gives null for no grid, and for one this version does not have', () => {
    expect(gridSystemForId(null)).toBeNull()
    expect(gridSystemForId('not-a-grid' as never)).toBeNull()
  })
})
