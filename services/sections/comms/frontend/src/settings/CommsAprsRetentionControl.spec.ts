import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import CommsAprsRetentionControl from './CommsAprsRetentionControl.vue'
import { useCommsStore } from '../stores/comms'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

describe('CommsAprsRetentionControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('renders the store default (5 minutes) as a valid value', async () => {
    const wrapper = mount(CommsAprsRetentionControl)
    await flushPromises()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('5')
    expect(wrapper.find('input').attributes('aria-invalid')).toBeUndefined()
  })

  it('accepts a value, mirrors it into the store, and stages the write', async () => {
    const wrapper = mount(CommsAprsRetentionControl)
    await flushPromises()
    const comms = useCommsStore()
    await wrapper.find('input').setValue('30')
    expect(comms.aprsRetentionMinutes).toBe(30)
    const staged = wrapper.emitted('stage')
    expect(staged).toHaveLength(1)
    await (staged![0]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('comms', 'aprsRetentionMinutes', 30)
  })

  it('marks a non-positive value invalid and does not stage', async () => {
    const wrapper = mount(CommsAprsRetentionControl)
    await flushPromises()
    await wrapper.find('input').setValue('0')
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('emits commit on Enter', async () => {
    const wrapper = mount(CommsAprsRetentionControl)
    await flushPromises()
    await wrapper.find('input').trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('hydrates a numeric value from the comms config on mount', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRetentionMinutes: 10 })
    const wrapper = mount(CommsAprsRetentionControl)
    await flushPromises()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('10')
    expect(useCommsStore().aprsRetentionMinutes).toBe(10)
  })

  it('coerces a string value from the config', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRetentionMinutes: '15' })
    mount(CommsAprsRetentionControl)
    await flushPromises()
    expect(useCommsStore().aprsRetentionMinutes).toBe(15)
  })

  it('ignores a non-numeric config value', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRetentionMinutes: 'soon' })
    mount(CommsAprsRetentionControl)
    await flushPromises()
    expect(useCommsStore().aprsRetentionMinutes).toBe(5) // unchanged
  })

  it('ignores a non-positive config value', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRetentionMinutes: 0 })
    mount(CommsAprsRetentionControl)
    await flushPromises()
    expect(useCommsStore().aprsRetentionMinutes).toBe(5)
  })

  it('does not re-set when the config value equals the current store value', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRetentionMinutes: 5 })
    const setSpy = vi.fn()
    const comms = useCommsStore()
    comms.setAprsRetentionMinutes = setSpy
    mount(CommsAprsRetentionControl)
    await flushPromises()
    expect(setSpy).not.toHaveBeenCalled()
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(CommsAprsRetentionControl)
    await flushPromises()
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
