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
      { id: 'aprs:all', label: 'ALL APRS', disabled: false },
      { id: 'aprs:station', label: 'STATIONS', disabled: false, nested: true },
      { id: 'aprs:weather', label: 'WEATHER', disabled: false, nested: true },
      { id: 'aprs:object', label: 'OBJECTS & ITEMS', disabled: false, nested: true },
      { id: 'aprs:telemetry', label: 'TELEMETRY', disabled: false, nested: true },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
    expect(landSidebarFilter.icon).toBe(LandFilterSubTabIcon)
  })

  it('folds the APRS types away while REPEATERS is the layer', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'online')
    useLandStore().selectLayer('repeaters')
    expect(landSidebarFilter.tabs()).toEqual([
      { id: 'aprs:all', label: 'ALL APRS', disabled: false },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
  })

  it('off grid with no receiver designated, shows only a disabled ALL APRS, saying why', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    useLandStore().selectLayer('aprs')
    // A radio merely decoding is not the designated receiver.
    withdrawRadio = provideFakeRadio({ activeDecoders: { aprs: 2 } }).withdraw
    // No types to narrow an empty layer to; repeaters need no radio.
    expect(landSidebarFilter.tabs()).toEqual([
      { id: 'aprs:all', label: 'ALL APRS — NO SDR SET', disabled: true },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
  })

  it('enables the APRS buttons off grid once a receiver is designated', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'offgrid')
    useSettingsStore().setSetting('land', 'aprsSdrRadioId', 2)
    useLandStore().selectLayer('aprs')
    const tabs = landSidebarFilter.tabs()
    expect(tabs).toHaveLength(6)
    expect(tabs.every((tab) => !tab.disabled)).toBe(true)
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
