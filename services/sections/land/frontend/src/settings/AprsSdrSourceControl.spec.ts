import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { createPinia, setActivePinia } from 'pinia'

import AprsSdrSourceControl from './AprsSdrSourceControl.vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import type { RadioSummary } from '@sentinel/shell-api/shell/radioCapability'

/**
 * Settings › LAND › Off Grid APRS SDR. The control only *designates* the
 * off-grid APRS receiver (`land.aprsSdrRadioId`, staged into APPLY CHANGES);
 * the backend starts decode on it while Land is off grid. The tests guard what
 * is easy to get wrong in that shape: reading the stored value back must not
 * look like an edit, a pick must never start a dongle from here (online, that
 * would duplicate APRS-IS), and a clear must hand the radio back at once — with
 * a refusal reported rather than swallowed.
 */

// Radios and decoders come from the `radio` capability (F10) — a fake here.
function radio(overrides: Partial<RadioSummary> = {}): RadioSummary {
  return { id: 1, name: 'Attic Dongle', enabled: true, available: true, ...overrides }
}

let fakeRadio: ReturnType<typeof provideFakeRadio>

/** Mount with the radios offered and whatever the land namespace holds, then settle. */
async function mountControl(radios: RadioSummary[], stored: Record<string, unknown> | null = null) {
  fakeRadio.listRadios.mockResolvedValue(radios)
  vi.spyOn(settingsApi, 'getNamespace').mockResolvedValue(stored)
  const wrapper = mount(AprsSdrSourceControl)
  await flushPromises()
  return wrapper
}

/** Pick a row by the value the dropdown carries on it. */
async function pick(wrapper: ReturnType<typeof mount>, value: string) {
  await wrapper.get(`[data-value="${value}"]`).trigger('mousedown')
  await flushPromises()
}

/** Run whatever the control last handed the panel to apply. */
async function applyStaged(wrapper: ReturnType<typeof mount>) {
  const staged = wrapper.emitted('stage')
  expect(staged, 'nothing was staged').toBeDefined()
  const apply = staged![staged!.length - 1]![0] as () => Promise<unknown> | void
  return apply()
}

function optionLabels(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('[role="option"]').map((option) => option.text())
}

/** The selected row's value, or undefined when nothing is selected. */
function selectedValue(wrapper: ReturnType<typeof mount>) {
  const selected = wrapper.find('[role="option"][aria-selected="true"]')
  return selected.exists() ? selected.attributes('data-value') : undefined
}

beforeEach(() => {
  setActivePinia(createPinia())
  fakeRadio = provideFakeRadio()
  vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
})

afterEach(() => {
  fakeRadio.withdraw()
  vi.restoreAllMocks()
})

describe('AprsSdrSourceControl — the radio list', () => {
  it('labels itself as the off-grid APRS receiver, with the Land wording for "off"', async () => {
    const wrapper = await mountControl([radio()])
    expect(wrapper.get('[role="combobox"]').attributes('aria-label')).toBe(
      'Off-grid APRS receive SDR',
    )
    expect(wrapper.get('.settings-dropdown-text').text()).toBe(
      'Not set — no off-grid APRS receiver',
    )
  })

  it('offers every enabled, available radio', async () => {
    const wrapper = await mountControl([
      radio({ id: 1, name: 'Attic Dongle' }),
      radio({ id: 2, name: 'Shed Dongle' }),
    ])
    expect(optionLabels(wrapper)).toEqual(['Attic Dongle', 'Shed Dongle'])
  })

  it('falls back to the radio id when a radio has no name', async () => {
    const wrapper = await mountControl([radio({ id: 4, name: '' })])
    expect(optionLabels(wrapper)).toEqual(['Radio 4'])
  })

  it('omits a disabled radio and one whose device is unavailable', async () => {
    const wrapper = await mountControl([
      radio({ id: 1, name: 'Running' }),
      radio({ id: 2, name: 'Switched Off', enabled: false }),
      radio({ id: 3, name: 'Unplugged', available: false }),
    ])
    expect(optionLabels(wrapper)).toEqual(['Running'])
  })

  it('survives a radio list that cannot be fetched', async () => {
    fakeRadio.listRadios.mockRejectedValue(new Error('offline'))
    vi.spyOn(settingsApi, 'getNamespace').mockResolvedValue(null)
    const wrapper = mount(AprsSdrSourceControl)
    await flushPromises()

    expect(optionLabels(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('Add a radio under Settings → SDR first')
  })
})

describe('AprsSdrSourceControl — the stored receiver', () => {
  it('reads it out of the land namespace and re-reads what is decoding', async () => {
    const wrapper = await mountControl([radio({ id: 2, name: 'Shed Dongle' })], {
      aprsSdrRadioId: 2,
    })
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
    expect(fakeRadio.decoders.refresh).toHaveBeenCalledWith('aprs')
    expect(selectedValue(wrapper)).toBe('2')
    expect(wrapper.get('.settings-dropdown-text').text()).toBe('Shed Dongle')
  })

  it('stages nothing for reading it back', async () => {
    // Otherwise APPLY CHANGES would light up every time the panel opened.
    const wrapper = await mountControl([radio({ id: 1 })], { aprsSdrRadioId: 1 })
    expect(wrapper.emitted('stage')).toBeUndefined()
    expect(settingsApi.put).not.toHaveBeenCalled()
  })

  it('starts unset when nothing, or something that is not a radio id, is stored', async () => {
    const empty = await mountControl([radio({ id: 1 })], null)
    expect(selectedValue(empty)).toBeUndefined()

    // A hand-edited config can put anything here; a string must not become a
    // phantom selection.
    const junk = await mountControl([radio({ id: 1 })], { aprsSdrRadioId: '1' })
    expect(selectedValue(junk)).toBeUndefined()
    expect(junk.emitted('stage')).toBeUndefined()
  })

  it('keeps a stored radio that has been withdrawn listed, labelled, and explains it', async () => {
    const wrapper = await mountControl([radio({ id: 1, name: 'Unplugged', available: false })], {
      aprsSdrRadioId: 1,
    })
    expect(optionLabels(wrapper)).toContain('Unplugged (unavailable)')
    expect(wrapper.text()).toContain('no longer available')
  })
})

describe('AprsSdrSourceControl — applying a choice', () => {
  it('writes the chosen receiver as a number, only on APPLY CHANGES, and starts nothing', async () => {
    const wrapper = await mountControl([radio({ id: 3, name: 'Shed Dongle' })])
    await pick(wrapper, '3')
    expect(settingsApi.put).not.toHaveBeenCalled()

    await applyStaged(wrapper)
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsSdrRadioId', 3)
    // The backend starts decode only while Land is off grid.
    expect(fakeRadio.decoders.start).not.toHaveBeenCalled()
    expect(fakeRadio.decoders.stop).not.toHaveBeenCalled()
  })

  it('does not stop the radio that is decoding when another is picked', async () => {
    // The backend hands decode over itself; stopping first would leave a gap.
    fakeRadio.state.activeDecoders.aprs = 1
    const wrapper = await mountControl([radio({ id: 1 }), radio({ id: 2, name: 'Shed' })], {
      aprsSdrRadioId: 1,
    })
    await pick(wrapper, '2')
    await applyStaged(wrapper)
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsSdrRadioId', 2)
    expect(fakeRadio.decoders.stop).not.toHaveBeenCalled()
  })

  it('stages only the latest choice when the operator changes their mind', async () => {
    const wrapper = await mountControl([radio({ id: 1 }), radio({ id: 2, name: 'Shed' })])
    await pick(wrapper, '1')
    await pick(wrapper, '2')
    expect(wrapper.emitted('stage')).toHaveLength(2)

    await applyStaged(wrapper)
    expect(settingsApi.put).toHaveBeenCalledExactlyOnceWith('land', 'aprsSdrRadioId', 2)
  })
})

describe('AprsSdrSourceControl — clearing the receiver', () => {
  it('writes null and stops the radio that is decoding', async () => {
    fakeRadio.state.activeDecoders.aprs = 1
    const wrapper = await mountControl([radio()], { aprsSdrRadioId: 1 })

    await pick(wrapper, '')
    await applyStaged(wrapper)

    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsSdrRadioId', null)
    expect(fakeRadio.decoders.stop).toHaveBeenCalledWith('aprs', 1)
  })

  it('reports a refusal to stop, so the panel does not claim it saved', async () => {
    fakeRadio.state.activeDecoders.aprs = 1
    const wrapper = await mountControl([radio()], { aprsSdrRadioId: 1 })
    fakeRadio.decoders.stop.mockResolvedValue(false)

    await pick(wrapper, '')
    await expect(applyStaged(wrapper)).rejects.toThrow('could not be stopped')
  })

  it('stops nothing when nothing was decoding', async () => {
    const wrapper = await mountControl([radio()], { aprsSdrRadioId: 1 })
    await pick(wrapper, '')
    await applyStaged(wrapper)
    expect(fakeRadio.decoders.stop).not.toHaveBeenCalled()
  })

  it('still clears the setting when no section provides a radio', async () => {
    const wrapper = await mountControl([radio()], { aprsSdrRadioId: 1 })
    await pick(wrapper, '')
    fakeRadio.withdraw()

    await applyStaged(wrapper)
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsSdrRadioId', null)
  })
})

describe('AprsSdrSourceControl — accessibility', () => {
  it('has no accessibility violations', async () => {
    // `region` is off: the control always renders inside the Settings panel's
    // landmark, never as a bare page fragment as it does here.
    const wrapper = await mountControl([radio({ id: 1 })], { aprsSdrRadioId: 1 })
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })

  it('is operable from the keyboard', async () => {
    const wrapper = await mountControl([radio({ id: 5, name: 'Shed Dongle' })])
    document.body.appendChild(wrapper.element)
    const trigger = wrapper.get('[role="combobox"]')
    ;(trigger.element as HTMLButtonElement).focus()
    expect(document.activeElement).toBe(trigger.element)

    // First ArrowDown opens the list, the second points at the first radio.
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    await applyStaged(wrapper)
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsSdrRadioId', 5)
    wrapper.unmount()
  })
})
