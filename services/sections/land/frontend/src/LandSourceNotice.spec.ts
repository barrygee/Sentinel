import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { createPinia, setActivePinia } from 'pinia'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  registerSettingsSection,
  resetSettingsRegistryForTests,
} from '@sentinel/shell-api/shell/settingsRegistry'
import LandSourceNotice from './LandSourceNotice.vue'
import type { AprsFeedInfo, AprsKissInfo } from './stores/land'

/**
 * The notice explaining an empty or stale APRS layer. It must speak only when
 * the operator can act, stay silent for a live feed, and point at the setting
 * that fixes it. Off grid with no APRS source, choosing APRS shows the no-data
 * card AIR and SEA use, with the rails left up so REPEATERS (which needs no
 * radio or internet) is a click away; with REPEATERS on show it says nothing.
 */

function feed(overrides: Partial<AprsFeedInfo> = {}): AprsFeedInfo {
  return {
    mode: 'online',
    source: 'aprs-is',
    status: 'live',
    error: null,
    server: 'rotate.aprs2.net:14580',
    serverName: 'T2TEST',
    login: 'Q0ABCD',
    rangeKm: 100,
    connectedAt: 1,
    lastPacketAt: 2,
    packets: 3,
    reconnectAttempt: 0,
    nextAttemptAt: null,
    ...overrides,
  }
}

function banner(info: AprsFeedInfo | null, aprsShown = true) {
  return mount(LandSourceNotice, { props: { feed: info, aprsShown } })
}

/** The banner's message, without the "Warning:" prefix it adds for screen readers. */
function messageOf(info: AprsFeedInfo | null) {
  return banner(info)
    .text()
    .replace(/^!?Warning:\s*/, '')
}

describe('LandSourceNotice', () => {
  beforeEach(() => {
    // The off-grid check reads the settings store; the links read the registry.
    setActivePinia(createPinia())
    resetSettingsRegistryForTests()
    // Land starts off grid; the cases below are about APRS-IS unless they put
    // Land off grid themselves.
    useSettingsStore().setSetting('land', 'sourceOverride', 'online')
  })

  it.each([null, feed(), feed({ status: 'connecting' }), feed({ status: 'disabled' })])(
    'says nothing for a feed with nothing to act on (%#)',
    (info) => {
      expect(banner(info).text()).toBe('')
    },
  )

  describe('off grid, the KISS TNC', () => {
    function kiss(overrides: Partial<AprsKissInfo> = {}): AprsKissInfo {
      return {
        status: 'live',
        error: null,
        server: '192.168.1.20:8001',
        connectedAt: 1,
        lastPacketAt: 2,
        packets: 3,
        reconnectAttempt: 0,
        nextAttemptAt: null,
        ...overrides,
      }
    }
    const offgridFeed = feed({ mode: 'offgrid', source: 'sdr', status: 'offgrid' })

    function kissMessage(info: AprsKissInfo | null | undefined) {
      useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
      useSettingsStore().setSetting('land', 'aprsKissServer', '192.168.1.20:8001')
      return mount(LandSourceNotice, { props: { feed: offgridFeed, kiss: info, aprsShown: true } })
        .text()
        .replace(/^!?Warning:\s*/, '')
    }

    it('counts as a source, so a TNC alone shows no card', () => {
      useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
      useSettingsStore().setSetting('land', 'aprsKissServer', '192.168.1.20:8001')
      const wrapper = mount(LandSourceNotice, {
        props: { feed: offgridFeed, kiss: kiss(), aprsShown: true },
      })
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
        "The KISS TNC address can't be used — bad port. Check Settings › LAND › APRS.",
      )
      expect(kissMessage(kiss({ status: 'invalid-config', error: null }))).toBe(
        "The KISS TNC address can't be used. Check Settings › LAND › APRS.",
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
  })

  it('off grid with no APRS source, shows the no-data card over APRS', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    const wrapper = mount(LandSourceNotice, {
      props: {
        feed: feed({ mode: 'offgrid', source: 'sdr', status: 'no-receiver' }),
        aprsShown: true,
      },
      attachTo: document.body,
    })
    expect(wrapper.find('.no-url-overlay-title-accent').text()).toBe('LAND')
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No Off Grid SDR configured.')
    expect(wrapper.find('.no-url-overlay-msg').text()).toContain(
      'Settings › LAND › Off Grid APRS SDR',
    )
    expect(wrapper.find('.map-notice').exists()).toBe(false)
    // The rails stay up, so the operator can switch to REPEATERS.
    expect(document.body.dataset.noData).toBeUndefined()
    wrapper.unmount()
  })

  it('says so from the setting alone, before the feed reports it', () => {
    // The feed may still be the online snapshot from before the switch.
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    const wrapper = banner(feed())
    expect(wrapper.find('.no-url-overlay').exists()).toBe(true)
  })

  it('leaves REPEATERS uncovered off grid with no APRS source', () => {
    // Repeaters need no radio or internet, so nothing covers them.
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    const wrapper = banner(feed({ mode: 'offgrid', source: 'sdr', status: 'no-receiver' }), false)
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })

  it('keeps APRS feed news off the map while REPEATERS is on show', () => {
    const wrapper = banner(feed({ status: 'reconnecting', reconnectAttempt: 1 }), false)
    expect(wrapper.find('.land-source-notice').exists()).toBe(false)
  })

  it('says nothing off grid once an APRS SDR is designated', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    useSettingsStore().setSetting('land', 'aprsSdrRadioId', 2)
    const wrapper = banner(feed({ mode: 'offgrid', source: 'sdr', status: 'offgrid' }))
    expect(wrapper.text()).toBe('')
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('never shows the card online, even for a feed that needs attention', () => {
    const wrapper = banner(feed({ status: 'reconnecting', reconnectAttempt: 1 }))
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(wrapper.find('.land-source-notice').exists()).toBe(true)
  })

  it('opens the LAND settings from the card', async () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    const wrapper = banner(null)
    const settingsStore = useSettingsStore()

    await wrapper.find('.no-url-overlay-btn').trigger('click')

    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('land')
  })

  it('links a banner Settings path to the LAND settings', async () => {
    registerSettingsSection({ key: 'land', label: 'LAND', order: 40, domain: true })
    const wrapper = banner(feed({ status: 'invalid-config' }))
    const settingsStore = useSettingsStore()

    await wrapper.find('.settings-path-link').trigger('click')

    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('land')
  })

  it('points a centre with no position at both ways to give it one', () => {
    const text = banner(
      feed({ status: 'no-location', error: 'The chosen SDR host has no known position yet' }),
    ).text()
    expect(text).toContain('The Range Origin has no position yet')
    expect(text).toContain('Settings › App Settings › NAME & LOCATION')
    expect(text).toContain('Settings › LAND › Range Origin')
  })

  it('names the unusable setting, with or without the backend’s reason', () => {
    expect(messageOf(feed({ status: 'invalid-config', error: 'bad callsign' }))).toBe(
      "An APRS-IS setting can't be used — bad callsign. Check Settings › LAND › APRS.",
    )
    expect(messageOf(feed({ status: 'invalid-config' }))).toBe(
      "An APRS-IS setting can't be used. Check Settings › LAND › APRS.",
    )
  })

  it('warns of stale stations while reconnecting, counting the attempt', () => {
    expect(
      messageOf(feed({ status: 'reconnecting', reconnectAttempt: 3, error: 'timed out' })),
    ).toBe('Reconnecting to APRS-IS (attempt 3) — timed out. Stations shown may be stale.')
    expect(messageOf(feed({ status: 'reconnecting', reconnectAttempt: 1 }))).toBe(
      'Reconnecting to APRS-IS (attempt 1). Stations shown may be stale.',
    )
  })

  it('has no accessibility violations while showing', async () => {
    const wrapper = banner(feed({ status: 'reconnecting', reconnectAttempt: 2 }))
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
