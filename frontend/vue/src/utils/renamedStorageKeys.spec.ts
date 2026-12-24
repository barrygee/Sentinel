import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { moveRenamedStorageKeys } from './renamedStorageKeys'

describe('moveRenamedStorageKeys', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('moves every LAND choice to its COMMS key', () => {
    localStorage.setItem('sentinel_land_mapGrid', 'bng')
    localStorage.setItem('sentinel_land_filterQuery', '')

    moveRenamedStorageKeys()

    expect(localStorage.getItem('sentinel_comms_mapGrid')).toBe('bng')
    expect(localStorage.getItem('sentinel_comms_filterQuery')).toBe('')
    expect(localStorage.getItem('sentinel_land_mapGrid')).toBeNull()
    expect(localStorage.getItem('sentinel_land_filterQuery')).toBeNull()
  })

  it('keeps a choice already made under the current key', () => {
    localStorage.setItem('sentinel_land_mapGrid', 'bng')
    localStorage.setItem('sentinel_comms_mapGrid', 'maidenhead')

    moveRenamedStorageKeys()

    expect(localStorage.getItem('sentinel_comms_mapGrid')).toBe('maidenhead')
    expect(localStorage.getItem('sentinel_land_mapGrid')).toBeNull()
  })

  it('leaves other keys alone, including one that only contains the old prefix', () => {
    localStorage.setItem('sentinel_air_filterQuery', 'BAW')
    localStorage.setItem('copy_of_sentinel_land_mapGrid', 'bng')

    moveRenamedStorageKeys()

    expect(localStorage.length).toBe(2)
    expect(localStorage.getItem('sentinel_air_filterQuery')).toBe('BAW')
    expect(localStorage.getItem('copy_of_sentinel_land_mapGrid')).toBe('bng')
  })

  it('swallows a storage failure rather than breaking startup', () => {
    localStorage.setItem('sentinel_land_mapGrid', 'bng')
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(() => moveRenamedStorageKeys()).not.toThrow()

    expect(setItem).toHaveBeenCalled()
    // The old value is still there to carry over next time.
    expect(localStorage.getItem('sentinel_land_mapGrid')).toBe('bng')
  })
})
