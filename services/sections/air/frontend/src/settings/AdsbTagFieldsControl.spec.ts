import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import AdsbTagFieldsControl from './AdsbTagFieldsControl.vue'
import { useAirStore } from '../stores/air'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { expectStagedWorkAwaitsSave } from '@sentinel/shell-api/testing/stagedSave'

describe('AdsbTagFieldsControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('renders civil, military and always on checkboxes for every field option', async () => {
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    // 8 field options × 3 columns.
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(24)
    expect(wrapper.text()).toContain('Always On')
  })

  /** The field's checkbox in a column: 0 civil, 1 military, 2 always on. */
  function fieldBox(wrapper: ReturnType<typeof mount>, fieldIndex: number, column: number) {
    return wrapper.findAll('input[type="checkbox"]')[fieldIndex * 3 + column]!
  }

  it('locks always on for a field switched on for neither group', async () => {
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    // Speed is off for both by default; callsign is on for both.
    expect(fieldBox(wrapper, 2, 2).attributes('disabled')).toBeDefined()
    expect(fieldBox(wrapper, 0, 2).attributes('disabled')).toBeUndefined()
  })

  it('unlocks always on as soon as one group shows the field', async () => {
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    await fieldBox(wrapper, 2, 1).trigger('change')
    expect(fieldBox(wrapper, 2, 2).attributes('disabled')).toBeUndefined()
  })

  it('keeps always on while one group still shows the field', async () => {
    const store = useAirStore()
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    await fieldBox(wrapper, 0, 2).trigger('change')
    await fieldBox(wrapper, 0, 0).trigger('change')
    expect(store.adsbTagFields.always.callsign).toBe(true)
  })

  it('clears always on when the field is switched off for both groups', async () => {
    const store = useAirStore()
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    await fieldBox(wrapper, 0, 2).trigger('change')
    expect(store.adsbTagFields.always.callsign).toBe(true)
    await fieldBox(wrapper, 0, 0).trigger('change')
    await fieldBox(wrapper, 0, 1).trigger('change')
    expect(store.adsbTagFields.always.callsign).toBe(false)
  })

  it('saves always on with the other fields', async () => {
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    await fieldBox(wrapper, 0, 2).trigger('change')
    const stage = wrapper.emitted('stage')!.at(-1)![0] as () => void
    stage()
    const saved = vi.mocked(settingsApi.put).mock.calls.at(-1)![2] as {
      always: { callsign: boolean }
    }
    expect(saved.always.callsign).toBe(true)
  })

  it('re-reads the saved fields when the config file is edited', async () => {
    mount(AdsbTagFieldsControl)
    await flushPromises()
    expect(useAirStore().adsbTagFields.always.callsign).toBeFalsy()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({
      labelDataPoints: { civil: {}, mil: {}, always: { callsign: true } },
    })
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
    expect(useAirStore().adsbTagFields.always.callsign).toBe(true)
    // Adopting the file's value is not an edit: nothing is saved.
    expect(settingsApi.put).not.toHaveBeenCalled()
  })

  it('adopts a saved always on choice', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({
      labelDataPoints: { civil: {}, mil: {}, always: { callsign: true } },
    })
    mount(AdsbTagFieldsControl)
    await flushPromises()
    expect(useAirStore().adsbTagFields.always.callsign).toBe(true)
  })

  it('toggling the civil callsign checkbox updates the store, broadcasts, and stages', async () => {
    const broadcast = vi.fn()
    window.addEventListener('adsb:tagFieldsChanged', broadcast)
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    const air = useAirStore()
    const before = air.adsbTagFields.civil.callsign
    await wrapper.findAll('input[type="checkbox"]')[0]!.trigger('change')
    expect(air.adsbTagFields.civil.callsign).toBe(!before)
    expect(broadcast).toHaveBeenCalled()
    await (wrapper.emitted('stage')![0]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith(
      'air',
      'labelDataPoints',
      expect.objectContaining({ civil: expect.objectContaining({ callsign: !before }) }),
    )
    window.removeEventListener('adsb:tagFieldsChanged', broadcast)
  })

  it('hands its save back to APPLY, so the re-read after it cannot restore the old fields', async () => {
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    await wrapper.findAll('input[type="checkbox"]')[0]!.trigger('change')
    const saves = await expectStagedWorkAwaitsSave(vi.mocked(settingsApi.put), () =>
      (wrapper.emitted('stage')![0]![0] as () => unknown)(),
    )
    expect(saves.map(([namespace, key]) => `${namespace}.${key}`)).toEqual(['air.labelDataPoints'])
  })

  it('toggling a military checkbox flips the military map', async () => {
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    const air = useAirStore()
    const before = air.adsbTagFields.mil.callsign
    await wrapper.findAll('input[type="checkbox"]')[1]!.trigger('change')
    expect(air.adsbTagFields.mil.callsign).toBe(!before)
  })

  it('merges a valid backend labelDataPoints config on mount', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({
      labelDataPoints: { civil: { callsign: false }, mil: { callsign: false } },
    })
    mount(AdsbTagFieldsControl)
    await flushPromises()
    expect(useAirStore().adsbTagFields.civil.callsign).toBe(false)
  })

  it('ignores a malformed backend labelDataPoints value', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ labelDataPoints: [1, 2] })
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(24)
    // No stage emitted on mount.
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('ignores a labelDataPoints value with non-object groups', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({
      labelDataPoints: { civil: 'nope', mil: 'nope' },
    })
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(AdsbTagFieldsControl)
    await flushPromises()
    // `label` (the visually-styled checkboxes have no programmatic name) is a
    // known gap deferred to the a11y remediation phase.
    expect(
      await axe(wrapper.html(), {
        rules: { region: { enabled: false } },
      }),
    ).toHaveNoViolations()
  })
})
