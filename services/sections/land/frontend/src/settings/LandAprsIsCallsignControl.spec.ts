import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import LandAprsIsCallsignControl from './LandAprsIsCallsignControl.vue'
import { useLandStore } from '../stores/land'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Settings › LAND › APRS-IS Callsign — optional; blank means a generated
 * read-only login. It goes into the APRS-IS login line, so anything that is
 * not a callsign is marked and never staged.
 */

function input(wrapper: ReturnType<typeof mount>) {
  return wrapper.get('input')
}

describe('LandAprsIsCallsignControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('is named, optional, and capped at the nine characters a login can have', async () => {
    const wrapper = mount(LandAprsIsCallsignControl)
    await flushPromises()
    expect(input(wrapper).attributes('aria-label')).toBe('APRS-IS callsign')
    expect(input(wrapper).attributes('placeholder')).toBe('Optional — e.g. M0ABC')
    expect(input(wrapper).attributes('maxlength')).toBe('9')
  })

  it('hydrates the stored callsign, reading anything that is not text as blank', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsIsCallsign: 'M0ABC-10' })
    const wrapper = mount(LandAprsIsCallsignControl)
    await flushPromises()
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
    expect((input(wrapper).element as HTMLInputElement).value).toBe('M0ABC-10')

    setActivePinia(createPinia())
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsIsCallsign: false })
    mount(LandAprsIsCallsignControl)
    await flushPromises()
    expect(useLandStore().aprsIsCallsign).toBe('')
  })

  it('stages a valid callsign and writes it only on APPLY', async () => {
    const wrapper = mount(LandAprsIsCallsignControl)
    await flushPromises()
    await input(wrapper).setValue('M0ABC-9')
    expect(settingsApi.put).not.toHaveBeenCalled()
    const staged = wrapper.emitted('stage')!
    await (staged[staged.length - 1]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsIsCallsign', 'M0ABC-9')
  })

  it('marks something that is not a callsign, explains why, and stages nothing', async () => {
    const wrapper = mount(LandAprsIsCallsignControl)
    await flushPromises()
    await input(wrapper).setValue('M0 ABC')
    expect(input(wrapper).attributes('aria-invalid')).toBe('true')
    expect(wrapper.text()).toContain('Use a callsign with an optional SSID')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('forwards commit on Enter', async () => {
    const wrapper = mount(LandAprsIsCallsignControl)
    await flushPromises()
    await input(wrapper).trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('has no accessibility violations, valid or invalid', async () => {
    const wrapper = mount(LandAprsIsCallsignControl)
    await flushPromises()
    const rules = { rules: { region: { enabled: false } } }
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
    await input(wrapper).setValue('BAD CALL')
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
  })
})
