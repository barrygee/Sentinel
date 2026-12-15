import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import { useOffgridAisDecode } from './useOffgridAisDecode'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'

/**
 * Tests for running AIS decode while SEA is watching.
 *
 * The behaviour worth pinning is *when* the radio is held: failing to start
 * leaves the Sea map permanently empty with no error to explain it.
 *
 * The deliberate asymmetry with AIR's ADS-B claim is also pinned here —
 * navigating away must NOT stop decode, because a vessel picture is built up
 * over minutes and tearing it down would mean an empty map on every visit.
 */

/** Mount the composable in a throwaway component so lifecycle hooks run. */
function mountDecode() {
  const harness = defineComponent({
    setup() {
      return { decodeState: useOffgridAisDecode() }
    },
    template: '<div />',
  })
  return mount(harness)
}

// Decode runs through the `radio` capability's decoders (F10) — a fake here.
let fakeRadio: ReturnType<typeof provideFakeRadio>
let startSpy: ReturnType<typeof provideFakeRadio>['decoders']['start']
let stopSpy: ReturnType<typeof provideFakeRadio>['decoders']['stop']

/** Designate a radio as SEA's AIS receiver. */
function designateReceiver(radioId: number | null) {
  const settingsStore = useSettingsStore()
  settingsStore.allSettings.sea = { ...settingsStore.allSettings.sea, aisSdrRadioId: radioId }
}

beforeEach(() => {
  setActivePinia(createPinia())
  fakeRadio = provideFakeRadio()
  startSpy = fakeRadio.decoders.start
  stopSpy = fakeRadio.decoders.stop
})

afterEach(() => {
  fakeRadio.withdraw()
  vi.restoreAllMocks()
})

describe('useOffgridAisDecode', () => {
  describe('when to decode', () => {
    it('starts on mount with a designated receiver', async () => {
      designateReceiver(7)

      mountDecode()
      await nextTick()

      expect(startSpy).toHaveBeenCalledWith('ais', 7)
    })

    it('does not decode when no receiver is designated', async () => {
      designateReceiver(null)

      mountDecode()
      await nextTick()

      expect(startSpy).not.toHaveBeenCalled()
    })

    it('ignores a non-numeric stored receiver', async () => {
      // A config JSON could carry anything; a string radio id must not become
      // a start call for radio NaN.
      const settingsStore = useSettingsStore()
      settingsStore.allSettings.sea = { aisSdrRadioId: 'seven' }

      mountDecode()
      await nextTick()

      expect(startSpy).not.toHaveBeenCalled()
    })
  })

  describe('releasing the radio', () => {
    it('keeps decoding after the view unmounts', async () => {
      // The deliberate difference from AIR's ADS-B claim: a vessel picture is
      // accumulated over minutes, so navigating away must not discard it.
      designateReceiver(7)
      const wrapper = mountDecode()
      await nextTick()

      wrapper.unmount()
      await nextTick()

      expect(stopSpy).not.toHaveBeenCalled()
    })

    it('stops decode when the receiver is cleared', async () => {
      designateReceiver(7)
      mountDecode()
      await nextTick()
      fakeRadio.state.activeDecoders.ais = 7

      designateReceiver(null)
      await nextTick()

      expect(stopSpy).toHaveBeenCalledWith('ais', 7)
    })

    it('does not call stop when nothing is decoding', async () => {
      designateReceiver(null)

      mountDecode()
      await nextTick()

      expect(stopSpy).not.toHaveBeenCalled()
    })

    it('hands decode over when the designated receiver changes', async () => {
      // One backend bridge, so starting on another radio is the handover —
      // an explicit stop first would only create a gap.
      designateReceiver(7)
      mountDecode()
      await nextTick()
      fakeRadio.state.activeDecoders.ais = 7

      designateReceiver(9)
      await nextTick()

      expect(startSpy).toHaveBeenLastCalledWith('ais', 9)
      expect(stopSpy).not.toHaveBeenCalled()
    })
  })

  describe('with no section providing a radio', () => {
    it('decodes nothing, and does not fail', async () => {
      fakeRadio.withdraw()
      designateReceiver(7)

      const wrapper = mountDecode()
      await nextTick()

      expect(startSpy).not.toHaveBeenCalled()
      expect(wrapper.vm.decodeState.designatedRadioId.value).toBe(7)
    })
  })

  describe('exposed state', () => {
    it('reports the designated receiver', async () => {
      designateReceiver(7)

      const wrapper = mountDecode()
      await nextTick()

      expect(wrapper.vm.decodeState.designatedRadioId.value).toBe(7)
    })

    it('reports no receiver when none is designated', async () => {
      const wrapper = mountDecode()
      await nextTick()

      expect(wrapper.vm.decodeState.designatedRadioId.value).toBe(null)
    })
  })
})
