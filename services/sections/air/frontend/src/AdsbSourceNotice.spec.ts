import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  registerSettingsSection,
  resetSettingsRegistryForTests,
} from '@sentinel/shell-api/shell/settingsRegistry'

import AdsbSourceNotice from './AdsbSourceNotice.vue'

/**
 * Tests for the message that explains an empty off-grid map.
 *
 * This component exists because the original failure said nothing: a mis-tuned
 * dongle, a device another consumer had claimed, and an unreachable Pi all
 * looked exactly like quiet skies. So the assertions here are about *speaking* —
 * that the reason reaches the operator, and that the one case they can resolve
 * from here carries the control to resolve it.
 */

const RESERVED = {
  code: 'device_reserved',
  message: 'Voice decoder is using this device.',
  holder: 'sentinel:other',
}

const NO_SOURCE = {
  code: 'no_source',
  message:
    'No SDR Manager device is set as the Off Grid ADS-B source. Choose one in Settings → AIR.',
}

describe('AdsbSourceNotice', () => {
  beforeEach(() => {
    // The banner's Settings links read the settings store and the nav registry.
    setActivePinia(createPinia())
    resetSettingsRegistryForTests()
    registerSettingsSection({ key: 'air', label: 'AIR', order: 10, domain: true })
  })

  it('says nothing when there is nothing wrong', () => {
    // A successful claim needs no announcement — the aircraft are the
    // confirmation, and a permanent banner would just be furniture.
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: null, isClaiming: false },
    })

    expect(wrapper.text()).toBe('')
  })

  it('shows the reason the map is empty', () => {
    const wrapper = mount(AdsbSourceNotice, {
      props: {
        error: { code: 'host_unreachable', message: 'That Pi is not answering.' },
        isClaiming: false,
      },
    })

    expect(wrapper.text()).toContain('That Pi is not answering.')
  })

  it('is announced to assistive technology', () => {
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: RESERVED, isClaiming: false },
    })

    expect(wrapper.find('[role="status"]').exists()).toBe(true)
  })

  it('offers to take the device when something else holds it', () => {
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: RESERVED, isClaiming: false },
    })

    expect(wrapper.find('.adsb-source-notice-action').text()).toBe('Take control')
  })

  it('emits when the operator takes control', async () => {
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: RESERVED, isClaiming: false },
    })

    await wrapper.find('.adsb-source-notice-action').trigger('click')

    expect(wrapper.emitted('takeControl')).toHaveLength(1)
  })

  it('offers no action for a failure taking the device cannot fix', () => {
    // Forcing a claim would not help a Pi that is switched off, and offering it
    // would invite an operator to fight for a device nobody is holding.
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: { code: 'host_unreachable', message: 'down' }, isClaiming: false },
    })

    expect(wrapper.find('.adsb-source-notice-action').exists()).toBe(false)
  })

  it('disables the action while a claim is in flight', () => {
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: RESERVED, isClaiming: true },
    })

    const button = wrapper.find('.adsb-source-notice-action')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.text()).toBe('Taking…')
  })

  it('dims the map when no SDR is set as the source', () => {
    // A missing source never clears by itself, so the empty map is dimmed too.
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: NO_SOURCE, isClaiming: false },
    })

    expect(wrapper.find('.map-dim-overlay').exists()).toBe(true)
  })

  it('leaves the map undimmed for a failure that can clear by itself', () => {
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: RESERVED, isClaiming: false },
    })

    expect(wrapper.find('.map-dim-overlay').exists()).toBe(false)
  })

  it('links the Settings path to the AIR settings', async () => {
    const wrapper = mount(AdsbSourceNotice, {
      props: { error: NO_SOURCE, isClaiming: false },
    })
    const settingsStore = useSettingsStore()

    const link = wrapper.find('.settings-path-link')
    expect(link.text()).toBe('Settings → AIR')
    await link.trigger('click')

    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('air')
  })
})
