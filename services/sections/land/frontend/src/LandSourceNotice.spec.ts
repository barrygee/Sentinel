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
import type { AprsFeedInfo } from './stores/land'

/**
 * The banner explaining an empty or stale APRS layer. It must speak only when
 * the operator can act, stay silent for a live feed, and point at the setting
 * that fixes it. Off grid with no APRS SDR it also dims the map, as AIR does.
 */

function feed(overrides: Partial<AprsFeedInfo> = {}): AprsFeedInfo {
  return {
    mode: 'online',
    source: 'aprs-is',
    status: 'live',
    error: null,
    server: 'rotate.aprs2.net:14580',
    serverName: 'T2TEST',
    login: 'SNTL1234',
    rangeKm: 100,
    connectedAt: 1,
    lastPacketAt: 2,
    packets: 3,
    reconnectAttempt: 0,
    nextAttemptAt: null,
    ...overrides,
  }
}

function banner(info: AprsFeedInfo | null) {
  return mount(LandSourceNotice, { props: { feed: info } })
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
  })

  it.each([null, feed(), feed({ status: 'connecting' }), feed({ status: 'disabled' })])(
    'says nothing for a feed with nothing to act on (%#)',
    (info) => {
      expect(banner(info).text()).toBe('')
    },
  )

  it('off grid with no APRS SDR, says so over a dimmed map', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    const wrapper = banner(feed({ mode: 'offgrid', source: 'sdr', status: 'no-receiver' }))
    expect(wrapper.text()).toContain(
      'No SDR Manager device is set as the Off Grid APRS source. Choose one in Settings → LAND.',
    )
    expect(wrapper.find('.map-dim-overlay').exists()).toBe(true)
  })

  it('says so from the setting alone, before the feed reports it', () => {
    // The feed may still be the online snapshot from before the switch.
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    const wrapper = banner(feed())
    expect(wrapper.text()).toContain('Off Grid APRS source')
    expect(wrapper.find('.map-dim-overlay').exists()).toBe(true)
  })

  it('says nothing off grid once an APRS SDR is designated', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    useSettingsStore().setSetting('land', 'aprsSdrRadioId', 2)
    const wrapper = banner(feed({ mode: 'offgrid', source: 'sdr', status: 'offgrid' }))
    expect(wrapper.text()).toBe('')
    expect(wrapper.find('.map-dim-overlay').exists()).toBe(false)
  })

  it('never dims the map online, even for a feed that needs attention', () => {
    const wrapper = banner(feed({ status: 'reconnecting', reconnectAttempt: 1 }))
    expect(wrapper.find('.map-dim-overlay').exists()).toBe(false)
  })

  it('links the Settings path to the LAND settings', async () => {
    registerSettingsSection({ key: 'land', label: 'LAND', order: 40, domain: true })
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    const wrapper = banner(null)
    const settingsStore = useSettingsStore()

    await wrapper.find('.settings-path-link').trigger('click')

    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('land')
  })

  it('points a centre with no position at both ways to give it one', () => {
    const text = banner(
      feed({ status: 'no-location', error: 'The chosen SDR host has no known position yet' }),
    ).text()
    expect(text).toContain('around the APRS-IS Centre, which has no position yet')
    expect(text).toContain('Settings › App Settings › NAME & LOCATION')
    expect(text).toContain('Settings › LAND › APRS-IS Centre')
  })

  it('names the unusable setting, with or without the backend’s reason', () => {
    expect(messageOf(feed({ status: 'invalid-config', error: 'bad callsign' }))).toBe(
      "An APRS-IS setting can't be used — bad callsign. Check Settings › LAND › DATA SOURCES.",
    )
    expect(messageOf(feed({ status: 'invalid-config' }))).toBe(
      "An APRS-IS setting can't be used. Check Settings › LAND › DATA SOURCES.",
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
