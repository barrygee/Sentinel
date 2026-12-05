import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { enableAutoUnmount, mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import type { RadioSite } from '@sentinel/shell-api/shell/radioSitesCapability'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import LandAprsIsCentreControl from './LandAprsIsCentreControl.vue'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Settings › LAND › APRS-IS Centre: what the online APRS range is measured
 * from. The backend resolves it, so "This machine" must mean the location
 * *saved in Settings* (a browser fix is invisible to the backend) and can't be
 * picked without one; a host is stored by id; and reading the stored choice
 * back must not stage anything.
 */

enableAutoUnmount(afterEach)

function site(overrides: Partial<RadioSite> = {}): RadioSite {
  return {
    id: 7,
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

interface MountOptions {
  sites?: RadioSite[]
  stored?: Record<string, unknown> | null
  savedLocation?: unknown
}

async function mountControl({
  sites = [],
  stored = null,
  savedLocation = { latitude: 51.5, longitude: -0.12 },
}: MountOptions = {}) {
  const sitesStore = useSdrManagerSitesStore()
  sitesStore.sites = sites
  // Mounting refreshes the sites; keep the list each test set.
  vi.spyOn(sitesStore, 'fetchSites').mockResolvedValue()
  useSettingsStore().setSetting('app', 'location', savedLocation)
  vi.mocked(settingsApi.getNamespace).mockResolvedValue(stored)
  const wrapper = mount(LandAprsIsCentreControl, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountControl>>

const rows = (wrapper: Wrapper) => wrapper.findAll('[role="radio"]')
const rowNamed = (wrapper: Wrapper, name: string) =>
  rows(wrapper).find((row) => row.get('.ring-origin-option-name').text() === name)!
const checkedNames = (wrapper: Wrapper) =>
  rows(wrapper)
    .filter((row) => row.attributes('aria-checked') === 'true')
    .map((row) => row.get('.ring-origin-option-name').text())

async function applyLatest(wrapper: Wrapper) {
  const staged = wrapper.emitted('stage')!
  return (staged[staged.length - 1]![0] as () => Promise<unknown>)()
}

describe('LandAprsIsCentreControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  describe('the choices', () => {
    it('is one named radio group: this machine, then each other SDR host', async () => {
      const wrapper = await mountControl({
        sites: [site(), site({ id: 8, name: 'Coastal', latitude: 55, longitude: -1.4 })],
      })
      expect(wrapper.get('[role="radiogroup"]').attributes('aria-label')).toBe(
        'Centre online APRS on',
      )
      expect(rows(wrapper).map((row) => row.get('.ring-origin-option-name').text())).toEqual([
        'This machine',
        'Gateshead',
        'Coastal',
      ])
    })

    it('does not list this machine’s own SDR host a second time', async () => {
      const wrapper = await mountControl({ sites: [site({ id: 2, is_local: true }), site()] })
      expect(rows(wrapper)).toHaveLength(2)
    })

    it('fetches the SDR host sites, since Settings may open before any map', async () => {
      await mountControl()
      expect(useSdrManagerSitesStore().fetchSites).toHaveBeenCalledOnce()
    })

    it('shows the saved location as this machine’s coordinates', async () => {
      const wrapper = await mountControl()
      expect(rowNamed(wrapper, 'This machine').text()).toContain('51.50000° N')
    })

    it.each([
      ['no saved location', null],
      ['blank coordinates', { latitude: '', longitude: '' }],
      ['coordinates out of range', { latitude: 95, longitude: 0 }],
      ['not an object', 'Newcastle'],
    ])('disables this machine, saying why, with %s', async (_label, savedLocation) => {
      const wrapper = await mountControl({ savedLocation, sites: [site()] })
      const row = rowNamed(wrapper, 'This machine')
      expect(row.attributes('aria-disabled')).toBe('true')
      expect(row.text()).toContain('Set this machine’s location first')

      await row.trigger('click')
      expect(wrapper.emitted('stage')).toBeUndefined()
    })

    it('accepts a saved location stored as numeric strings', async () => {
      const wrapper = await mountControl({ savedLocation: { latitude: '54.9', longitude: '-1.5' } })
      expect(rowNamed(wrapper, 'This machine').attributes('aria-disabled')).toBeUndefined()
    })
  })

  describe('the stored choice', () => {
    it('defaults to this machine when nothing is stored, staging nothing', async () => {
      const wrapper = await mountControl({ sites: [site()] })
      expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
      expect(checkedNames(wrapper)).toEqual(['This machine'])
      expect(wrapper.emitted('stage')).toBeUndefined()
    })

    it('shows a stored SDR host as chosen, staging nothing', async () => {
      const wrapper = await mountControl({
        sites: [site()],
        stored: { aprsIsCentre: { kind: 'sdr-manager', sdrManagerHostId: 7 } },
      })
      expect(checkedNames(wrapper)).toEqual(['Gateshead'])
      expect(wrapper.emitted('stage')).toBeUndefined()
    })

    it.each([
      ['an unknown kind', { kind: 'moon', sdrManagerHostId: 7 }],
      ['a host with no id', { kind: 'sdr-manager', sdrManagerHostId: null }],
      ['not an object', 'user'],
    ])('reads %s as the default, this machine', async (_label, aprsIsCentre) => {
      const wrapper = await mountControl({ sites: [site()], stored: { aprsIsCentre } })
      expect(checkedNames(wrapper)).toEqual(['This machine'])
    })
  })

  describe('choosing', () => {
    it('stages an SDR host by id, writing only on APPLY, and announces it', async () => {
      const wrapper = await mountControl({ sites: [site()] })
      await rowNamed(wrapper, 'Gateshead').trigger('click')

      expect(checkedNames(wrapper)).toEqual(['Gateshead'])
      expect(wrapper.get('[role="status"]').text()).toBe('Online APRS centred on Gateshead.')
      expect(settingsApi.put).not.toHaveBeenCalled()
      await applyLatest(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsIsCentre', {
        kind: 'sdr-manager',
        sdrManagerHostId: 7,
      })
    })

    it('stages this machine again after a host was stored', async () => {
      const wrapper = await mountControl({
        sites: [site()],
        stored: { aprsIsCentre: { kind: 'sdr-manager', sdrManagerHostId: 7 } },
      })
      await rowNamed(wrapper, 'This machine').trigger('click')
      await applyLatest(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsIsCentre', {
        kind: 'user',
        sdrManagerHostId: null,
      })
      expect(wrapper.get('[role="status"]').text()).toBe('Online APRS centred on This machine.')
    })

    it('chooses with the arrow keys, radio-group style', async () => {
      const wrapper = await mountControl({ sites: [site()] })
      await wrapper.get('[role="radiogroup"]').trigger('keydown', { key: 'ArrowDown' })
      await flushPromises()
      expect(checkedNames(wrapper)).toEqual(['Gateshead'])
      expect(document.activeElement).toBe(rowNamed(wrapper, 'Gateshead').element)
    })
  })

  it('has no accessibility violations', async () => {
    const wrapper = await mountControl({ sites: [site()], savedLocation: null })
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
