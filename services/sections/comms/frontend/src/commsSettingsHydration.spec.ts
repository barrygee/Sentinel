import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useCommsStore } from './stores/comms'
import { hydrateCommsFromSettings } from './commsSettingsHydration'

// Comms's boot hydration (moved out of main.ts): the APRS station label fields.
let fetchSpy: ReturnType<typeof vi.fn>

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  fetchSpy = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal('fetch', fetchSpy)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('hydrateCommsFromSettings', () => {
  it('merges the stored label fields over the current ones', () => {
    const commsStore = useCommsStore()
    const before = { ...commsStore.aprsLabelFields }

    hydrateCommsFromSettings({ comms: { labelDataPoints: { comment: true } } })

    expect(commsStore.aprsLabelFields).toEqual({ ...before, comment: true })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it.each([
    ['missing', {}],
    ['not an object', { labelDataPoints: 3 }],
    ['an array', { labelDataPoints: ['comment'] }],
  ])(
    "seeds this browser's fields into the settings when the stored ones are %s",
    (_label, comms) => {
      const commsStore = useCommsStore()

      hydrateCommsFromSettings({ comms })

      expect(fetchSpy).toHaveBeenCalledExactlyOnceWith('/api/settings/comms/labelDataPoints', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: commsStore.aprsLabelFields }),
      })
    },
  )

  it('swallows a failed seed write', async () => {
    fetchSpy.mockRejectedValue(new Error('offline'))
    expect(() => hydrateCommsFromSettings({})).not.toThrow()
    await Promise.resolve()
  })
})
