import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import NoMapTilesOverlay from './NoMapTilesOverlay.vue'
import { useSettingsStore } from '../stores/settings'

/**
 * Tests for the card a section shows instead of its map while no map tiles
 * exist. It is presentational (MapTilesGate decides when it shows), so what
 * matters is what it says, that it hides the map chrome, and that its button
 * lands on the Offline Maps card.
 */

function mountOverlay(domain = 'land') {
  return mount(NoMapTilesOverlay, { props: { domain } })
}

// NoDataOverlay flags document.body while mounted; unmount every wrapper so the
// flag can't leak into a later test.
enableAutoUnmount(afterEach)

describe('NoMapTilesOverlay', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    delete document.body.dataset.noData
  })

  it('shows the card, headed by its section', () => {
    const wrapper = mountOverlay('air')
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No map tiles downloaded.')
    expect(wrapper.text()).toContain('Offline Maps')
    expect(wrapper.find('.no-url-overlay-title-accent').text().toLowerCase()).toBe('air')
  })

  it('hides the map rails while it is up, and lets them back when it goes', async () => {
    const wrapper = mountOverlay()
    await nextTick()
    expect(document.body.dataset.noData).toBe('true')
    wrapper.unmount()
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('opens Settings on the Offline Maps card', async () => {
    const wrapper = mountOverlay()
    await wrapper.find('button').trigger('click')
    const settingsStore = useSettingsStore()
    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('app')
    expect(settingsStore.focusSetting).toEqual({ section: 'app', settingId: 'offline-maps' })
  })

  it('has no axe violations', async () => {
    const wrapper = mountOverlay()
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
