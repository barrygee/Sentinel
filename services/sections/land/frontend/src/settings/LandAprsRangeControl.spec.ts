import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import LandAprsRangeControl from './LandAprsRangeControl.vue'
import { useLandStore } from '../stores/land'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Settings › LAND › Range, 1–500 km around the Range Origin. Three
 * digits fit 501–999, so the upper bound is held at APPLY: such a value must
 * fail there rather than reach the backend (which would refuse it anyway).
 */

function inputValue(wrapper: ReturnType<typeof mount>) {
  return (wrapper.get('input').element as HTMLInputElement).value
}

async function applyLatest(wrapper: ReturnType<typeof mount>) {
  const staged = wrapper.emitted('stage')!
  return (staged[staged.length - 1]![0] as () => Promise<unknown>)()
}

describe('LandAprsRangeControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('shows the 100 km default, named, in km, three digits at most', async () => {
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    expect(inputValue(wrapper)).toBe('100')
    expect(wrapper.get('input').attributes('aria-label')).toBe('Online range in kilometres')
    expect(wrapper.get('.number-setting-unit').text()).toBe('km')
    expect(wrapper.get('input').attributes('maxlength')).toBe('3')
  })

  it('hydrates a stored range from the land settings', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRangeKm: 250 })
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
    expect(inputValue(wrapper)).toBe('250')
    expect(useLandStore().aprsRangeKm).toBe(250)
  })

  it.each([
    ['zero', 0],
    ['over the maximum', 501],
    ['not a number', 'far'],
    ['missing', undefined],
  ])('keeps the default when the stored range is %s', async (_label, stored) => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRangeKm: stored })
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    expect(inputValue(wrapper)).toBe('100')
  })

  it('accepts both bounds and writes the range only on APPLY', async () => {
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    await wrapper.get('input').setValue('1')
    await applyLatest(wrapper)
    expect(settingsApi.put).toHaveBeenLastCalledWith('land', 'aprsRangeKm', 1)

    await wrapper.get('input').setValue('500')
    expect(useLandStore().aprsRangeKm).toBe(500)
    await applyLatest(wrapper)
    expect(settingsApi.put).toHaveBeenLastCalledWith('land', 'aprsRangeKm', 500)
  })

  it('fails APPLY for a range over 500 km rather than writing it', async () => {
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    await wrapper.get('input').setValue('501')
    await expect(applyLatest(wrapper)).rejects.toThrow('Online range must be 1–500 km')
    expect(settingsApi.put).not.toHaveBeenCalled()
  })

  it('marks zero invalid and does not stage it', async () => {
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    await wrapper.get('input').setValue('0')
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('forwards commit on Enter', async () => {
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    await wrapper.get('input').trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(LandAprsRangeControl)
    await flushPromises()
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
