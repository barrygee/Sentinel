import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { maidenheadGridSystem } from '@sentinel/map-kit/utils/grids/maidenhead'
import { useMapGrid } from './useMapGrid'

const STORAGE_KEY = 'test_mapGrid'
const FORMER_SWITCH_KEY = 'test_maidenheadGrid'

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('useMapGrid', () => {
  it('starts off with nothing saved', () => {
    const { selectedGrid, selectedGridSystem } = useMapGrid(STORAGE_KEY)
    expect(selectedGrid.value).toBeNull()
    expect(selectedGridSystem.value).toBeNull()
  })

  it('selects a grid, and turns it off when it is selected again', () => {
    const { selectedGrid, selectedGridSystem, selectGrid } = useMapGrid(STORAGE_KEY)
    selectGrid('maidenhead')
    expect(selectedGrid.value).toBe('maidenhead')
    expect(selectedGridSystem.value).toBe(maidenheadGridSystem)
    selectGrid('maidenhead')
    expect(selectedGrid.value).toBeNull()
    expect(selectedGridSystem.value).toBeNull()
  })

  it('remembers the selection, on or off, for the next visit', () => {
    useMapGrid(STORAGE_KEY).selectGrid('maidenhead')
    const secondVisit = useMapGrid(STORAGE_KEY)
    expect(secondVisit.selectedGrid.value).toBe('maidenhead')
    secondVisit.selectGrid('maidenhead')
    expect(useMapGrid(STORAGE_KEY).selectedGrid.value).toBeNull()
  })

  it('starts off when the saved grid is one this version does not have', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify('not-a-grid'))
    expect(useMapGrid(STORAGE_KEY).selectedGrid.value).toBeNull()
  })

  describe('former Maidenhead switch', () => {
    it('carries over a switch that was on, and deletes it', () => {
      localStorage.setItem(FORMER_SWITCH_KEY, '1')
      expect(useMapGrid(STORAGE_KEY, FORMER_SWITCH_KEY).selectedGrid.value).toBe('maidenhead')
      expect(localStorage.getItem(FORMER_SWITCH_KEY)).toBeNull()
      // Saved under the new key, so the next visit no longer needs the old one.
      expect(useMapGrid(STORAGE_KEY).selectedGrid.value).toBe('maidenhead')
    })

    it('stays off for a switch that was off, and deletes it', () => {
      localStorage.setItem(FORMER_SWITCH_KEY, '0')
      expect(useMapGrid(STORAGE_KEY, FORMER_SWITCH_KEY).selectedGrid.value).toBeNull()
      expect(localStorage.getItem(FORMER_SWITCH_KEY)).toBeNull()
    })

    it('never overrides a selection already saved', () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify('off'))
      localStorage.setItem(FORMER_SWITCH_KEY, '1')
      expect(useMapGrid(STORAGE_KEY, FORMER_SWITCH_KEY).selectedGrid.value).toBeNull()
    })

    it('starts off when there was no switch, or storage is blocked', () => {
      expect(useMapGrid(STORAGE_KEY, FORMER_SWITCH_KEY).selectedGrid.value).toBeNull()
      vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      expect(useMapGrid(STORAGE_KEY, FORMER_SWITCH_KEY).selectedGrid.value).toBeNull()
    })
  })
})
