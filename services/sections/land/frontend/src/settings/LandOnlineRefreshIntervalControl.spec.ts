import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import LandOnlineRefreshIntervalControl from './LandOnlineRefreshIntervalControl.vue'
import { useLandStore } from '../stores/land'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Settings › LAND › Online Refresh Interval: seconds between the Land map's
 * APRS updates while online, 5–60. Two digits fit 61–99, so the upper bound
 * is held at APPLY.
 */

function inputValue(wrapper: ReturnType<typeof mount>) {
  return (wrapper.get('input').element as HTMLInputElement).value
}

async function applyLatest(wrapper: ReturnType<typeof mount>) {
  const staged = wrapper.emitted('stage')!
  return (staged[staged.length - 1]![0] as () => Promise<unknown>)()
}

describe('LandOnlineRefreshIntervalControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('shows the 5-second default, named, in seconds, two digits at most', async () => {
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    expect(inputValue(wrapper)).toBe('5')
    expect(wrapper.get('input').attributes('aria-label')).toBe('Online refresh interval in seconds')
    expect(wrapper.get('.number-setting-unit').text()).toBe('seconds')
    expect(wrapper.get('input').attributes('maxlength')).toBe('2')
  })

  it('hydrates the stored interval from the land settings', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ onlineRefreshIntervalSec: 30 })
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
    expect(inputValue(wrapper)).toBe('30')
    expect(useLandStore().onlineRefreshIntervalSec).toBe(30)
  })

  it.each([
    ['under the minimum', 2, '5'],
    ['over the maximum', 600, '60'],
  ])('shows a stored value %s as the interval the backend enforces', async (_l, stored, shown) => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ onlineRefreshIntervalSec: stored })
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    expect(inputValue(wrapper)).toBe(shown)
  })

  it('ignores a stored value that is not a number', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ onlineRefreshIntervalSec: '30' })
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    expect(inputValue(wrapper)).toBe('5')
  })

  it('writes an interval within the bounds only on APPLY', async () => {
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    await wrapper.get('input').setValue('60')
    expect(useLandStore().onlineRefreshIntervalSec).toBe(60)
    expect(settingsApi.put).not.toHaveBeenCalled()
    await applyLatest(wrapper)
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'onlineRefreshIntervalSec', 60)
  })

  it('fails APPLY for an interval over 60 seconds rather than writing it', async () => {
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    await wrapper.get('input').setValue('61')
    await expect(applyLatest(wrapper)).rejects.toThrow('must be 5–60 seconds')
    expect(settingsApi.put).not.toHaveBeenCalled()
  })

  it('marks anything under 5 seconds invalid and does not stage it', async () => {
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    await wrapper.get('input').setValue('4')
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('forwards commit on Enter', async () => {
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    await wrapper.get('input').trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(LandOnlineRefreshIntervalControl)
    await flushPromises()
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
