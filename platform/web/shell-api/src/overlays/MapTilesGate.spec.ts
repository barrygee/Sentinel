import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import MapTilesGate from './MapTilesGate.vue'
import { useOfflineMapsStore } from '../stores/offlineMaps'
import type { OfflineMapStatus } from '../services/offlineMapsApi'

/**
 * Tests for the gate that shows a section's map only once map tiles are known
 * to exist. What matters: with no tiles, or before the answer, the section is
 * not mounted at all (not merely covered), and it appears as soon as tiles do.
 */

function setTiles(available: boolean | null): void {
  const store = useOfflineMapsStore()
  store.status = available === null ? null : ({ basemap_available: available } as OfflineMapStatus)
  store.statusChecked = true
}

function mountGate(props: { domain: string; needsTiles?: boolean } = { domain: 'air' }) {
  return mount(MapTilesGate, {
    props,
    slots: { default: '<div class="section-content">map</div>' },
  })
}

// The cover and the card flag document.body while mounted.
enableAutoUnmount(afterEach)

describe('MapTilesGate', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    delete document.body.dataset.noData
  })

  it('shows only a plain cover until the tile status has answered', () => {
    const wrapper = mountGate()
    expect(wrapper.find('.section-checking-cover').exists()).toBe(true)
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(wrapper.find('.section-content').exists()).toBe(false)
  })

  it('shows the no-tiles card instead of the section when there are no tiles', () => {
    setTiles(false)
    const wrapper = mountGate({ domain: 'sea' })
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No map tiles downloaded.')
    expect(wrapper.find('.no-url-overlay-title-accent').text().toLowerCase()).toBe('sea')
    expect(wrapper.find('.section-content').exists()).toBe(false)
  })

  it('shows the section, and nothing else, when tiles exist', () => {
    setTiles(true)
    const wrapper = mountGate()
    expect(wrapper.find('.section-content').exists()).toBe(true)
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(wrapper.find('.section-checking-cover').exists()).toBe(false)
  })

  it('shows the section when the status could not be read', () => {
    setTiles(null)
    expect(mountGate().find('.section-content').exists()).toBe(true)
  })

  it('swaps the card for the section once a download makes tiles available', async () => {
    setTiles(false)
    const wrapper = mountGate()
    setTiles(true)
    await nextTick()
    expect(wrapper.find('.section-content').exists()).toBe(true)
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('shows the section whatever the tiles when it draws none', () => {
    setTiles(false)
    const wrapper = mountGate({ domain: 'space', needsTiles: false })
    expect(wrapper.find('.section-content').exists()).toBe(true)
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('does not wait for the tile status when it draws no tiles', () => {
    const wrapper = mountGate({ domain: 'space', needsTiles: false })
    expect(wrapper.find('.section-content').exists()).toBe(true)
    expect(wrapper.find('.section-checking-cover').exists()).toBe(false)
  })

  it('has no axe violations while showing the card', async () => {
    setTiles(false)
    expect(await axe(mountGate().element)).toHaveNoViolations()
  })
})
