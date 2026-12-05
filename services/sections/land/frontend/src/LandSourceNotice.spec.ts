import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import LandSourceNotice from './LandSourceNotice.vue'
import type { AprsFeedInfo } from './stores/land'

/**
 * The banner explaining an empty or stale APRS layer. It must speak only when
 * the operator can act (online, with a reason), stay silent for a live feed or
 * off grid, and point at the setting that fixes it.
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
  it.each([null, feed(), feed({ status: 'connecting' }), feed({ status: 'disabled' })])(
    'says nothing for a feed with nothing to act on (%#)',
    (info) => {
      expect(banner(info).text()).toBe('')
    },
  )

  it('says nothing off grid, where the sidebar already explains a missing SDR', () => {
    expect(banner(feed({ mode: 'offgrid', source: 'sdr', status: 'no-receiver' })).text()).toBe('')
    expect(banner(feed({ mode: 'offgrid', source: 'sdr', status: 'no-location' })).text()).toBe('')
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
