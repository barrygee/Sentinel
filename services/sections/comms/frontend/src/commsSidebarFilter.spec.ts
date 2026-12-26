import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import { commsSidebarFilter } from './commsSidebarFilter'
import { useCommsStore } from './stores/comms'
import CommsFilterSubTabIcon from './CommsFilterSubTabIcon.vue'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({ put: vi.fn(), getNamespace: vi.fn() }))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Comms's FILTER rail: MESH, APRS and REPEATERS as peers. APRS is a parent whose
 * types (ALL first, as Air, Sea and Space have) open beneath it as nested
 * sub-buttons while APRS is the layer. Choosing APRS starts on ALL APRS;
 * choosing it again folds or opens the types. An APRS type both narrows APRS
 * to that type and makes APRS the layer drawn.
 */

const APRS_TAB_IDS = ['aprs:all', 'aprs:station', 'aprs:weather', 'aprs:object', 'aprs:telemetry']
const OPEN_RAIL = ['mesh', 'aprs', ...APRS_TAB_IDS, 'repeaters']
const FOLDED_RAIL = ['mesh', 'aprs', 'repeaters']

const railIds = () => commsSidebarFilter.tabs().map((tab) => tab.id)

describe('commsSidebarFilter', () => {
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

  it('shows MESH, APRS with every type nested beneath it, then REPEATERS, while APRS is the layer', () => {
    useCommsStore().selectLayer('aprs')
    expect(commsSidebarFilter.tabs()).toEqual([
      { id: 'mesh', label: 'MESH' },
      { id: 'aprs', label: 'APRS' },
      { id: 'aprs:all', label: 'ALL APRS', nested: true },
      { id: 'aprs:station', label: 'STATIONS', nested: true },
      { id: 'aprs:weather', label: 'WEATHER', nested: true },
      { id: 'aprs:object', label: 'OBJECTS & ITEMS', nested: true },
      { id: 'aprs:telemetry', label: 'TELEMETRY', nested: true },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
    expect(commsSidebarFilter.icon).toBe(CommsFilterSubTabIcon)
  })

  it('shows only MESH, APRS and REPEATERS, none nested, while REPEATERS is the layer', () => {
    useCommsStore().selectLayer('repeaters')
    expect(commsSidebarFilter.tabs()).toEqual([
      { id: 'mesh', label: 'MESH' },
      { id: 'aprs', label: 'APRS' },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
  })

  it('opens LEGEND, SCOPES and RADIO LOCATION beneath MESH while it is the layer', () => {
    commsSidebarFilter.select('mesh')
    expect(commsSidebarFilter.tabs()).toEqual([
      { id: 'mesh', label: 'MESH' },
      { id: 'mesh:legend', label: 'LEGEND', nested: true },
      { id: 'mesh:scopes', label: 'SCOPES', nested: true },
      { id: 'mesh:location', label: 'RADIO LOCATION', nested: true },
      { id: 'aprs', label: 'APRS' },
      { id: 'repeaters', label: 'REPEATERS' },
    ])
  })

  it.each([
    ['mesh:legend', 'legend'],
    ['mesh:scopes', 'scopes'],
    ['mesh:location', 'location'],
  ])('%s shows its pane, lit with MESH, until MESH or another layer is chosen', (id, pane) => {
    const comms = useCommsStore()
    const litIds = () => railIds().filter((tabId) => commsSidebarFilter.isActive(tabId))
    commsSidebarFilter.select('mesh')
    expect(litIds()).toEqual(['mesh'])
    commsSidebarFilter.select(id)
    expect(comms.meshPane).toBe(pane)
    expect(comms.activeLayer).toBe('mesh')
    expect(litIds()).toEqual(['mesh', id])
    commsSidebarFilter.select('mesh')
    expect(comms.meshPane).toBe('traffic')
    expect(comms.activeLayer).toBe('mesh')
    commsSidebarFilter.select(id)
    commsSidebarFilter.select('repeaters')
    expect(comms.meshPane).toBe('traffic')
    expect(commsSidebarFilter.isActive(id)).toBe(false)
  })

  it('does not light a MESH pane while another layer is drawn', () => {
    useCommsStore().setMeshPane('scopes')
    useCommsStore().selectLayer('repeaters')
    expect(commsSidebarFilter.isActive('mesh:scopes')).toBe(false)
  })

  it('keeps every APRS button usable with no receiver, as AIR does', () => {
    useCommsStore().selectLayer('aprs')
    // A radio merely decoding is not the designated receiver; the map's
    // notice explains that, so the buttons are neither disabled nor relabelled.
    withdrawRadio = provideFakeRadio({ activeDecoders: { aprs: 2 } }).withdraw
    const tabs = commsSidebarFilter.tabs()
    expect(tabs).toHaveLength(OPEN_RAIL.length)
    expect(tabs.some((tab) => tab.disabled)).toBe(false)
    expect(tabs.map((tab) => tab.label)).not.toContain('APRS — NO SDR SET')
  })

  it('choosing APRS from REPEATERS draws APRS on ALL APRS with the types open, and saves it', () => {
    commsSidebarFilter.select('aprs:weather')
    commsSidebarFilter.select('repeaters')
    vi.mocked(settingsApi.put).mockClear()

    commsSidebarFilter.select('aprs')

    const comms = useCommsStore()
    expect(comms.activeLayer).toBe('aprs')
    // ALL APRS is chosen for the operator, not the type they last left on.
    expect(comms.aprsCategory).toBe('all')
    expect(railIds()).toEqual(OPEN_RAIL)
    expect(settingsApi.put).toHaveBeenLastCalledWith('comms', 'defaultLayers', ['aprs'])
  })

  it('choosing APRS from REPEATERS opens types the operator had folded', () => {
    commsSidebarFilter.select('aprs')
    commsSidebarFilter.select('aprs')
    expect(useCommsStore().aprsTypesExpanded).toBe(false)
    commsSidebarFilter.select('repeaters')

    commsSidebarFilter.select('aprs')
    expect(useCommsStore().aprsTypesExpanded).toBe(true)
    expect(railIds()).toEqual(OPEN_RAIL)
  })

  it('choosing APRS again while it is shown folds the types, then opens them, keeping the chosen type', () => {
    commsSidebarFilter.select('aprs:telemetry')
    vi.mocked(settingsApi.put).mockClear()

    commsSidebarFilter.select('aprs')
    expect(railIds()).toEqual(FOLDED_RAIL)
    // Folding is not deselecting: APRS stays drawn on the same type, and
    // nothing new needs saving.
    const comms = useCommsStore()
    expect(comms.activeLayer).toBe('aprs')
    expect(comms.aprsCategory).toBe('telemetry')
    expect(commsSidebarFilter.isActive('aprs')).toBe(true)
    expect(settingsApi.put).not.toHaveBeenCalled()

    commsSidebarFilter.select('aprs')
    expect(railIds()).toEqual(OPEN_RAIL)
    expect(comms.aprsCategory).toBe('telemetry')
  })

  it('picking ALL APRS while it is already shown leaves the types open', () => {
    commsSidebarFilter.select('aprs:all')
    commsSidebarFilter.select('aprs:all')
    expect(useCommsStore().aprsTypesExpanded).toBe(true)
    expect(railIds()).toEqual(OPEN_RAIL)
  })

  it('picking an APRS type draws APRS narrowed to it, lights it and APRS, and saves the layer', () => {
    commsSidebarFilter.select('aprs:weather')
    const comms = useCommsStore()
    expect(comms.activeLayer).toBe('aprs')
    expect(comms.aprsCategory).toBe('weather')
    expect(APRS_TAB_IDS.filter((id) => commsSidebarFilter.isActive(id))).toEqual(['aprs:weather'])
    expect(commsSidebarFilter.isActive('aprs')).toBe(true)
    expect(commsSidebarFilter.isActive('repeaters')).toBe(false)
    expect(settingsApi.put).toHaveBeenLastCalledWith('comms', 'defaultLayers', ['aprs'])
  })

  it('lights only REPEATERS while repeaters are drawn, and keeps the APRS type for later', () => {
    commsSidebarFilter.select('aprs:object')
    commsSidebarFilter.select('repeaters')
    expect(commsSidebarFilter.isActive('repeaters')).toBe(true)
    expect(commsSidebarFilter.isActive('aprs')).toBe(false)
    expect(APRS_TAB_IDS.some((id) => commsSidebarFilter.isActive(id))).toBe(false)
    expect(useCommsStore().aprsCategory).toBe('object')
    expect(settingsApi.put).toHaveBeenLastCalledWith('comms', 'defaultLayers', ['repeaters'])
  })

  it('treats an unknown APRS type as a plain layer id, changing no type', () => {
    expect(commsSidebarFilter.isActive('aprs:moon')).toBe(false)
    expect(useCommsStore().aprsCategory).toBe('all')
  })
})
