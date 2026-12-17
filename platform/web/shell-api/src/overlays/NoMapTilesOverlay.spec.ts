import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import NoMapTilesOverlay from './NoMapTilesOverlay.vue'
import { useSettingsStore } from '../stores/settings'
import { useOfflineMapsStore } from '../stores/offlineMaps'
import type { OfflineMapStatus } from '../services/offlineMapsApi'

/**
 * Tests for the card that covers a section's map while no map tiles exist.
 *
 * What matters: it shows only when the server has said there are no tiles (an
 * unknown status must not flash the card on every load), it leaves when a
 * download makes tiles available, and its button lands on the Offline Maps card.
 */

/** Put a loaded status in the offline-maps store, as its fetch would. */
function setBasemapAvailable(available: boolean): void {
  useOfflineMapsStore().status = { basemap_available: available } as OfflineMapStatus
}

function mountOverlay(props: { domain: string; keepMapChrome?: boolean } = { domain: 'land' }) {
  return mount(NoMapTilesOverlay, { props })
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

  it('stays hidden while the tile status is still unknown', () => {
    const wrapper = mountOverlay()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('stays hidden when map tiles are available', () => {
    setBasemapAvailable(true)
    const wrapper = mountOverlay()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('shows the card, headed by its section, when there are no map tiles', () => {
    setBasemapAvailable(false)
    const wrapper = mountOverlay({ domain: 'air' })
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No map tiles downloaded.')
    expect(wrapper.text()).toContain('Offline Maps')
    expect(wrapper.text().toLowerCase()).toContain('air')
  })

  it('goes away by itself once a download makes tiles available', async () => {
    setBasemapAvailable(false)
    const wrapper = mountOverlay()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(true)
    setBasemapAvailable(true)
    await nextTick()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('hides the map rails by default and keeps them up when asked', async () => {
    setBasemapAvailable(false)
    const hiding = mountOverlay()
    await nextTick()
    expect(document.body.dataset.noData).toBeDefined()
    hiding.unmount()
    delete document.body.dataset.noData

    mountOverlay({ domain: 'space', keepMapChrome: true })
    await nextTick()
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('opens Settings on the Offline Maps card', async () => {
    setBasemapAvailable(false)
    const wrapper = mountOverlay()
    await wrapper.find('button').trigger('click')
    const settingsStore = useSettingsStore()
    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('app')
    expect(settingsStore.focusSetting).toEqual({ section: 'app', settingId: 'offline-maps' })
  })

  it('has no axe violations', async () => {
    setBasemapAvailable(false)
    const wrapper = mountOverlay()
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
