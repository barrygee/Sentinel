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
 * Land's FILTER rail: APRS and REPEATERS as peers. APRS is a parent whose
 * types (ALL first, as Air, Sea and Space have) open beneath it as nested
 * sub-buttons while APRS is the layer. Choosing APRS starts on ALL APRS;
 * choosing it again folds or opens the types. An APRS type both narrows APRS
 * to that type and makes APRS the layer drawn.
 */

const APRS_TAB_IDS = ['aprs:all', 'aprs:station', 'aprs:weather', 'aprs:object', 'aprs:telemetry']
const OPEN_RAIL = ['aprs', ...APRS_TAB_IDS, 'repeaters']
const FOLDED_RAIL = ['aprs', 'repeaters']

const railIds = () => landSidebarFilter.tabs().map((tab) => tab.id)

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

  it('shows APRS with every type nested beneath it, then REPEATERS, while APRS is the layer', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'online')
    useLandStore().selectLayer('aprs')
    expect(landSidebarFilter.tabs()).toEqual([
      { id: 'aprs', label: 'APRS' },
      { id: 'aprs:all', label: 'ALL APRS', nested: true },
      { id: 'aprs:station', label: 'STATIONS', nested: true },
      { id: 'aprs:weather', label: 'WEATHER', nested: true },
      { id: 'aprs:object', label: 'OBJECTS & ITEMS', nested: true },
      { id: 'aprs:telemetry', label: 'TELEMETRY', nested: true },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
    expect(landSidebarFilter.icon).toBe(LandFilterSubTabIcon)
  })

  it('shows only APRS and REPEATERS, neither nested, while REPEATERS is the layer', () => {
    useSettingsStore().setSetting('land', 'sourceOverride', 'online')
    useLandStore().selectLayer('repeaters')
    expect(landSidebarFilter.tabs()).toEqual([
      { id: 'aprs', label: 'APRS' },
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
    expect(tabs).toHaveLength(OPEN_RAIL.length)
    expect(tabs.some((tab) => tab.disabled)).toBe(false)
    expect(tabs.map((tab) => tab.label)).not.toContain('APRS — NO SDR SET')
  })

  it('choosing APRS from REPEATERS draws APRS on ALL APRS with the types open, and saves it', () => {
    landSidebarFilter.select('aprs:weather')
    landSidebarFilter.select('repeaters')
    vi.mocked(settingsApi.put).mockClear()

    landSidebarFilter.select('aprs')

    const land = useLandStore()
    expect(land.activeLayer).toBe('aprs')
    // ALL APRS is chosen for the operator, not the type they last left on.
    expect(land.aprsCategory).toBe('all')
    expect(railIds()).toEqual(OPEN_RAIL)
    expect(settingsApi.put).toHaveBeenLastCalledWith('land', 'defaultLayers', ['aprs'])
  })

  it('choosing APRS from REPEATERS opens types the operator had folded', () => {
    landSidebarFilter.select('aprs')
    landSidebarFilter.select('aprs')
    expect(useLandStore().aprsTypesExpanded).toBe(false)
    landSidebarFilter.select('repeaters')

    landSidebarFilter.select('aprs')
    expect(useLandStore().aprsTypesExpanded).toBe(true)
    expect(railIds()).toEqual(OPEN_RAIL)
  })

  it('choosing APRS again while it is shown folds the types, then opens them, keeping the chosen type', () => {
    landSidebarFilter.select('aprs:telemetry')
    vi.mocked(settingsApi.put).mockClear()

    landSidebarFilter.select('aprs')
    expect(railIds()).toEqual(FOLDED_RAIL)
    // Folding is not deselecting: APRS stays drawn on the same type, and
    // nothing new needs saving.
    const land = useLandStore()
    expect(land.activeLayer).toBe('aprs')
    expect(land.aprsCategory).toBe('telemetry')
    expect(landSidebarFilter.isActive('aprs')).toBe(true)
    expect(settingsApi.put).not.toHaveBeenCalled()

    landSidebarFilter.select('aprs')
    expect(railIds()).toEqual(OPEN_RAIL)
    expect(land.aprsCategory).toBe('telemetry')
  })

  it('picking ALL APRS while it is already shown leaves the types open', () => {
    landSidebarFilter.select('aprs:all')
    landSidebarFilter.select('aprs:all')
    expect(useLandStore().aprsTypesExpanded).toBe(true)
    expect(railIds()).toEqual(OPEN_RAIL)
  })

  it('picking an APRS type draws APRS narrowed to it, lights it and APRS, and saves the layer', () => {
    landSidebarFilter.select('aprs:weather')
    const land = useLandStore()
    expect(land.activeLayer).toBe('aprs')
    expect(land.aprsCategory).toBe('weather')
    expect(APRS_TAB_IDS.filter((id) => landSidebarFilter.isActive(id))).toEqual(['aprs:weather'])
    expect(landSidebarFilter.isActive('aprs')).toBe(true)
    expect(landSidebarFilter.isActive('repeaters')).toBe(false)
    expect(settingsApi.put).toHaveBeenLastCalledWith('land', 'defaultLayers', ['aprs'])
  })

  it('lights only REPEATERS while repeaters are drawn, and keeps the APRS type for later', () => {
    landSidebarFilter.select('aprs:object')
    landSidebarFilter.select('repeaters')
    expect(landSidebarFilter.isActive('repeaters')).toBe(true)
    expect(landSidebarFilter.isActive('aprs')).toBe(false)
    expect(APRS_TAB_IDS.some((id) => landSidebarFilter.isActive(id))).toBe(false)
    expect(useLandStore().aprsCategory).toBe('object')
    expect(settingsApi.put).toHaveBeenLastCalledWith('land', 'defaultLayers', ['repeaters'])
  })

  it('treats an unknown APRS type as a plain layer id, changing no type', () => {
    expect(landSidebarFilter.isActive('aprs:moon')).toBe(false)
    expect(useLandStore().aprsCategory).toBe('all')
  })
})
