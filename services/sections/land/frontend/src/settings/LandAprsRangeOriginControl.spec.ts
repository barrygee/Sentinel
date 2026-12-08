import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { enableAutoUnmount, mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import type { RadioSite } from '@sentinel/shell-api/shell/radioSitesCapability'
import type { RadioSummary } from '@sentinel/shell-api/shell/radioCapability'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import LandAprsRangeOriginControl from './LandAprsRangeOriginControl.vue'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Settings › LAND › Range Origin: what the online APRS range is measured
 * from — this machine, or wherever Land's APRS receiver SDR is. The backend
 * resolves it, so "This machine" must mean the location *saved in Settings*
 * and can't be picked without one; the receiver is stored as a role (so the
 * backend follows a change of receiver) and can't be picked until it has a
 * position; a legacy pinned host stays visible while stored; and reading the
 * stored choice back must not stage anything.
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

function radio(overrides: Partial<RadioSummary> = {}): RadioSummary {
  return { id: 3, name: 'Roof dongle', enabled: true, available: true, ...overrides }
}

let fakeRadio: ReturnType<typeof provideFakeRadio> | null = null

interface MountOptions {
  sites?: RadioSite[]
  stored?: Record<string, unknown> | null
  savedLocation?: unknown
  radios?: RadioSummary[] | null
}

async function mountControl({
  sites = [],
  stored = null,
  savedLocation = { latitude: 51.5, longitude: -0.12 },
  radios = [],
}: MountOptions = {}) {
  const sitesStore = useSdrManagerSitesStore()
  sitesStore.sites = sites
  // Mounting refreshes the sites; keep the list each test set.
  vi.spyOn(sitesStore, 'fetchSites').mockResolvedValue()
  useSettingsStore().setSetting('app', 'location', savedLocation)
  vi.mocked(settingsApi.getNamespace).mockResolvedValue(stored)
  // `radios: null` mounts with no radio platform at all.
  if (radios !== null) fakeRadio = provideFakeRadio({ radios })
  const wrapper = mount(LandAprsRangeOriginControl, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountControl>>

const rows = (wrapper: Wrapper) => wrapper.findAll('[role="radio"]')
const names = (wrapper: Wrapper) =>
  rows(wrapper).map((row) => row.get('.ring-origin-option-name').text())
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

describe('LandAprsRangeOriginControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  afterEach(() => {
    fakeRadio?.withdraw()
    fakeRadio = null
  })

  describe('the choices', () => {
    it('is one named radio group: this machine, then the APRS receiver', async () => {
      const wrapper = await mountControl({ sites: [site()] })
      expect(wrapper.get('[role="radiogroup"]').attributes('aria-label')).toBe(
        'Measure the range from',
      )
      // Other SDR hosts are no longer offered: only the receiver.
      expect(names(wrapper)).toEqual(['This machine', 'APRS receiver'])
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
      const wrapper = await mountControl({ savedLocation })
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

  describe('the APRS receiver row', () => {
    it('is listed but disabled until an Off Grid APRS SDR is set', async () => {
      const wrapper = await mountControl({ stored: {} })
      const row = rowNamed(wrapper, 'APRS receiver')
      expect(row.attributes('aria-disabled')).toBe('true')
      expect(row.text()).toContain('Set an Off Grid APRS SDR first')
      expect(fakeRadio!.listRadios).not.toHaveBeenCalled()
    })

    it('names the receiver and places it at its SDR host', async () => {
      const wrapper = await mountControl({
        sites: [site()],
        stored: { aprsSdrRadioId: 3 },
        radios: [radio({ sdrManagerHostId: 7 })],
      })
      const row = rowNamed(wrapper, 'APRS receiver: Roof dongle')
      expect(row.attributes('aria-disabled')).toBeUndefined()
      expect(row.text()).toContain('54.95000° N')
    })

    it('places a plain rtl_tcp receiver where it was given a position', async () => {
      const wrapper = await mountControl({
        stored: { aprsSdrRadioId: 3 },
        radios: [radio({ sdrManagerHostId: null, latitude: 55.1, longitude: -1.6 })],
      })
      expect(rowNamed(wrapper, 'APRS receiver: Roof dongle').text()).toContain('55.10000° N')
    })

    it('names an unnamed receiver by its id', async () => {
      const wrapper = await mountControl({
        stored: { aprsSdrRadioId: 3 },
        radios: [radio({ name: '', latitude: 55, longitude: -1 })],
      })
      expect(names(wrapper)).toContain('APRS receiver: Radio 3')
    })

    it.each([
      ['an SDR host with no known position', radio({ sdrManagerHostId: 99 })],
      ['a plain radio with no position', radio({ latitude: null, longitude: null })],
      ['a plain radio with half a position', radio({ latitude: 55, longitude: null })],
    ])('is disabled for %s, saying so', async (_label, receiver) => {
      const wrapper = await mountControl({
        sites: [site()],
        stored: { aprsSdrRadioId: 3 },
        radios: [receiver],
      })
      const row = rowNamed(wrapper, 'APRS receiver: Roof dongle')
      expect(row.attributes('aria-disabled')).toBe('true')
      expect(row.text()).toContain('This SDR has no position yet')
    })

    it('reads as unset when the designated radio is not in the list', async () => {
      const wrapper = await mountControl({
        stored: { aprsSdrRadioId: 3 },
        radios: [radio({ id: 4 })],
      })
      expect(rowNamed(wrapper, 'APRS receiver').text()).toContain('Set an Off Grid APRS SDR first')
    })

    it('reads as unset with no radio platform', async () => {
      const wrapper = await mountControl({ stored: { aprsSdrRadioId: 3 }, radios: null })
      expect(rowNamed(wrapper, 'APRS receiver').attributes('aria-disabled')).toBe('true')
    })

    it('keeps the receiver shown when the radio list can’t be read again', async () => {
      const wrapper = await mountControl({
        stored: { aprsSdrRadioId: 3 },
        radios: [radio({ latitude: 55, longitude: -1 })],
      })
      fakeRadio!.listRadios.mockRejectedValue(new Error('offline'))
      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()
      expect(names(wrapper)).toContain('APRS receiver: Roof dongle')
    })

    it('re-reads the receiver after APPLY, so a newly chosen SDR appears', async () => {
      const wrapper = await mountControl({
        stored: {},
        radios: [radio({ latitude: 55, longitude: -1 })],
      })
      expect(names(wrapper)).toContain('APRS receiver')

      vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsSdrRadioId: 3 })
      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()
      expect(names(wrapper)).toContain('APRS receiver: Roof dongle')
    })
  })

  describe('the stored choice', () => {
    it('defaults to this machine when nothing is stored, staging nothing', async () => {
      const wrapper = await mountControl()
      expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
      expect(checkedNames(wrapper)).toEqual(['This machine'])
      expect(wrapper.emitted('stage')).toBeUndefined()
    })

    it('shows a stored receiver choice as chosen, staging nothing', async () => {
      const wrapper = await mountControl({
        stored: { aprsRangeOrigin: { kind: 'aprs-receiver', sdrManagerHostId: null } },
      })
      expect(checkedNames(wrapper)).toEqual(['APRS receiver'])
      expect(wrapper.emitted('stage')).toBeUndefined()
    })

    it('lists a legacy pinned SDR host, chosen, while it is the stored value', async () => {
      const wrapper = await mountControl({
        sites: [site()],
        stored: { aprsRangeOrigin: { kind: 'sdr-manager', sdrManagerHostId: 7 } },
      })
      expect(names(wrapper)).toEqual(['This machine', 'APRS receiver', 'Gateshead'])
      expect(checkedNames(wrapper)).toEqual(['Gateshead'])
      expect(rowNamed(wrapper, 'Gateshead').text()).toContain('54.95000° N')
    })

    it('still lists a pinned host that has left the fleet, so it can be moved off', async () => {
      const wrapper = await mountControl({
        stored: { aprsRangeOrigin: { kind: 'sdr-manager', sdrManagerHostId: 12 } },
      })
      const row = rowNamed(wrapper, 'SDR host 12')
      expect(row.text()).toContain('Not available')
      expect(checkedNames(wrapper)).toEqual(['SDR host 12'])
    })

    it.each([
      ['an unknown kind', { kind: 'moon', sdrManagerHostId: 7 }],
      ['a host with no id', { kind: 'sdr-manager', sdrManagerHostId: null }],
      ['not an object', 'user'],
    ])('reads %s as the default, this machine', async (_label, aprsRangeOrigin) => {
      const wrapper = await mountControl({ sites: [site()], stored: { aprsRangeOrigin } })
      expect(checkedNames(wrapper)).toEqual(['This machine'])
    })
  })

  describe('choosing', () => {
    it('stages the receiver as a role, writing only on APPLY, and announces it', async () => {
      const wrapper = await mountControl({
        stored: { aprsSdrRadioId: 3 },
        radios: [radio({ latitude: 55, longitude: -1 })],
      })
      await rowNamed(wrapper, 'APRS receiver: Roof dongle').trigger('click')

      expect(checkedNames(wrapper)).toEqual(['APRS receiver: Roof dongle'])
      expect(wrapper.get('[role="status"]').text()).toBe(
        'Range measured from APRS receiver: Roof dongle.',
      )
      expect(settingsApi.put).not.toHaveBeenCalled()
      await applyLatest(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsRangeOrigin', {
        kind: 'aprs-receiver',
        sdrManagerHostId: null,
      })
    })

    it('stages this machine again after a pinned host was stored, which then drops away', async () => {
      const wrapper = await mountControl({
        sites: [site()],
        stored: { aprsRangeOrigin: { kind: 'sdr-manager', sdrManagerHostId: 7 } },
      })
      await rowNamed(wrapper, 'This machine').trigger('click')
      await applyLatest(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsRangeOrigin', {
        kind: 'user',
        sdrManagerHostId: null,
      })
      expect(wrapper.get('[role="status"]').text()).toBe('Range measured from This machine.')
      expect(names(wrapper)).toEqual(['This machine', 'APRS receiver'])
    })

    it('re-stages the pinned host if it is picked again', async () => {
      const wrapper = await mountControl({
        sites: [site()],
        stored: { aprsRangeOrigin: { kind: 'sdr-manager', sdrManagerHostId: 7 } },
      })
      await rowNamed(wrapper, 'Gateshead').trigger('click')
      await applyLatest(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsRangeOrigin', {
        kind: 'sdr-manager',
        sdrManagerHostId: 7,
      })
    })

    it('chooses with the arrow keys, radio-group style', async () => {
      const wrapper = await mountControl({
        stored: { aprsSdrRadioId: 3 },
        radios: [radio({ latitude: 55, longitude: -1 })],
      })
      await wrapper.get('[role="radiogroup"]').trigger('keydown', { key: 'ArrowDown' })
      await flushPromises()
      expect(checkedNames(wrapper)).toEqual(['APRS receiver: Roof dongle'])
    })
  })

  it('has no accessibility violations', async () => {
    const wrapper = await mountControl({
      savedLocation: null,
      stored: { aprsSdrRadioId: 3 },
      radios: [radio({ latitude: 55, longitude: -1 })],
    })
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
