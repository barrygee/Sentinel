import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import { useAirStore } from '../stores/air'
import { useBasemapStore } from '@sentinel/shell-api/stores/basemap'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import MapLayersControl from './MapLayersControl.vue'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({ getNamespace: vi.fn(), put: vi.fn() }))

enableAutoUnmount(afterEach)

function mountControl() {
  return mount(MapLayersControl, { attachTo: document.body })
}

const rows = (wrapper: ReturnType<typeof mountControl>) => wrapper.findAll('.lft-row')
const rowNamed = (wrapper: ReturnType<typeof mountControl>, name: string) =>
  rows(wrapper).find((row) => row.find('.lft-row-name').text() === name)!
const switchOf = (wrapper: ReturnType<typeof mountControl>, name: string) =>
  rowNamed(wrapper, name).find('[role="switch"]')
const isOn = (wrapper: ReturnType<typeof mountControl>, name: string) =>
  switchOf(wrapper, name).attributes('aria-checked') === 'true'

describe('MapLayersControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('lists every map layer, once each', () => {
    const wrapper = mountControl()
    expect(rows(wrapper).map((row) => row.find('.lft-row-name').text())).toEqual([
      'Range rings',
      'A2A refuelling',
      'AWACS',
      'Ground vehicles',
      'Towers',
      'Terrain contours',
      'Airports',
      'Military bases',
      'Altitude colouring',
      'Altitude key',
    ])
  })

  describe('reading the current state', () => {
    it('reflects the Air overlay flags', () => {
      const airStore = useAirStore()
      airStore.setOverlay('airports', false)
      airStore.setOverlay('rangeRings', true)
      const wrapper = mountControl()
      expect(isOn(wrapper, 'Airports')).toBe(false)
      expect(isOn(wrapper, 'Range rings')).toBe(true)
    })

    it('reads terrain off the shared basemap store, not the Air overlays', () => {
      // Terrain describes the base map every domain draws, so it lives on the
      // cross-domain store; reading it from the Air overlays would go stale
      // the moment another map changed it.
      useBasemapStore().setLayer('terrain', true)
      expect(isOn(mountControl(), 'Terrain contours')).toBe(true)
    })

    it('offers no Location names switch (its one switch is in App Settings › Map)', () => {
      const wrapper = mountControl()
      expect(rows(wrapper).some((row) => row.text().includes('Location names'))).toBe(false)
    })

    it('shows the altitude key on by default', () => {
      expect(isOn(mountControl(), 'Altitude key')).toBe(true)
    })

    it('shows ground vehicles and towers on by default', () => {
      const wrapper = mountControl()
      expect(isOn(wrapper, 'Ground vehicles')).toBe(true)
      expect(isOn(wrapper, 'Towers')).toBe(true)
    })

    it('follows a change made on the map rail', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()
      expect(isOn(wrapper, 'AWACS')).toBe(true)

      // What the rail's own button does: there is one value, not two kept in step.
      airStore.setOverlay('awacs', false)
      await wrapper.vm.$nextTick()

      expect(isOn(wrapper, 'AWACS')).toBe(false)
    })
  })

  describe('on the NIGHT map', () => {
    const isLocked = (wrapper: ReturnType<typeof mountControl>, name: string) =>
      switchOf(wrapper, name).attributes('disabled') !== undefined ||
      switchOf(wrapper, name).attributes('aria-disabled') === 'true'

    it.each(['Altitude colouring', 'Altitude key'])(
      'shows %s off and locked, leaving the stored switch on',
      (label) => {
        useThemeStore().setMapTheme('night')
        const wrapper = mountControl()
        expect(isOn(wrapper, label)).toBe(false)
        expect(isLocked(wrapper, label)).toBe(true)
        expect(useAirStore().overlayStates.altitudeColouring).toBe(true)
        expect(useAirStore().overlayStates.altitudeKey).toBe(true)
      },
    )

    it('leaves every other layer as it is', () => {
      useThemeStore().setMapTheme('night')
      const wrapper = mountControl()
      expect(isOn(wrapper, 'AWACS')).toBe(true)
      expect(isLocked(wrapper, 'AWACS')).toBe(false)
    })

    it('unlocks the altitude rows again when the map leaves NIGHT', async () => {
      useThemeStore().setMapTheme('night')
      const wrapper = mountControl()
      useThemeStore().setMapTheme('dark')
      await wrapper.vm.$nextTick()
      expect(isOn(wrapper, 'Altitude colouring')).toBe(true)
      expect(isLocked(wrapper, 'Altitude colouring')).toBe(false)
    })
  })

  describe('toggling', () => {
    it.each([
      ['Range rings', 'rangeRings'],
      ['A2A refuelling', 'aara'],
      ['AWACS', 'awacs'],
      ['Ground vehicles', 'groundVehicles'],
      ['Towers', 'towers'],
      ['Airports', 'airports'],
      ['Military bases', 'militaryBases'],
      ['Altitude colouring', 'altitudeColouring'],
      ['Altitude key', 'altitudeKey'],
    ] as const)('writes %s to the air store', async (label, key) => {
      const airStore = useAirStore()
      const before = airStore.overlayStates[key]
      const wrapper = mountControl()

      await switchOf(wrapper, label).trigger('click')

      expect(airStore.overlayStates[key]).toBe(!before)
    })

    it('reads and writes terrain on the basemap store too', async () => {
      const basemapStore = useBasemapStore()
      const wrapper = mountControl()
      expect(isOn(wrapper, 'Terrain contours')).toBe(false)

      await switchOf(wrapper, 'Terrain contours').trigger('click')

      expect(basemapStore.layers.terrain).toBe(true)
      expect(isOn(wrapper, 'Terrain contours')).toBe(true)
    })

    it('toggles back off again', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      await switchOf(wrapper, 'Airports').trigger('click')
      await switchOf(wrapper, 'Airports').trigger('click')

      expect(airStore.overlayStates.airports).toBe(true)
    })

    it('leaves the other layers alone', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      await switchOf(wrapper, 'Towers').trigger('click')

      expect(airStore.overlayStates.groundVehicles).toBe(true)
      expect(airStore.overlayStates.airports).toBe(true)
    })
  })

  describe('staging for APPLY CHANGES', () => {
    // A flip applies at once, but must also stage a save — otherwise the panel's
    // APPLY finds nothing pending and reports "NO CHANGES" after a real change.
    it.each(['Airports', 'Terrain contours'])('stages one save per flip of %s', async (label) => {
      const wrapper = mountControl()

      await switchOf(wrapper, label).trigger('click')
      await switchOf(wrapper, label).trigger('click')

      const staged = wrapper.emitted('stage')!
      expect(staged).toHaveLength(2)
      expect(typeof staged[0]![0]).toBe('function')
    })

    it('does not stage anything until a switch is flipped', () => {
      expect(mountControl().emitted('stage')).toBeUndefined()
    })

    it('writes the current state of both layer sets when the staged save runs', async () => {
      const wrapper = mountControl()
      await switchOf(wrapper, 'Airports').trigger('click')
      await switchOf(wrapper, 'Terrain contours').trigger('click')
      // Ignore the immediate write each flip makes; only the staged one counts.
      vi.mocked(settingsApi.put).mockClear()

      const stagedSave = wrapper.emitted('stage')!.at(-1)![0] as () => Promise<void>
      await stagedSave()

      expect(settingsApi.put).toHaveBeenCalledTimes(2)
      expect(settingsApi.put).toHaveBeenCalledWith(
        'air',
        'mapLayers',
        expect.objectContaining({ airports: false }),
      )
      expect(settingsApi.put).toHaveBeenCalledWith(
        'app',
        'mapLayers',
        expect.objectContaining({ terrain: true }),
      )
    })

    it('rejects when a write fails, so APPLY can report the error', async () => {
      const wrapper = mountControl()
      await switchOf(wrapper, 'Towers').trigger('click')
      vi.mocked(settingsApi.put).mockRejectedValueOnce(new Error('offline'))

      const stagedSave = wrapper.emitted('stage')![0]![0] as () => Promise<void>

      await expect(stagedSave()).rejects.toThrow('offline')
    })
  })

  it('names every switch for assistive tech', () => {
    const wrapper = mountControl()
    for (const control of wrapper.findAll('[role="switch"]')) {
      expect(control.attributes('aria-label')).toBeTruthy()
    }
  })

  it('has no axe violations', async () => {
    expect(await axe(mountControl().element as HTMLElement)).toHaveNoViolations()
  })

  describe('re-syncing after a config upload', () => {
    it('adopts both layer sets from the config database on sentinel:config-uploaded', async () => {
      vi.mocked(settingsApi.getNamespace).mockImplementation(async (namespace) =>
        namespace === 'air'
          ? { mapLayers: { rangeRings: true, awacs: false } }
          : { mapLayers: { terrain: true } },
      )
      const wrapper = mountControl()

      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()

      expect(settingsApi.getNamespace).toHaveBeenCalledWith('air')
      expect(settingsApi.getNamespace).toHaveBeenCalledWith('app')
      expect(isOn(wrapper, 'Range rings')).toBe(true)
      expect(isOn(wrapper, 'AWACS')).toBe(false)
      expect(isOn(wrapper, 'Terrain contours')).toBe(true)
    })

    it('leaves the switches alone when the config database is unreachable', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
      const wrapper = mountControl()

      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()

      expect(isOn(wrapper, 'Range rings')).toBe(false)
      expect(isOn(wrapper, 'AWACS')).toBe(true)
    })

    it('stops listening once unmounted', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({ mapLayers: { rangeRings: true } })
      const wrapper = mountControl()
      wrapper.unmount()

      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()

      expect(settingsApi.getNamespace).not.toHaveBeenCalled()
    })
  })
})
