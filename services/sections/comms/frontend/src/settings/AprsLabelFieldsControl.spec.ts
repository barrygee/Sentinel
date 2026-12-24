import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import AprsLabelFieldsControl from './AprsLabelFieldsControl.vue'
import { useCommsStore } from '../stores/comms'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { expectStagedWorkAwaitsSave } from '@sentinel/shell-api/testing/stagedSave'

/** Index of a field's checkbox, matching the control's row order. */
const ROW = {
  time: 0,
  callsign: 1,
  symbol: 2,
  symbolText: 3,
  latitude: 4,
  longitude: 5,
  course: 6,
  speed: 7,
  altitude: 8,
  path: 9,
  comment: 10,
  weatherTemperature: 11,
  weatherHumidity: 12,
  weatherPressure: 13,
  weatherWind: 14,
  weatherGust: 15,
  weatherRain: 16,
  owner: 17,
  telemetry: 18,
} as const

describe('AprsLabelFieldsControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('renders one checkbox for each of the nineteen APRS fields', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(19)
  })

  it('groups the fields by the entry type that carries them, position first', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const groups = wrapper.findAll('[role="group"]')
    expect(groups.map((group) => group.attributes('aria-label'))).toEqual([
      'Position label fields',
      'Weather label fields',
      'Object / Item label fields',
      'Telemetry label fields',
    ])
    // Each group's name heads its own table, where "Field" would otherwise be.
    expect(groups.map((group) => group.get('.lft-header-field').text())).toEqual([
      'Position',
      'Weather',
      'Object / Item',
      'Telemetry',
    ])
    const namesIn = (index: number) =>
      groups[index]!.findAll('input[type="checkbox"]').map((box) => box.attributes('aria-label'))
    expect(namesIn(0)).toHaveLength(11)
    expect(namesIn(1)).toEqual([
      'Temperature',
      'Humidity',
      'Pressure',
      'Wind',
      'Gust',
      'Rain (1 Hour)',
    ])
    expect(namesIn(2)).toEqual(['Placed By'])
    expect(namesIn(3)).toEqual(['Readings'])
  })

  it('re-reads the backend choice when the config file is edited, staging nothing', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const checkbox = () =>
      wrapper.findAll('input[type="checkbox"]')[ROW.comment]!.element as HTMLInputElement
    expect(checkbox().checked).toBe(false)

    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ labelDataPoints: { comment: true } })
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
    expect(checkbox().checked).toBe(true)
    expect(useCommsStore().aprsLabelFields.comment).toBe(true)
    expect(wrapper.emitted('stage')).toBeUndefined()
    wrapper.unmount()
  })

  it('starts every type-specific field off, so an upgrade changes no label', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const boxes = wrapper.findAll('input[type="checkbox"]').slice(ROW.weatherTemperature)
    expect(boxes).toHaveLength(8)
    expect(boxes.every((box) => !(box.element as HTMLInputElement).checked)).toBe(true)
  })

  it('switching a type-specific field on stages it with the rest', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    await wrapper.findAll('input[type="checkbox"]')[ROW.weatherWind]!.trigger('change')
    expect(useCommsStore().aprsLabelFields.weatherWind).toBe(true)
    await (wrapper.emitted('stage')![0]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith(
      'comms',
      'labelDataPoints',
      expect.objectContaining({ weatherWind: true, callsign: true, telemetry: false }),
    )
  })

  it('offers the symbol icon and its text as separate fields, in that order', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect(boxes[ROW.symbol]!.attributes('aria-label')).toBe('Symbol')
    expect(boxes[ROW.symbolText]!.attributes('aria-label')).toBe('Symbol Text')
    // Icon on, name off — the label stays compact until asked otherwise.
    expect((boxes[ROW.symbol]!.element as HTMLInputElement).checked).toBe(true)
    expect((boxes[ROW.symbolText]!.element as HTMLInputElement).checked).toBe(false)
  })

  it('toggles the symbol name without touching the icon', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const comms = useCommsStore()
    await wrapper.findAll('input[type="checkbox"]')[ROW.symbolText]!.trigger('change')
    expect(comms.aprsLabelFields.symbolText).toBe(true)
    expect(comms.aprsLabelFields.symbol).toBe(true)
  })

  it('has a single column, so checkboxes are named by field alone', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect(boxes[ROW.callsign]!.attributes('aria-label')).toBe('Callsign')
    expect(boxes[ROW.comment]!.attributes('aria-label')).toBe('Comment')
  })

  it('uses the app accent, matching the Air domain’s field table', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    expect(wrapper.findAll('.lft-wrap')).toHaveLength(4)
    for (const table of wrapper.findAll('.lft-wrap')) {
      expect(table.attributes('style')).toContain('--lft-accent: var(--accent)')
    }
  })

  it('shows the stored state, with callsign and symbol on by default', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect((boxes[ROW.callsign]!.element as HTMLInputElement).checked).toBe(true)
    expect((boxes[ROW.symbol]!.element as HTMLInputElement).checked).toBe(true)
    expect((boxes[ROW.speed]!.element as HTMLInputElement).checked).toBe(false)
  })

  it('switching a field on updates the store and stages the backend write', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const comms = useCommsStore()
    await wrapper.findAll('input[type="checkbox"]')[ROW.speed]!.trigger('change')

    expect(comms.aprsLabelFields.speed).toBe(true)
    // Nothing is written until the staged callback runs (Settings' Apply).
    expect(settingsApi.put).not.toHaveBeenCalled()
    await (wrapper.emitted('stage')![0]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith(
      'comms',
      'labelDataPoints',
      expect.objectContaining({ speed: true }),
    )
  })

  it('hands its save back to APPLY, so the re-read after it cannot restore the old fields', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    await wrapper.findAll('input[type="checkbox"]')[ROW.speed]!.trigger('change')
    const saves = await expectStagedWorkAwaitsSave(vi.mocked(settingsApi.put), () =>
      (wrapper.emitted('stage')![0]![0] as () => unknown)(),
    )
    expect(saves.map(([namespace, key]) => `${namespace}.${key}`)).toEqual([
      'comms.labelDataPoints',
    ])
  })

  it('switching a default-on field off updates the store', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const comms = useCommsStore()
    await wrapper.findAll('input[type="checkbox"]')[ROW.callsign]!.trigger('change')
    expect(comms.aprsLabelFields.callsign).toBe(false)
  })

  it('leaves the other fields untouched when one is toggled', async () => {
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const comms = useCommsStore()
    await wrapper.findAll('input[type="checkbox"]')[ROW.path]!.trigger('change')
    expect(comms.aprsLabelFields.path).toBe(true)
    expect(comms.aprsLabelFields.callsign).toBe(true)
    expect(comms.aprsLabelFields.symbol).toBe(true)
    expect(comms.aprsLabelFields.comment).toBe(false)
  })

  it('adopts a stored backend config on mount', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({
      labelDataPoints: { comment: true, callsign: false },
    } as never)
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    const comms = useCommsStore()
    expect(comms.aprsLabelFields.comment).toBe(true)
    expect(comms.aprsLabelFields.callsign).toBe(false)
    // Keys the backend didn't send keep their local value rather than vanishing.
    expect(comms.aprsLabelFields.symbol).toBe(true)
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect((boxes[ROW.comment]!.element as HTMLInputElement).checked).toBe(true)
  })

  it('keeps local state when the namespace has no stored config', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsRetentionMinutes: 5 } as never)
    mount(AprsLabelFieldsControl)
    await flushPromises()
    expect(useCommsStore().aprsLabelFields.callsign).toBe(true)
  })

  it('ignores a malformed stored config', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({
      labelDataPoints: ['not', 'an', 'object'],
    } as never)
    mount(AprsLabelFieldsControl)
    await flushPromises()
    expect(useCommsStore().aprsLabelFields.callsign).toBe(true)
  })

  it('survives the namespace request returning nothing', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    expect(() => mount(AprsLabelFieldsControl)).not.toThrow()
    await flushPromises()
    expect(useCommsStore().aprsLabelFields.symbol).toBe(true)
  })

  it('has no accessibility violations', async () => {
    // `region` is disabled: the control always renders inside the Settings
    // dialog's landmark, which an isolated mount cannot provide.
    const wrapper = mount(AprsLabelFieldsControl)
    await flushPromises()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
