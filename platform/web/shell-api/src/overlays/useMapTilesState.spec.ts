import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useMapTilesState } from './useMapTilesState'
import { useOfflineMapsStore } from '../stores/offlineMaps'
import type { OfflineMapStatus } from '../services/offlineMapsApi'

/**
 * Tests for the three-way map-tile state the section gates read. What matters:
 * "not asked yet" is never mistaken for "no tiles", and a status that couldn't
 * be read never keeps a map hidden.
 */
describe('useMapTilesState', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('is checking until the first status request has finished', () => {
    expect(useMapTilesState().value).toBe('checking')
  })

  it('is missing when the status says no basemap exists', () => {
    const store = useOfflineMapsStore()
    store.status = { basemap_available: false } as OfflineMapStatus
    store.statusChecked = true
    expect(useMapTilesState().value).toBe('missing')
  })

  it('is available when the status says a basemap exists', () => {
    const store = useOfflineMapsStore()
    store.status = { basemap_available: true } as OfflineMapStatus
    store.statusChecked = true
    expect(useMapTilesState().value).toBe('available')
  })

  it('is available when the first request failed, so the map still shows', () => {
    useOfflineMapsStore().statusChecked = true
    expect(useMapTilesState().value).toBe('available')
  })

  it('follows the store as a download makes tiles available', () => {
    const store = useOfflineMapsStore()
    store.status = { basemap_available: false } as OfflineMapStatus
    store.statusChecked = true
    const tilesState = useMapTilesState()
    expect(tilesState.value).toBe('missing')
    store.status = { basemap_available: true } as OfflineMapStatus
    expect(tilesState.value).toBe('available')
  })
})
