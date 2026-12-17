import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import NoUrlOverlay from './NoUrlOverlay.vue'
import { useSettingsStore } from '../stores/settings'

/**
 * Tests for Space's "no satellite data" card. It is presentational (Space's
 * TLE gate decides when it shows), so it must never ask the backend anything
 * itself.
 */

// NoDataOverlay flags document.body while mounted; unmount every wrapper so the
// flag can't leak into a later test.
enableAutoUnmount(afterEach)

describe('NoUrlOverlay', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete document.body.dataset.noData
  })

  it('shows the no-satellite-data card for Space', () => {
    const wrapper = mount(NoUrlOverlay)
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No satellite data available.')
    expect(wrapper.find('.no-url-overlay-msg').text()).toContain('No satellite TLE data')
    expect(wrapper.find('.no-url-overlay-title-accent').text().toLowerCase()).toBe('space')
  })

  it('asks the backend nothing: the gate around it already knows', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    mount(NoUrlOverlay)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('hides the map chrome while it is up, and lets it back when it goes', () => {
    const wrapper = mount(NoUrlOverlay)
    expect(document.body.dataset.noData).toBe('true')
    wrapper.unmount()
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('opens the Space settings when OPEN SETTINGS is clicked', async () => {
    const openPanel = vi.spyOn(useSettingsStore(), 'openPanel')
    const wrapper = mount(NoUrlOverlay)
    await wrapper.find('.no-url-overlay-btn').trigger('click')
    expect(openPanel).toHaveBeenCalledWith('space')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(NoUrlOverlay)
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
