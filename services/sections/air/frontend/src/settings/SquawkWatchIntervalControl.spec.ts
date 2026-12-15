import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SquawkWatchIntervalControl from './SquawkWatchIntervalControl.vue'
import { useAirStore } from '../stores/air'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

function mountControl() {
  return mount(SquawkWatchIntervalControl)
}

function inputValue(wrapper: ReturnType<typeof mountControl>): string {
  return (wrapper.find('input').element as HTMLInputElement).value
}

describe('SquawkWatchIntervalControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('shows the default in seconds', async () => {
    const wrapper = mountControl()
    await flushPromises()
    expect(inputValue(wrapper)).toBe('20')
    expect(wrapper.find('.number-setting-unit').text()).toBe('seconds')
    expect(wrapper.find('input').attributes('maxlength')).toBe('4')
  })

  it('names the input for assistive tech', async () => {
    const wrapper = mountControl()
    await flushPromises()
    expect(wrapper.find('input').attributes('aria-label')).toBe(
      'Squawk alert check interval in seconds',
    )
  })

  it('mirrors the edit into the store and stages it under its key', async () => {
    const wrapper = mountControl()
    await flushPromises()
    await wrapper.find('input').setValue('45')
    expect(useAirStore().squawkWatchIntervalSec).toBe(45)
    const staged = wrapper.emitted('stage')
    expect(staged).toHaveLength(1)
    expect(settingsApi.put).not.toHaveBeenCalled() // only on APPLY
    await (staged![0]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('air', 'squawkWatchOffgridIntervalSec', 45)
  })

  it('accepts the 5-second minimum', async () => {
    const wrapper = mountControl()
    await flushPromises()
    await wrapper.find('input').setValue('5')
    expect(wrapper.find('input').attributes('aria-invalid')).toBeUndefined()
    expect(wrapper.emitted('stage')).toHaveLength(1)
  })

  it('marks anything under 5 seconds invalid and does not stage it', async () => {
    const wrapper = mountControl()
    await flushPromises()
    await wrapper.find('input').setValue('4')
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')
    expect(wrapper.emitted('stage')).toBeUndefined()
    expect(useAirStore().squawkWatchIntervalSec).toBe(20)
  })

  it('emits commit on Enter', async () => {
    const wrapper = mountControl()
    await flushPromises()
    await wrapper.find('input').trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it.each([5, 7, 9999])('hydrates a stored %s from the air settings', async (stored) => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ squawkWatchOffgridIntervalSec: stored })
    const wrapper = mountControl()
    await flushPromises()
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('air')
    expect(inputValue(wrapper)).toBe(String(stored))
    expect(useAirStore().squawkWatchIntervalSec).toBe(stored)
  })

  it.each([
    ['a string', '60'],
    ['a value under the minimum', 4],
    ['a value over the maximum', 10000],
    ['infinity', Number.POSITIVE_INFINITY],
    ['null', null],
  ])('ignores %s in the stored setting', async (_label, stored) => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({
      squawkWatchOffgridIntervalSec: stored,
    })
    const wrapper = mountControl()
    await flushPromises()
    expect(inputValue(wrapper)).toBe('20')
    expect(useAirStore().squawkWatchIntervalSec).toBe(20)
  })

  it('does not re-set when the stored value already matches the store', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ squawkWatchOffgridIntervalSec: 20 })
    const store = useAirStore()
    const setSpy = vi.fn()
    store.setSquawkWatchIntervalSec = setSpy
    mountControl()
    await flushPromises()
    expect(setSpy).not.toHaveBeenCalled()
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountControl()
    await flushPromises()
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
