import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import { axe } from 'jest-axe'
import type { RadioSite } from '@sentinel/shell-api/shell/radioSitesCapability'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  getNamespace: vi.fn(() => Promise.resolve(null)),
  put: vi.fn(() => Promise.resolve()),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

const locationRef = ref<{ lat: number; lon: number; accuracy: number } | null>(null)
vi.mock('@sentinel/map-kit/composables/useUserLocation', () => ({
  useUserLocation: () => ({ location: locationRef }),
}))

import { useAirStore, USER_ALERT_LOCATION_ID, sdrManagerAlertLocationId } from '../stores/air'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import OverheadAlertsControl from './OverheadAlertsControl.vue'

enableAutoUnmount(afterEach)

function site(overrides: Partial<RadioSite> = {}): RadioSite {
  return {
    id: 1,
    name: 'Gateshead',
    address: '192.168.1.60',
    port: 8000,
    reachable: true,
    latitude: 54.95,
    longitude: -1.53,
    updated_at: null,
    ...overrides,
  }
}

function mountControl(options: { sites?: RadioSite[] } = {}) {
  useSdrManagerSitesStore().sites = options.sites ?? []
  return mount(OverheadAlertsControl, { attachTo: document.body })
}

type Wrapper = ReturnType<typeof mountControl>

const rows = (wrapper: Wrapper) => wrapper.findAll('.overhead-alerts-location')
const rowNamed = (wrapper: Wrapper, name: string) =>
  rows(wrapper).find((row) => row.find('.overhead-alerts-name').text() === name)!
const switchFor = (wrapper: Wrapper, name: string, index: 0 | 1) =>
  rowNamed(wrapper, name).findAll('[role="switch"]')[index]!
const radiusFor = (wrapper: Wrapper, name: string) =>
  rowNamed(wrapper, name).find('.overhead-alerts-radius-input')

describe('OverheadAlertsControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.clearAllMocks()
    locationRef.value = { lat: 51.5, lon: -0.12, accuracy: 0 }
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
  })

  describe('the list of locations', () => {
    it('leads with this machine, then names each SDR host', () => {
      const wrapper = mountControl({ sites: [site(), site({ id: 2, name: 'Coastal' })] })
      expect(rows(wrapper).map((row) => row.find('.overhead-alerts-name').text())).toEqual([
        'This machine',
        'SDR host: GATESHEAD',
        'SDR host: COASTAL',
      ])
    })

    it('shows each location’s coordinates', () => {
      const wrapper = mountControl({ sites: [site()] })
      expect(
        rowNamed(wrapper, 'SDR host: GATESHEAD').find('.overhead-alerts-coords').text(),
      ).toContain('54.95000° N')
    })

    it('gives every location a Civil and a Military switch and a radius', () => {
      const wrapper = mountControl({ sites: [site()] })
      for (const row of rows(wrapper)) {
        expect(row.findAll('[role="switch"]')).toHaveLength(2)
        expect(row.find('.overhead-alerts-radius-input').exists()).toBe(true)
      }
      expect(wrapper.findAll('.overhead-alerts-toggle-label').map((node) => node.text())).toEqual([
        'Civil',
        'Military',
        'Civil',
        'Military',
      ])
    })

    it('explains an empty list rather than showing nothing', () => {
      locationRef.value = null
      const wrapper = mountControl()
      expect(wrapper.find('.overhead-alerts-empty').text()).toBe(
        'No location to watch yet — set your location, or register an SDR host.',
      )
    })
  })

  describe('toggling a class', () => {
    it('switches civil alerts on for that location alone', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl({ sites: [site()] })

      await switchFor(wrapper, 'SDR host: GATESHEAD', 0).trigger('click')

      expect(airStore.overheadAlertFor(sdrManagerAlertLocationId(1)).civil).toBe(true)
      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID).civil).toBe(false)
    })

    it('switches military alerts on independently of civil', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      await switchFor(wrapper, 'This machine', 1).trigger('click')

      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID)).toMatchObject({
        civil: false,
        mil: true,
      })
    })

    it('switches back off again', async () => {
      const airStore = useAirStore()
      airStore.setOverheadAlert(USER_ALERT_LOCATION_ID, { civil: true })
      const wrapper = mountControl()

      await switchFor(wrapper, 'This machine', 0).trigger('click')

      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID).civil).toBe(false)
    })

    it('reflects the stored state', () => {
      useAirStore().setOverheadAlert(USER_ALERT_LOCATION_ID, { mil: true })
      const wrapper = mountControl()
      expect(switchFor(wrapper, 'This machine', 0).attributes('aria-checked')).toBe('false')
      expect(switchFor(wrapper, 'This machine', 1).attributes('aria-checked')).toBe('true')
    })
  })

  describe('the radius', () => {
    it('shows the stored radius for each location', () => {
      const airStore = useAirStore()
      airStore.setOverheadAlert(sdrManagerAlertLocationId(1), { radiusNm: 40 })
      const wrapper = mountControl({ sites: [site()] })
      expect((radiusFor(wrapper, 'This machine').element as HTMLInputElement).value).toBe('10')
      expect((radiusFor(wrapper, 'SDR host: GATESHEAD').element as HTMLInputElement).value).toBe(
        '40',
      )
    })

    it('commits a typed radius on blur', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      const field = radiusFor(wrapper, 'This machine')
      await field.setValue('25')
      await field.trigger('blur')

      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(25)
    })

    it('holds the half-typed value while editing, so clearing the field is not read as zero', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      const field = radiusFor(wrapper, 'This machine')
      await field.setValue('')

      expect((field.element as HTMLInputElement).value).toBe('')
      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(10)
    })

    it('falls back to the stored radius when the entry is not a number', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      const field = radiusFor(wrapper, 'This machine')
      await field.setValue('abc')
      await field.trigger('blur')

      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(10)
      expect((radiusFor(wrapper, 'This machine').element as HTMLInputElement).value).toBe('10')
    })

    it('refuses a non-positive radius, keeping the stored one', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      const field = radiusFor(wrapper, 'This machine')
      await field.setValue('0')
      await field.trigger('blur')

      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(10)
    })

    it('blurring an untouched field changes nothing', async () => {
      const airStore = useAirStore()
      const wrapper = mountControl()

      await radiusFor(wrapper, 'This machine').trigger('blur')

      expect(airStore.overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(10)
    })

    it('keeps each location’s draft separate', async () => {
      const wrapper = mountControl({ sites: [site()] })

      await radiusFor(wrapper, 'This machine').setValue('99')

      expect((radiusFor(wrapper, 'SDR host: GATESHEAD').element as HTMLInputElement).value).toBe(
        '10',
      )
    })
  })

  describe('the config-database write', () => {
    it('stages a write so APPLY CHANGES reports what it did, not "NO CHANGES"', async () => {
      const wrapper = mountControl()

      await switchFor(wrapper, 'This machine', 0).trigger('click')

      // The store update is immediate (the map draws its zone at once); the
      // durable write is staged for the panel's APPLY button.
      const staged = wrapper.emitted('stage')
      expect(staged).toHaveLength(1)
      await (staged![0]![0] as () => Promise<unknown>)()
      expect(settingsApi.put).toHaveBeenCalledWith('air', 'overheadAlerts', {
        [USER_ALERT_LOCATION_ID]: { civil: true, mil: false, radiusNm: 10 },
      })
    })

    it('stages a radius change too', async () => {
      const wrapper = mountControl()

      const field = radiusFor(wrapper, 'This machine')
      await field.setValue('25')
      await field.trigger('blur')

      expect(wrapper.emitted('stage')).toHaveLength(1)
    })

    it('stages nothing for a rejected radius', async () => {
      const wrapper = mountControl()

      const field = radiusFor(wrapper, 'This machine')
      await field.setValue('abc')
      await field.trigger('blur')

      expect(wrapper.emitted('stage')).toBeUndefined()
    })
  })

  describe('hydrating from the config database', () => {
    it('adopts the stored per-location settings', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({
        overheadAlerts: {
          [USER_ALERT_LOCATION_ID]: { civil: true, mil: false, radiusNm: 22 },
        },
      })
      const wrapper = mountControl()
      await flushPromises()

      expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(22)
      expect(switchFor(wrapper, 'This machine', 0).attributes('aria-checked')).toBe('true')
    })

    it('re-reads the stored settings when the config file is edited', async () => {
      const wrapper = mountControl()
      await flushPromises()
      expect(switchFor(wrapper, 'This machine', 0).attributes('aria-checked')).toBe('false')
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({
        overheadAlerts: {
          [USER_ALERT_LOCATION_ID]: { civil: true, mil: false, radiusNm: 22 },
        },
      })
      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()
      expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(22)
      expect(switchFor(wrapper, 'This machine', 0).attributes('aria-checked')).toBe('true')
      wrapper.unmount()
    })

    it('carries the pre-split single configuration onto your own location', async () => {
      // The database may still hold the old flat {civil, mil, radiusNm} shape.
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({
        overheadAlerts: { civil: false, mil: true, radiusNm: 30 },
      })
      mountControl()
      await flushPromises()

      expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID)).toEqual({
        civil: false,
        mil: true,
        radiusNm: 30,
      })
    })

    it('defaults the radius when the legacy shape carries none', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({
        overheadAlerts: { civil: true },
      })
      mountControl()
      await flushPromises()

      expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID)).toEqual({
        civil: true,
        mil: false,
        radiusNm: 10,
      })
    })

    it.each([
      ['no config at all', null],
      ['no such key', {}],
      ['a non-object value', { overheadAlerts: 42 }],
      ['an array', { overheadAlerts: [] }],
    ])('leaves the local settings alone with %s', async (_case, data) => {
      useAirStore().setOverheadAlert(USER_ALERT_LOCATION_ID, { civil: true })
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(data as Record<string, unknown> | null)
      mountControl()
      await flushPromises()

      expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID).civil).toBe(true)
    })
  })

  describe('accessibility', () => {
    it('names every control for the location it belongs to', () => {
      const wrapper = mountControl({ sites: [site()] })
      const sdrManagerRow = rowNamed(wrapper, 'SDR host: GATESHEAD')
      expect(sdrManagerRow.findAll('[role="switch"]')[0]!.attributes('aria-label')).toBe(
        'Civil aircraft alerts for GATESHEAD',
      )
      expect(sdrManagerRow.findAll('[role="switch"]')[1]!.attributes('aria-label')).toBe(
        'Military aircraft alerts for GATESHEAD',
      )
      expect(sdrManagerRow.find('.overhead-alerts-radius-input').attributes('aria-label')).toBe(
        'Alert radius for GATESHEAD, nautical miles',
      )
    })

    it('names this machine’s own row by the machine name', () => {
      useAppStore().setMachineName('Home')
      const wrapper = mountControl()
      expect(switchFor(wrapper, 'Home (This machine)', 0).attributes('aria-label')).toBe(
        'Civil aircraft alerts for Home (This machine)',
      )
    })

    it('names an SDR host’s row by its label', () => {
      const wrapper = mountControl({ sites: [site()] })
      expect(switchFor(wrapper, 'SDR host: GATESHEAD', 1).attributes('aria-label')).toBe(
        'Military aircraft alerts for GATESHEAD',
      )
      expect(radiusFor(wrapper, 'SDR host: GATESHEAD').attributes('aria-label')).toBe(
        'Alert radius for GATESHEAD, nautical miles',
      )
    })

    it('has no axe violations', async () => {
      const wrapper = mountControl({ sites: [site()] })
      expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
    })
  })
})
