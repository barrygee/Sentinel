import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import LandAprsKissServerControl from './LandAprsKissServerControl.vue'
import { useLandStore } from '../stores/land'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Settings › LAND › Off Grid KISS TNC — optional `host:port` of a TNC Land
 * reads APRS from off grid. The backend dials it, so anything that is not a
 * plain host:port is marked and never staged.
 */

function input(wrapper: ReturnType<typeof mount>) {
  return wrapper.get('input')
}

describe('LandAprsKissServerControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('is named and optional, with Direwolf’s port as the example', async () => {
    const wrapper = mount(LandAprsKissServerControl)
    await flushPromises()
    expect(input(wrapper).attributes('aria-label')).toBe('Off grid KISS TNC host and port')
    expect(input(wrapper).attributes('placeholder')).toBe('Optional — e.g. 192.168.1.20:8001')
  })

  it('hydrates the stored address, reading anything that is not text as blank', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsKissServer: 'tnc.local:8001' })
    const wrapper = mount(LandAprsKissServerControl)
    await flushPromises()
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
    expect((input(wrapper).element as HTMLInputElement).value).toBe('tnc.local:8001')

    setActivePinia(createPinia())
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsKissServer: 8001 })
    mount(LandAprsKissServerControl)
    await flushPromises()
    expect(useLandStore().aprsKissServer).toBe('')
  })

  it('stages a valid address and writes it only on APPLY', async () => {
    const wrapper = mount(LandAprsKissServerControl)
    await flushPromises()
    await input(wrapper).setValue('192.168.1.20:8001')
    expect(settingsApi.put).not.toHaveBeenCalled()
    const staged = wrapper.emitted('stage')!
    await (staged[staged.length - 1]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsKissServer', '192.168.1.20:8001')
  })

  it('marks an address with no port, explains why, and stages nothing', async () => {
    const wrapper = mount(LandAprsKissServerControl)
    await flushPromises()
    await input(wrapper).setValue('192.168.1.20')
    expect(input(wrapper).attributes('aria-invalid')).toBe('true')
    expect(wrapper.text()).toContain('Use host:port, e.g. 192.168.1.20:8001')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('forwards commit on Enter', async () => {
    const wrapper = mount(LandAprsKissServerControl)
    await flushPromises()
    await input(wrapper).trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('has no accessibility violations, valid or invalid', async () => {
    const wrapper = mount(LandAprsKissServerControl)
    await flushPromises()
    const rules = { rules: { region: { enabled: false } } }
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
    await input(wrapper).setValue('not an address')
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
  })
})
