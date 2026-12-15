import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import NoUrlOverlay from './NoUrlOverlay.vue'
import { useSettingsStore } from '../stores/settings'

/** Answer the TLE status request with `total` satellites (omitted when undefined). */
function stubTleStatus(total?: number): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ total }) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function mountOverlay() {
  const wrapper = mount(NoUrlOverlay)
  await flushPromises()
  return wrapper
}

// The overlay listens on the document while mounted; auto-unmount each wrapper
// so those listeners don't leak across tests and fire on later events.
enableAutoUnmount(afterEach)

describe('NoUrlOverlay', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    // The overlay flags the shared document.body; clear it so the attribute
    // can't leak into a later test that asserts on its absence.
    delete document.body.dataset.noData
  })

  it('stays hidden when the TLE database holds satellites', async () => {
    const fetchMock = stubTleStatus(42)
    const wrapper = await mountOverlay()
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/space/tle/status')
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('shows the no-satellite-data card when the database is empty', async () => {
    stubTleStatus(0)
    const wrapper = await mountOverlay()
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No satellite data available.')
    expect(wrapper.find('.no-url-overlay-msg').text()).toContain('No satellite TLE data')
    // NoDataOverlay hides the surrounding map chrome while the card is up.
    expect(document.body.dataset.noData).toBe('true')
  })

  it('treats a status payload with no total field as an empty database', async () => {
    stubTleStatus()
    const wrapper = await mountOverlay()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(true)
  })

  it('does not block the section when the status endpoint responds non-ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
    const wrapper = await mountOverlay()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('does not block the section when the status request throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('unreachable')))
    const wrapper = await mountOverlay()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('opens the Space settings when OPEN SETTINGS is clicked', async () => {
    stubTleStatus(0)
    const openPanel = vi.spyOn(useSettingsStore(), 'openPanel')
    const wrapper = await mountOverlay()
    await wrapper.find('.no-url-overlay-btn').trigger('click')
    expect(openPanel).toHaveBeenCalledWith('space')
  })

  it('re-checks when the settings panel closes, and lifts the card', async () => {
    stubTleStatus(0)
    const wrapper = await mountOverlay()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(true)
    stubTleStatus(5)
    document.dispatchEvent(new CustomEvent('settings-panel-closed'))
    await flushPromises()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('stops re-checking, and clears the body flag, once unmounted', async () => {
    stubTleStatus(0)
    const wrapper = await mountOverlay()
    expect(document.body.dataset.noData).toBe('true')
    wrapper.unmount()
    expect(document.body.dataset.noData).toBeUndefined()
    const fetchMock = stubTleStatus(0)
    document.dispatchEvent(new CustomEvent('settings-panel-closed'))
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('has no accessibility violations when visible', async () => {
    stubTleStatus(0)
    const wrapper = await mountOverlay()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
