import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import CommsMeshRetentionControl from './CommsMeshRetentionControl.vue'
import { useCommsStore } from '../stores/comms'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

describe('CommsMeshRetentionControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('renders the store default (a day) as a valid value', async () => {
    const wrapper = mount(CommsMeshRetentionControl)
    await flushPromises()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('1440')
    expect(wrapper.find('input').attributes('aria-invalid')).toBeUndefined()
  })

  it('accepts a value, mirrors it into the store, and stages the write', async () => {
    const wrapper = mount(CommsMeshRetentionControl)
    await flushPromises()
    const comms = useCommsStore()
    await wrapper.find('input').setValue('30')
    expect(comms.meshRetentionMinutes).toBe(30)
    const staged = wrapper.emitted('stage')
    expect(staged).toHaveLength(1)
    await (staged![0]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('comms', 'meshRetentionMinutes', 30)
  })

  it.each(['0', '10081'])('marks %s, outside a minute to a week, invalid', async (minutes) => {
    const wrapper = mount(CommsMeshRetentionControl)
    await flushPromises()
    await wrapper.find('input').setValue(minutes)
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it.each([1, 10_080])('accepts %i, at the edge of what the backend takes', async (minutes) => {
    const wrapper = mount(CommsMeshRetentionControl)
    await flushPromises()
    await wrapper.find('input').setValue(String(minutes))
    expect(wrapper.find('input').attributes('aria-invalid')).toBeUndefined()
    expect(wrapper.emitted('stage')).toHaveLength(1)
  })

  it('emits commit on Enter', async () => {
    const wrapper = mount(CommsMeshRetentionControl)
    await flushPromises()
    await wrapper.find('input').trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('hydrates a numeric value from the comms config on mount', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ meshRetentionMinutes: 10 })
    const wrapper = mount(CommsMeshRetentionControl)
    await flushPromises()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('10')
    expect(useCommsStore().meshRetentionMinutes).toBe(10)
  })

  it('coerces a string value from the config', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ meshRetentionMinutes: '15' })
    mount(CommsMeshRetentionControl)
    await flushPromises()
    expect(useCommsStore().meshRetentionMinutes).toBe(15)
  })

  it('ignores a non-numeric config value', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ meshRetentionMinutes: 'soon' })
    mount(CommsMeshRetentionControl)
    await flushPromises()
    expect(useCommsStore().meshRetentionMinutes).toBe(1440) // unchanged
  })

  it('ignores a non-positive config value', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ meshRetentionMinutes: 0 })
    mount(CommsMeshRetentionControl)
    await flushPromises()
    expect(useCommsStore().meshRetentionMinutes).toBe(1440)
  })

  it('does not re-set when the config value equals the current store value', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ meshRetentionMinutes: 1440 })
    const setSpy = vi.fn()
    const comms = useCommsStore()
    comms.setMeshRetentionMinutes = setSpy
    mount(CommsMeshRetentionControl)
    await flushPromises()
    expect(setSpy).not.toHaveBeenCalled()
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(CommsMeshRetentionControl)
    await flushPromises()
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
