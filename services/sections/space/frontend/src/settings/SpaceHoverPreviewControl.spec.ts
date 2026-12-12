import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SpaceHoverPreviewControl from './SpaceHoverPreviewControl.vue'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { expectStagedWorkAwaitsSave } from '@sentinel/shell-api/testing/stagedSave'

const LS_KEY = 'sentinel_space_filterHoverPreview'

function activeLabel(wrapper: ReturnType<typeof mount>): string {
  return wrapper.find('.settings-source-override-btn.is-active').text()
}

describe('SpaceHoverPreviewControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('defaults to "stay in place"', async () => {
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    expect(activeLabel(wrapper)).toBe('STAY IN PLACE')
  })

  it('exposes the preview pills as a keyboard-operable radio group', async () => {
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    const group = wrapper.find('.settings-source-override-group')
    expect(group.attributes('role')).toBe('radiogroup')
    expect(group.attributes('aria-label')).toBe('Hover preview behaviour')

    // Roving tabindex: STAY IN PLACE (the default) holds the tab stop.
    const [stayBtn, flyBtn] = wrapper.findAll('.settings-source-override-btn')
    expect(stayBtn!.attributes('role')).toBe('radio')
    expect(stayBtn!.attributes('aria-checked')).toBe('true')
    expect(stayBtn!.attributes('tabindex')).toBe('0')
    expect(flyBtn!.attributes('aria-checked')).toBe('false')
    expect(flyBtn!.attributes('tabindex')).toBe('-1')

    // ArrowRight selects FLY TO SATELLITE through the same select() path as a
    // click, so the change is staged too.
    await stayBtn!.trigger('keydown', { key: 'ArrowRight' })
    expect(flyBtn!.attributes('aria-checked')).toBe('true')
    expect(flyBtn!.attributes('tabindex')).toBe('0')
    expect(activeLabel(wrapper)).toBe('FLY TO SATELLITE')
    expect(wrapper.emitted('stage')).toHaveLength(1)
  })

  it('seeds the selection from localStorage', async () => {
    localStorage.setItem(LS_KEY, 'fly')
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    expect(activeLabel(wrapper)).toBe('FLY TO SATELLITE')
  })

  it('adopts the backend value on mount', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ filterHoverPreview: 'fly' })
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    expect(activeLabel(wrapper)).toBe('FLY TO SATELLITE')
    expect(localStorage.getItem(LS_KEY)).toBe('fly')
  })

  it('re-reads the stored value when the config file is edited', async () => {
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    expect(activeLabel(wrapper)).toBe('STAY IN PLACE')
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ filterHoverPreview: 'fly' })
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
    expect(activeLabel(wrapper)).toBe('FLY TO SATELLITE')
    expect(localStorage.getItem(LS_KEY)).toBe('fly')
    expect(wrapper.emitted('stage')).toBeUndefined()
    wrapper.unmount()
  })

  it('selecting an option stages the persisted change', async () => {
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    await wrapper.findAll('.settings-source-override-btn')[1]!.trigger('click')
    expect(activeLabel(wrapper)).toBe('FLY TO SATELLITE')
    await (wrapper.emitted('stage')![0]![0] as () => unknown)()
    expect(localStorage.getItem(LS_KEY)).toBe('fly')
    expect(settingsApi.put).toHaveBeenCalledWith('space', 'filterHoverPreview', 'fly')
  })

  it('hands its save back to APPLY, so the re-read after it cannot restore the old choice', async () => {
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    await wrapper.findAll('.settings-source-override-btn')[1]!.trigger('click')
    const saves = await expectStagedWorkAwaitsSave(vi.mocked(settingsApi.put), () =>
      (wrapper.emitted('stage')![0]![0] as () => unknown)(),
    )
    expect(saves).toEqual([['space', 'filterHoverPreview', 'fly']])
  })

  it('does nothing when the already-active option is clicked', async () => {
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    await wrapper.findAll('.settings-source-override-btn')[0]!.trigger('click')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(SpaceHoverPreviewControl)
    await flushPromises()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
