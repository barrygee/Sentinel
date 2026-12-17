import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SpaceTleGate from './SpaceTleGate.vue'
import { useSpaceStore } from './stores/space'

/**
 * Tests for the gate that shows Space only once the TLE database is known to
 * hold satellites. What matters: before the answer and with no data, Space's
 * content is not mounted (so it can't ask for positions that can't exist), and
 * an import announced by `tle:refreshStatus` brings it up.
 */

/** Answer the TLE status request with `total` satellites. */
function stubTleTotal(total: number): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ total }) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mountGate() {
  return mount(SpaceTleGate, { slots: { default: '<div class="space-content">space</div>' } })
}

// The cover, the card and the event listener are all tied to the mount.
enableAutoUnmount(afterEach)

describe('SpaceTleGate', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete document.body.dataset.noData
  })

  it('shows only a plain cover until the backend has answered', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    )
    const wrapper = mountGate()
    expect(wrapper.find('.section-checking-cover').exists()).toBe(true)
    expect(wrapper.find('.space-content').exists()).toBe(false)
  })

  it('shows the no-satellite-data card instead of Space when the database is empty', async () => {
    stubTleTotal(0)
    const wrapper = mountGate()
    await flushPromises()
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No satellite data available.')
    expect(wrapper.find('.space-content').exists()).toBe(false)
  })

  it('shows Space, and nothing else, when the database holds satellites', async () => {
    stubTleTotal(9)
    const wrapper = mountGate()
    await flushPromises()
    expect(wrapper.find('.space-content').exists()).toBe(true)
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(wrapper.find('.section-checking-cover').exists()).toBe(false)
  })

  it('asks again each time Space opens, keeping the last answer meanwhile', async () => {
    const fetchMock = stubTleTotal(9)
    useSpaceStore().tleDataState = 'present'
    const wrapper = mountGate()
    // Known from an earlier visit: Space shows at once while the check runs.
    expect(wrapper.find('.space-content').exists()).toBe(true)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledWith('/api/space/tle/status')
  })

  it('brings Space up when an import announces tle:refreshStatus', async () => {
    stubTleTotal(0)
    const wrapper = mountGate()
    await flushPromises()
    stubTleTotal(5)
    document.dispatchEvent(new CustomEvent('tle:refreshStatus'))
    await flushPromises()
    expect(wrapper.find('.space-content').exists()).toBe(true)
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('stops listening once unmounted', async () => {
    stubTleTotal(0)
    const wrapper = mountGate()
    await flushPromises()
    wrapper.unmount()
    const fetchMock = stubTleTotal(5)
    document.dispatchEvent(new CustomEvent('tle:refreshStatus'))
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('has no axe violations while showing the card', async () => {
    stubTleTotal(0)
    const wrapper = mountGate()
    await flushPromises()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
