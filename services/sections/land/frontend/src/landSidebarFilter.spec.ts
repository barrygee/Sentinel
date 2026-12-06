import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { landSidebarFilter } from './landSidebarFilter'
import { useLandStore } from './stores/land'
import LandFilterSubTabIcon from './LandFilterSubTabIcon.vue'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({ put: vi.fn(), getNamespace: vi.fn() }))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Land's FILTER rail: one button per APRS type (ALL first, as Air, Sea and
 * Space have), then REPEATERS. An APRS button both narrows APRS to its type
 * and makes APRS the layer drawn; the APRS buttons are held off together while
 * nothing can feed them.
 */

const APRS_TAB_IDS = ['aprs:all', 'aprs:station', 'aprs:weather', 'aprs:object', 'aprs:telemetry']

describe('landSidebarFilter', () => {
  let withdrawRadio: (() => void) | null = null

  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.mocked(settingsApi.put).mockReset().mockResolvedValue(undefined)
  })
  afterEach(() => {
    withdrawRadio?.()
    withdrawRadio = null
  })

  it('opens the APRS types beneath ALL APRS, nested, while APRS is the layer', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'online')
    useLandStore().selectLayer('aprs')
    expect(landSidebarFilter.tabs()).toEqual([
      { id: 'aprs:all', label: 'ALL APRS' },
      { id: 'aprs:station', label: 'STATIONS', nested: true },
      { id: 'aprs:weather', label: 'WEATHER', nested: true },
      { id: 'aprs:object', label: 'OBJECTS & ITEMS', nested: true },
      { id: 'aprs:telemetry', label: 'TELEMETRY', nested: true },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
    expect(landSidebarFilter.icon).toBe(LandFilterSubTabIcon)
  })

  it('folds the APRS types away while REPEATERS is the layer', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'online')
    useLandStore().selectLayer('repeaters')
    expect(landSidebarFilter.tabs()).toEqual([
      { id: 'aprs:all', label: 'ALL APRS' },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
  })

  it('keeps every APRS button usable off grid with no receiver, as AIR does', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    useLandStore().selectLayer('aprs')
    // A radio merely decoding is not the designated receiver; the map's
    // notice explains that, so the buttons are neither disabled nor relabelled.
    withdrawRadio = provideFakeRadio({ activeDecoders: { aprs: 2 } }).withdraw
    const tabs = landSidebarFilter.tabs()
    expect(tabs).toHaveLength(6)
    expect(tabs.some((tab) => tab.disabled)).toBe(false)
    expect(tabs.map((tab) => tab.label)).not.toContain('ALL APRS — NO SDR SET')
  })

  it('folds the APRS types when ALL APRS is clicked while already shown, and opens them again', () => {
    landSidebarFilter.select('aprs:all')
    expect(landSidebarFilter.tabs()).toHaveLength(6)

    landSidebarFilter.select('aprs:all')
    expect(landSidebarFilter.tabs().map((tab) => tab.id)).toEqual(['aprs:all', 'repeaters'])
    // Folding is not deselecting: ALL APRS stays the layer on show.
    expect(landSidebarFilter.isActive('aprs:all')).toBe(true)

    landSidebarFilter.select('aprs:all')
    expect(landSidebarFilter.tabs()).toHaveLength(6)
  })

  it('opens the types rather than folding them when ALL APRS is picked from another type', () => {
    landSidebarFilter.select('aprs:weather')
    landSidebarFilter.select('aprs:all')
    expect(useLandStore().aprsTypesExpanded).toBe(true)
    expect(landSidebarFilter.tabs()).toHaveLength(6)
  })

  it('opens the types rather than folding them when ALL APRS is picked from REPEATERS', () => {
    landSidebarFilter.select('aprs:all')
    landSidebarFilter.select('aprs:all')
    landSidebarFilter.select('repeaters')
    landSidebarFilter.select('aprs:all')
    expect(landSidebarFilter.tabs()).toHaveLength(6)
  })

  it('opens folded types again when a single APRS type is picked', () => {
    landSidebarFilter.select('aprs:all')
    landSidebarFilter.select('aprs:all')
    expect(useLandStore().aprsTypesExpanded).toBe(false)
    landSidebarFilter.select('aprs:station')
    expect(useLandStore().aprsTypesExpanded).toBe(true)
  })

  it('picking an APRS type draws APRS narrowed to it, lights only it, and saves the layer', () => {
    landSidebarFilter.select('aprs:weather')
    const land = useLandStore()
    expect(land.activeLayer).toBe('aprs')
    expect(land.aprsCategory).toBe('weather')
    expect(APRS_TAB_IDS.filter((id) => landSidebarFilter.isActive(id))).toEqual(['aprs:weather'])
    expect(landSidebarFilter.isActive('repeaters')).toBe(false)
    expect(settingsApi.put).toHaveBeenLastCalledWith('land', 'defaultLayers', ['aprs'])
  })

  it('lights no APRS button while repeaters are drawn, and keeps the APRS type for later', () => {
    landSidebarFilter.select('aprs:object')
    landSidebarFilter.select('repeaters')
    expect(landSidebarFilter.isActive('repeaters')).toBe(true)
    expect(APRS_TAB_IDS.some((id) => landSidebarFilter.isActive(id))).toBe(false)
    expect(useLandStore().aprsCategory).toBe('object')
    expect(settingsApi.put).toHaveBeenLastCalledWith('land', 'defaultLayers', ['repeaters'])
  })

  it('treats an unknown APRS type as a plain layer id, changing no type', () => {
    expect(landSidebarFilter.isActive('aprs:moon')).toBe(false)
    expect(useLandStore().aprsCategory).toBe('all')
  })
})
