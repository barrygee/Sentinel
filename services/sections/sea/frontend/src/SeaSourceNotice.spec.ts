import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SeaSourceNotice from './SeaSourceNotice.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import type { SeaFeedInfo, SeaFeedStatus } from './stores/sea'

function feed(status: SeaFeedStatus, overrides: Partial<SeaFeedInfo> = {}): SeaFeedInfo {
  return {
    status,
    error: null,
    lastMessageAt: null,
    silentForMs: null,
    newestPositionAt: null,
    vesselCount: 0,
    ...overrides,
  }
}

describe('SeaSourceNotice', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => {
    delete document.body.dataset.noData
  })

  it('shows nothing while the feed is live or connecting', () => {
    for (const status of ['live', 'connecting'] as const) {
      const wrapper = mount(SeaSourceNotice, { props: { feed: feed(status) } })
      expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
      expect(wrapper.find('.sea-source-notice').exists()).toBe(false)
    }
  })

  it.each([
    [
      'down',
      'The AIS decoder is not running. Start it with `sentinel decoders enable ais`; vessels shown may be stale.',
    ],
    [
      'stale',
      'The AIS receiver has been tuned away from the AIS channels. It retunes itself within about 15 seconds; vessels shown may be stale.',
    ],
    ['unreachable', 'Cannot reach the Sentinel backend — vessels shown are the last received.'],
  ] as const)('keeps the map and shows a banner for %s', (status, message) => {
    const wrapper = mount(SeaSourceNotice, {
      props: { feed: feed(status) },
    })
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    const banner = wrapper.find('.sea-source-notice')
    expect(banner.attributes('role')).toBe('status')
    // The shared banner prefixes the wording with its warning glyph and a
    // screen-reader-only "Warning:", so the message is carried rather than
    // being the whole text.
    expect(banner.find('.warning-notice-message').text()).toBe(`Warning: ${message}`)
    expect(banner.text()).toContain(message)
  })

  it('announces the warning for screen readers and hides the glyph from them', () => {
    // GOV.UK's warning pattern: the mark is decorative, so the meaning has to
    // reach assistive tech as words rather than as a yellow box and a glyph.
    const wrapper = mount(SeaSourceNotice, { props: { feed: feed('stale') } })
    const banner = wrapper.find('.sea-source-notice')
    expect(banner.find('.warning-notice-icon').attributes('aria-hidden')).toBe('true')
    expect(banner.find('.warning-notice-message .sr-only').text()).toBe('Warning:')
  })

  it('appends the backend error to the degraded banners', () => {
    for (const status of ['down', 'stale'] as const) {
      const wrapper = mount(SeaSourceNotice, {
        props: { feed: feed(status, { error: 'radio moved' }) },
      })
      expect(wrapper.find('.sea-source-notice').text()).toContain('— radio moved')
    }
  })

  it('takes the section over with the no-data card when no receiver is set', () => {
    const wrapper = mount(SeaSourceNotice, {
      props: { feed: feed('no-source') },
      attachTo: document.body,
    })
    expect(wrapper.find('.no-url-overlay-title-accent').text()).toBe('SEA')
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No Off Grid SDR configured.')
    const message = wrapper.find('.no-url-overlay-msg').text()
    expect(message).toContain('Settings › SEA › Off Grid AIS SDR')
    // The full-screen card, not a banner.
    expect(wrapper.find('.map-notice').exists()).toBe(false)
    // The side rails are hidden while it is up.
    expect(document.body.dataset.noData).toBe('true')
    wrapper.unmount()
  })

  it('opens the SEA settings from the receiver card', async () => {
    const wrapper = mount(SeaSourceNotice, { props: { feed: feed('no-source') } })
    const settingsStore = useSettingsStore()

    await wrapper.find('.no-url-overlay-btn').trigger('click')

    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('sea')
    wrapper.unmount()
  })

  it('has no accessibility violations in both forms', async () => {
    const card = mount(SeaSourceNotice, {
      props: { feed: feed('no-source') },
      attachTo: document.body,
    })
    expect(await axe(card.element)).toHaveNoViolations()
    card.unmount()
    const banner = mount(SeaSourceNotice, {
      props: { feed: feed('down') },
      attachTo: document.body,
    })
    expect(await axe(banner.element)).toHaveNoViolations()
    banner.unmount()
  })
})
