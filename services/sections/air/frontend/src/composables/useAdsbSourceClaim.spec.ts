import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import { useAdsbSourceClaim } from './useAdsbSourceClaim'
import * as adsbSourceApi from '../services/adsbSourceApi'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'

/**
 * Tests for holding the SDR Manager dongle while AIR watches.
 *
 * The behaviour worth pinning is *when* the device is held: failing to claim
 * leaves AIR with no aircraft, and failing to release on the way out holds a
 * dongle nobody is using until the lease lapses.
 *
 * The renewal timer matters for the same reason — it is what keeps the lease
 * alive, and a cadence taken from the wrong place would let it expire under a
 * view that is still showing aircraft.
 */

function claimResponse(overrides: Partial<adsbSourceApi.AdsbClaim> = {}): adsbSourceApi.AdsbClaim {
  return {
    source: { sdr_manager_host_id: 1, sdr_manager_device_id: 'serial:ADSB' },
    reservation: {
      device_id: 'serial:ADSB',
      holder: 'sentinel:me',
      label: 'Sentinel — AIR (ADS-B)',
      reserved_at: 1,
      expires_at: 120_001,
    },
    tuned: { center_hz: 1_090_000_000, sample_rate: 2_400_000 },
    renew_within_seconds: 30,
    ...overrides,
  }
}

/** Mount the composable in a throwaway component so lifecycle hooks run. */
function mountClaim() {
  const harness = defineComponent({
    setup() {
      return { claimState: useAdsbSourceClaim() }
    },
    template: '<div />',
  })
  return mount(harness)
}

let claimSpy: ReturnType<typeof vi.spyOn>
let releaseSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
  claimSpy = vi
    .spyOn(adsbSourceApi, 'claimAdsbSource')
    .mockResolvedValue({ claim: claimResponse() })
  releaseSpy = vi.spyOn(adsbSourceApi, 'releaseAdsbSource').mockResolvedValue()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useAdsbSourceClaim', () => {
  describe('when to hold the device', () => {
    it('claims on mount', async () => {
      mountClaim()
      await nextTick()

      expect(claimSpy).toHaveBeenCalledTimes(1)
    })

    it.each(['online', 'offgrid'] as const)(
      "claims whatever connectivity mode is stored (%s): the dongle is AIR's only source",
      async (mode) => {
        useAppStore().setConnectivityMode(mode)
        useSettingsStore().setSetting('air', 'sourceOverride', mode)

        mountClaim()
        await nextTick()

        expect(claimSpy).toHaveBeenCalledTimes(1)
      },
    )

    it('neither re-claims nor releases when the stored mode changes', async () => {
      mountClaim()
      await nextTick()
      claimSpy.mockClear()

      useAppStore().setConnectivityMode('online')
      useSettingsStore().setSetting('air', 'sourceOverride', 'online')
      await nextTick()

      expect(claimSpy).not.toHaveBeenCalled()
      expect(releaseSpy).not.toHaveBeenCalled()
    })

    it('releases on unmount', async () => {
      const wrapper = mountClaim()
      await nextTick()

      wrapper.unmount()

      expect(releaseSpy).toHaveBeenCalled()
    })
  })

  describe('keeping the lease alive', () => {
    it('renews on the cadence the server asked for', async () => {
      // The interval belongs to the SDR host's TTL, not to this client — guessing
      // would either renew pointlessly often or let the lease lapse.
      mountClaim()
      await nextTick()
      claimSpy.mockClear()

      await vi.advanceTimersByTimeAsync(30_000)

      expect(claimSpy).toHaveBeenCalledTimes(1)
    })

    it('keeps renewing for as long as it is mounted', async () => {
      mountClaim()
      await nextTick()
      claimSpy.mockClear()

      await vi.advanceTimersByTimeAsync(90_000)

      expect(claimSpy).toHaveBeenCalledTimes(3)
    })

    it('stops renewing once unmounted', async () => {
      const wrapper = mountClaim()
      await nextTick()
      wrapper.unmount()
      claimSpy.mockClear()

      await vi.advanceTimersByTimeAsync(120_000)

      expect(claimSpy).not.toHaveBeenCalled()
    })

    it('never forces on a renewal', async () => {
      // A timer must not quietly win a fight over hardware that it lost a
      // moment ago; taking a device is the operator's decision.
      mountClaim()
      await nextTick()

      await vi.advanceTimersByTimeAsync(30_000)

      expect(claimSpy).not.toHaveBeenCalledWith(true)
    })
  })

  describe('reporting failures', () => {
    it('records why the claim failed', async () => {
      claimSpy.mockResolvedValue({
        error: { code: 'device_reserved', message: 'Voice decoder has it.', holder: 'other' },
      })

      const wrapper = mountClaim()
      await nextTick()
      await nextTick()

      expect(wrapper.vm.claimState.error.value?.code).toBe('device_reserved')
    })

    it('keeps retrying after a failure', async () => {
      // A busy device or a rebooting Pi usually frees up, and the existing
      // cadence picks it up without the operator doing anything.
      claimSpy.mockResolvedValue({ error: { code: 'host_unreachable', message: 'down' } })
      mountClaim()
      await nextTick()
      await nextTick()
      claimSpy.mockClear()

      await vi.advanceTimersByTimeAsync(60_000)

      expect(claimSpy).toHaveBeenCalled()
    })

    it('clears the error once a later attempt succeeds', async () => {
      claimSpy.mockResolvedValue({ error: { code: 'host_unreachable', message: 'down' } })
      const wrapper = mountClaim()
      await nextTick()
      await nextTick()
      claimSpy.mockResolvedValue({ claim: claimResponse() })

      await vi.advanceTimersByTimeAsync(30_000)

      expect(wrapper.vm.claimState.error.value).toBeNull()
      expect(wrapper.vm.claimState.claim.value).not.toBeNull()
    })
  })

  describe('taking control', () => {
    it('forces the claim when the operator asks', async () => {
      const wrapper = mountClaim()
      await nextTick()

      await wrapper.vm.claimState.takeControl()

      expect(claimSpy).toHaveBeenCalledWith(true)
    })
  })
})
