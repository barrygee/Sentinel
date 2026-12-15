import { describe, it, expect, beforeEach, vi } from 'vitest'
import { REMOVED_STORAGE_KEYS, clearRemovedStorageKeys } from './removedStorageKeys'

describe('clearRemovedStorageKeys', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('lists the keys left behind by removed features', () => {
    expect([...REMOVED_STORAGE_KEYS]).toEqual([
      'sdrTrunkTrackingEnabled',
      'sdrTrunkChannelMap',
      'adsbLabelFields',
      'sentinel_app_connectivityProbeUrl',
      'airReplayEnabled',
      'sentinel_app_connectivityMode',
      'sentinel_air_sourceOverride',
      'sentinel_space_sourceOverride',
      'sentinel_sea_sourceOverride',
      'sentinel_land_sourceOverride',
    ])
  })

  it('deletes every listed key', () => {
    REMOVED_STORAGE_KEYS.forEach((key) => localStorage.setItem(key, '1'))
    clearRemovedStorageKeys()
    REMOVED_STORAGE_KEYS.forEach((key) => expect(localStorage.getItem(key)).toBeNull())
  })

  it('leaves keys belonging to live features alone', () => {
    // The cleanup runs before the stores hydrate, so touching a live cache key
    // would silently reset a user's setting on next load.
    localStorage.setItem('sdrShowBandPlan', '0')
    localStorage.setItem('appNotificationSound', '1')
    localStorage.setItem('sdrTrunkTrackingEnabled', '1')

    clearRemovedStorageKeys()

    expect(localStorage.getItem('sdrShowBandPlan')).toBe('0')
    expect(localStorage.getItem('appNotificationSound')).toBe('1')
    expect(localStorage.getItem('sdrTrunkTrackingEnabled')).toBeNull()
  })

  it('is a no-op when the keys are already absent', () => {
    expect(() => clearRemovedStorageKeys()).not.toThrow()
    expect(localStorage.length).toBe(0)
  })

  it('is idempotent across repeated startups', () => {
    localStorage.setItem('sdrTrunkChannelMap', 'site-a.csv')
    localStorage.setItem('sdrShowBandPlan', '1')
    clearRemovedStorageKeys()
    clearRemovedStorageKeys()
    expect(localStorage.getItem('sdrTrunkChannelMap')).toBeNull()
    expect(localStorage.getItem('sdrShowBandPlan')).toBe('1')
  })

  it('swallows a storage failure rather than breaking startup', () => {
    // Private mode / blocked storage: the stale keys are inert, so failing to
    // clear them must not throw out of app startup.
    // Spy on the instance, not Storage.prototype: the test harness swaps in its
    // own in-memory storage object (see src/test/setup.ts), which a prototype
    // spy would never intercept.
    const removeItem = vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => clearRemovedStorageKeys()).not.toThrow()
    expect(removeItem).toHaveBeenCalled()
  })
})
