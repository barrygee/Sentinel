import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { createPinia, setActivePinia } from 'pinia'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  registerSettingsSection,
  resetSettingsRegistryForTests,
} from '@sentinel/shell-api/shell/settingsRegistry'
import CommsSourceNotice from './CommsSourceNotice.vue'
import type { AprsKissInfo } from './stores/comms'
import type { MeshStatus } from '@sentinel/meshcore/api/meshTypes'

/**
 * The notice explaining an empty or stale APRS layer. It must speak only when
 * the operator can act, stay silent for a live source, and point at the setting
 * that fixes it. With no APRS source, choosing APRS shows the no-data card AIR
 * and SEA use, with the rails left up so REPEATERS (which needs no radio or
 * internet) is a click away; with REPEATERS on show it says nothing.
 */

const TNC_ADDRESS = '192.168.1.20:8001'

function kiss(overrides: Partial<AprsKissInfo> = {}): AprsKissInfo {
  return {
    status: 'live',
    error: null,
    server: TNC_ADDRESS,
    connectedAt: 1,
    lastPacketAt: 2,
    packets: 3,
    reconnectAttempt: 0,
    nextAttemptAt: null,
    ...overrides,
  }
}

function notice(info?: AprsKissInfo | null, aprsShown = true) {
  return mount(CommsSourceNotice, { props: { kiss: info, aprsShown } })
}

describe('CommsSourceNotice', () => {
  beforeEach(() => {
    // The source check reads the settings store; the links read the registry.
    setActivePinia(createPinia())
    resetSettingsRegistryForTests()
  })

  describe('with no APRS source', () => {
    it('shows the no-data card over APRS', () => {
      const wrapper = mount(CommsSourceNotice, {
        props: { aprsShown: true },
        attachTo: document.body,
      })
      expect(wrapper.find('.no-url-overlay-title-accent').text()).toBe('COMMS')
      expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No SDR configured.')
      expect(wrapper.find('.no-url-overlay-msg').text()).toContain('Settings › COMMS › APRS')
      expect(wrapper.find('.map-notice').exists()).toBe(false)
      // The rails stay up, so the operator can switch to REPEATERS.
      expect(document.body.dataset.noData).toBeUndefined()
      wrapper.unmount()
    })

    it('counts a blank TNC address as no source', () => {
      useSettingsStore().setSetting('comms', 'aprsKissServer', '  ')
      expect(notice().find('.no-url-overlay').exists()).toBe(true)
    })

    it('leaves REPEATERS uncovered', () => {
      const wrapper = notice(null, false)
      expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
      expect(wrapper.text()).toBe('')
    })

    it('opens COMMS’s APRS settings from the card', async () => {
      const wrapper = notice()
      const settingsStore = useSettingsStore()

      await wrapper.find('.no-url-overlay-btn').trigger('click')

      expect(settingsStore.open).toBe(true)
      expect(settingsStore.activeSection).toBe('comms')
      expect(settingsStore.activePage).toBe('APRS')
    })
  })

  it('says nothing once an APRS SDR is designated', () => {
    useSettingsStore().setSetting('comms', 'aprsSdrRadioId', 2)
    const wrapper = notice()
    expect(wrapper.text()).toBe('')
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  describe('with a KISS TNC', () => {
    beforeEach(() => {
      useSettingsStore().setSetting('comms', 'aprsKissServer', TNC_ADDRESS)
    })

    /** The banner's message, without the "Warning:" prefix it adds for screen readers. */
    function kissMessage(info: AprsKissInfo | null | undefined) {
      return notice(info)
        .text()
        .replace(/^!?Warning:\s*/, '')
    }

    it('counts as a source, so a TNC alone shows no card', () => {
      const wrapper = notice(kiss())
      expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
      expect(wrapper.text()).toBe('')
    })

    it.each([
      ['no KISS status', undefined],
      ['a null KISS status', null],
      ['a live TNC', kiss()],
      ['a TNC still connecting', kiss({ status: 'connecting' })],
    ])('says nothing for %s', (_label, info) => {
      expect(kissMessage(info)).toBe('')
    })

    it('says an unusable address can’t be used, with why, and where to fix it', () => {
      expect(kissMessage(kiss({ status: 'invalid-config', error: 'bad port' }))).toBe(
        "The KISS TNC address can't be used — bad port. Check Settings › COMMS › APRS.",
      )
      expect(kissMessage(kiss({ status: 'invalid-config', error: null }))).toBe(
        "The KISS TNC address can't be used. Check Settings › COMMS › APRS.",
      )
    })

    it('says it can’t reach the TNC and is retrying, with where and why when known', () => {
      expect(kissMessage(kiss({ status: 'reconnecting', error: 'connection refused' }))).toBe(
        "Can't reach the KISS TNC at 192.168.1.20:8001 — connection refused. Retrying.",
      )
      expect(kissMessage(kiss({ status: 'reconnecting', server: null, error: null }))).toBe(
        "Can't reach the KISS TNC. Retrying.",
      )
    })

    it('keeps TNC news off the map while REPEATERS is on show', () => {
      const wrapper = notice(kiss({ status: 'reconnecting' }), false)
      expect(wrapper.find('.comms-source-notice').exists()).toBe(false)
    })

    it('links a banner Settings path to the COMMS settings', async () => {
      registerSettingsSection({ key: 'comms', label: 'COMMS', order: 40, domain: true })
      const wrapper = notice(kiss({ status: 'invalid-config' }))
      const settingsStore = useSettingsStore()

      await wrapper.find('.settings-path-link').trigger('click')

      expect(settingsStore.open).toBe(true)
      expect(settingsStore.activeSection).toBe('comms')
    })

    it('has no accessibility violations while showing', async () => {
      const wrapper = notice(kiss({ status: 'reconnecting' }))
      expect(
        await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
      ).toHaveNoViolations()
    })
  })
})

describe('CommsSourceNotice — MESH', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetSettingsRegistryForTests()
  })

  function meshStatus(overrides: Partial<MeshStatus> = {}): MeshStatus {
    return {
      configured: false,
      configError: null,
      bluetoothPinEntry: 'sentinel',
      sources: [],
      ...overrides,
    }
  }

  function meshNotice(status: MeshStatus | null, meshShown = true) {
    return mount(CommsSourceNotice, {
      props: { aprsShown: false, meshShown, meshStatus: status },
      attachTo: document.body,
    })
  }

  it('shows the no-source card, rails kept, when no MeshCore source is set', () => {
    const wrapper = meshNotice(meshStatus())
    expect(wrapper.find('.no-url-overlay-title-accent').text()).toBe('COMMS')
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No MeshCore source configured.')
    expect(wrapper.find('.no-url-overlay-msg').text()).toContain('Settings › COMMS › MESH')
    expect(document.body.dataset.noData).toBeUndefined()
    wrapper.unmount()
  })

  it('opens COMMS’s MESH settings from the MESH card', async () => {
    const wrapper = meshNotice(meshStatus())
    await wrapper.find('.no-url-overlay-btn').trigger('click')
    const settingsStore = useSettingsStore()
    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('comms')
    expect(settingsStore.activePage).toBe('MESH')
    wrapper.unmount()
  })

  it('says nothing before the first status read, so the card does not flash', () => {
    const wrapper = meshNotice(null)
    expect(wrapper.text()).toBe('')
    wrapper.unmount()
  })

  it('says nothing once a source is set', () => {
    const wrapper = meshNotice(meshStatus({ configured: true }))
    expect(wrapper.text()).toBe('')
    wrapper.unmount()
  })

  it('shows a banner with the reason, not the card, when the settings were refused', () => {
    const wrapper = meshNotice(meshStatus({ configError: 'brokers.0.host: bad host' }))
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(wrapper.find('.comms-source-notice').text()).toContain(
      "The MeshCore settings can't be used — brokers.0.host: bad host. Check Settings › COMMS › MESH.",
    )
    wrapper.unmount()
  })

  it('keeps MESH news off the map while another layer is on show', () => {
    for (const status of [meshStatus(), meshStatus({ configError: 'bad' })]) {
      const wrapper = meshNotice(status, false)
      expect(wrapper.text()).toBe('')
      wrapper.unmount()
    }
  })

  it('leaves MESH out when the props are not given', () => {
    const wrapper = mount(CommsSourceNotice, { props: { aprsShown: false } })
    expect(wrapper.text()).toBe('')
  })

  it('has no accessibility violations with the card or the banner', async () => {
    for (const status of [meshStatus(), meshStatus({ configError: 'bad' })]) {
      const wrapper = meshNotice(status)
      expect(
        await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
      ).toHaveNoViolations()
      wrapper.unmount()
    }
  })
})
