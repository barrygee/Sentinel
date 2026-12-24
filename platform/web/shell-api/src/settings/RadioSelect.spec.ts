import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { createPinia, setActivePinia } from 'pinia'
import RadioSelect from './RadioSelect.vue'
import { provideFakeRadio, provideFakeRadioSites } from '../testing/fakeRadio'
import type { SdrManagerHost } from '../types/sdrManager'
import type { RadioSummary } from '../shell/radioCapability'
import { useSettingsStore } from '../stores/settings'

/**
 * `RadioSelect` is the shared "which SDR radio" dropdown behind COMMS's APRS
 * receiver and SEA's AIS receiver. It owns exactly one thing — the radio list —
 * and the awkward cases are what earn the tests: a radio can be disabled,
 * unplugged or withdrawn while the panel is open, and the operator must never be
 * left with an empty control and no explanation of why. The list re-reads on a
 * timer, so the teardown paths matter too: a timer that outlives the control
 * keeps polling the backend forever.
 */

// Radios as the `radio` capability lists them (RadioSelect reads them there,
// not from the SDR section's API).
function radio(overrides: Partial<RadioSummary> = {}): RadioSummary {
  return { id: 1, name: 'Attic Dongle', enabled: true, available: true, ...overrides }
}

let fakeRadio: ReturnType<typeof provideFakeRadio>

const BASE_PROPS = {
  modelValue: '',
  accessibleName: 'AIS receive SDR',
  offLabel: 'Not set — no AIS receiver',
  decodeName: 'AIS decode',
  reservationKind: 'AIS' as const,
}

/** Mount with the radio list the backend would return, and let it settle. */
async function mountSelect(radios: RadioSummary[], props: Partial<typeof BASE_PROPS> = {}) {
  fakeRadio.listRadios.mockResolvedValue(radios)
  const wrapper = mount(RadioSelect, { props: { ...BASE_PROPS, ...props } })
  await flushPromises()
  return wrapper
}

function optionLabels(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll('[role="option"]').map((option) => option.text())
}

function triggerText(wrapper: ReturnType<typeof mount>): string {
  return wrapper.get('.settings-dropdown-text').text()
}

function hintText(wrapper: ReturnType<typeof mount>): string {
  const hint = wrapper.find('.settings-datasource-hint')
  return hint.exists() ? hint.text() : ''
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.restoreAllMocks()
  fakeRadio = provideFakeRadio()
})

afterEach(() => {
  fakeRadio.withdraw()
  vi.useRealTimers()
})

describe('RadioSelect', () => {
  it('names the dropdown, since it has no visible label of its own', async () => {
    const wrapper = await mountSelect([radio()], { accessibleName: 'APRS decode SDR' })
    expect(wrapper.get('[role="combobox"]').attributes('aria-label')).toBe('APRS decode SDR')
    expect(wrapper.get('[role="listbox"]').attributes('aria-label')).toBe('APRS decode SDR')
  })

  it('offers every enabled, available radio by name', async () => {
    const wrapper = await mountSelect([
      radio({ id: 1, name: 'Attic Dongle' }),
      radio({ id: 2, name: 'Shed Dongle' }),
    ])
    expect(optionLabels(wrapper)).toEqual(['Attic Dongle', 'Shed Dongle'])
    expect(
      wrapper.findAll('[role="option"]').map((option) => option.attributes('data-value')),
    ).toEqual(['1', '2'])
  })

  it('falls back to the radio id when a radio was saved without a name', async () => {
    const wrapper = await mountSelect([radio({ id: 7, name: '' })])
    expect(optionLabels(wrapper)).toEqual(['Radio 7'])
  })

  it('omits a disabled radio and one whose device is unavailable', async () => {
    const wrapper = await mountSelect([
      radio({ id: 1, name: 'Running' }),
      radio({ id: 2, name: 'Switched Off', enabled: false }),
      radio({ id: 3, name: 'Unplugged', available: false }),
    ])
    expect(optionLabels(wrapper)).toEqual(['Running'])
  })

  it('emits the chosen radio id upwards rather than keeping its own selection', async () => {
    const wrapper = await mountSelect([radio({ id: 2, name: 'Shed Dongle' })])
    await wrapper.get('[data-value="2"]').trigger('mousedown')
    expect(wrapper.emitted('update:modelValue')).toEqual([['2']])
  })

  it('shows the radio the owner selected as the chosen one', async () => {
    const wrapper = await mountSelect([radio({ id: 2, name: 'Shed Dongle' })], { modelValue: '2' })
    expect(wrapper.find('[role="option"][aria-selected="true"]').attributes('data-value')).toBe('2')
    expect(triggerText(wrapper)).toBe('Shed Dongle')
  })

  describe('the "off" row', () => {
    it('is absent while nothing is chosen — there is nothing to turn off', async () => {
      const wrapper = await mountSelect([radio({ id: 1 })])
      expect(wrapper.find('[data-value=""]').exists()).toBe(false)
      expect(triggerText(wrapper)).toBe(BASE_PROPS.offLabel)
    })

    it('appears first once a radio is chosen, labelled by the owning card', async () => {
      const wrapper = await mountSelect([radio({ id: 1 })], {
        modelValue: '1',
        offLabel: 'Not set — APRS decode off',
      })
      expect(optionLabels(wrapper)[0]).toBe('Not set — APRS decode off')
      expect(wrapper.find('[data-value=""]').exists()).toBe(true)
    })
  })

  describe('a withdrawn selection', () => {
    it('stays listed, labelled, and explains what has stopped working', async () => {
      const wrapper = await mountSelect([radio({ id: 1, name: 'Unplugged', available: false })], {
        modelValue: '1',
        decodeName: 'APRS decode',
      })
      expect(optionLabels(wrapper)).toContain('Unplugged (unavailable)')
      expect(hintText(wrapper)).toBe(
        'The selected radio is no longer available. APRS decode cannot run until that is fixed, or pick another.',
      )
    })

    it('stops warning once the radio comes back', async () => {
      const listSpy = fakeRadio.listRadios
      listSpy.mockResolvedValue([radio({ id: 1, name: 'Unplugged', available: false })])
      const wrapper = mount(RadioSelect, { props: { ...BASE_PROPS, modelValue: '1' } })
      await flushPromises()
      expect(hintText(wrapper)).toContain('no longer available')

      listSpy.mockResolvedValue([radio({ id: 1, name: 'Replugged' })])
      // A changed selection re-reads the list; re-selecting the same radio is
      // not a change, so drive the refresh the way the panel does — a new pick.
      await wrapper.setProps({ modelValue: '' })
      await flushPromises()
      expect(hintText(wrapper)).toBe('')
      expect(optionLabels(wrapper)).toEqual(['Replugged'])
    })

    it('re-reads the list whenever the selection changes', async () => {
      const wrapper = await mountSelect([radio({ id: 1 }), radio({ id: 2, name: 'Shed' })])
      const listSpy = fakeRadio.listRadios
      listSpy.mockClear()
      await wrapper.setProps({ modelValue: '2' })
      await flushPromises()
      expect(listSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('when there is nothing to pick', () => {
    it('sends the operator to SDR settings when no radio is configured', async () => {
      const wrapper = await mountSelect([])
      expect(triggerText(wrapper)).toBe('No radios — add one in SDR settings')
      expect(hintText(wrapper)).toBe('Add a radio under Settings → SDR first; it will appear here.')
    })

    it('offers nothing, as for no radios, when no section provides a radio', async () => {
      fakeRadio.withdraw()
      const wrapper = mount(RadioSelect, { props: BASE_PROPS })
      await flushPromises()
      expect(triggerText(wrapper)).toBe('No radios — add one in SDR settings')
    })

    it('says so when every configured radio is disabled or unavailable', async () => {
      const wrapper = await mountSelect([radio({ enabled: false })])
      expect(triggerText(wrapper)).toBe('No enabled radios available')
      expect(hintText(wrapper)).toBe(
        'Your radios are all disabled or unavailable. Enable one under Settings → SDR.',
      )
    })

    it('treats an unreachable backend as nothing to offer, not a crash', async () => {
      fakeRadio.listRadios.mockRejectedValue(new Error('offline'))
      const wrapper = mount(RadioSelect, { props: BASE_PROPS })
      await flushPromises()
      expect(optionLabels(wrapper)).toEqual([])
      expect(hintText(wrapper)).toContain('Add a radio under Settings → SDR first')
    })

    it('disables the dropdown so there is nothing to open', async () => {
      const wrapper = await mountSelect([])
      expect((wrapper.get('[role="combobox"]').element as HTMLButtonElement).disabled).toBe(true)
    })

    it('shows no hint while a radio can be picked', async () => {
      const wrapper = await mountSelect([radio()])
      expect(wrapper.find('.settings-datasource-hint').exists()).toBe(false)
    })
  })

  describe('while loading', () => {
    it('says so and stays disabled until the first list arrives', async () => {
      let releaseList: (records: RadioSummary[]) => void = () => {}
      fakeRadio.listRadios.mockReturnValue(
        new Promise((resolve) => {
          releaseList = resolve
        }),
      )
      const wrapper = mount(RadioSelect, { props: BASE_PROPS })
      await wrapper.vm.$nextTick()
      expect(triggerText(wrapper)).toBe('Loading…')
      expect((wrapper.get('[role="combobox"]').element as HTMLButtonElement).disabled).toBe(true)
      // No hint yet: an empty list is not yet news.
      expect(wrapper.find('.settings-datasource-hint').exists()).toBe(false)

      releaseList([radio()])
      await flushPromises()
      expect(triggerText(wrapper)).toBe(BASE_PROPS.offLabel)
      expect((wrapper.get('[role="combobox"]').element as HTMLButtonElement).disabled).toBe(false)
    })
  })

  describe('keeping the list fresh', () => {
    it('re-reads the radios every five seconds', async () => {
      vi.useFakeTimers()
      const listSpy = fakeRadio.listRadios.mockResolvedValue([radio()])
      mount(RadioSelect, { props: BASE_PROPS })
      await vi.runOnlyPendingTimersAsync()
      listSpy.mockClear()

      await vi.advanceTimersByTimeAsync(5000)
      expect(listSpy).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(5000)
      expect(listSpy).toHaveBeenCalledTimes(2)
    })

    it('stops refreshing once the control is gone', async () => {
      vi.useFakeTimers()
      const listSpy = fakeRadio.listRadios.mockResolvedValue([radio()])
      const wrapper = mount(RadioSelect, { props: BASE_PROPS })
      await vi.runOnlyPendingTimersAsync()
      wrapper.unmount()
      listSpy.mockClear()

      await vi.advanceTimersByTimeAsync(15000)
      expect(listSpy).not.toHaveBeenCalled()
    })

    it('never starts a timer when it is unmounted mid-load', async () => {
      // The initial load awaits its request; unmounting inside that window runs
      // the teardown first, so there is nothing left to clear a later timer.
      vi.useFakeTimers()
      const listSpy = fakeRadio.listRadios.mockResolvedValue([radio()])
      const wrapper = mount(RadioSelect, { props: BASE_PROPS })
      wrapper.unmount()
      await vi.runOnlyPendingTimersAsync()
      listSpy.mockClear()

      await vi.advanceTimersByTimeAsync(15000)
      expect(listSpy).not.toHaveBeenCalled()
    })
  })

  describe('radios another section holds off grid', () => {
    function lockText(wrapper: ReturnType<typeof mount>, value: string): string | null {
      const lock = wrapper.find(
        `[role="option"][data-value="${value}"] .settings-dropdown-item-lock`,
      )
      return lock.exists() ? lock.text() : null
    }

    it('locks a radio another job holds, naming the job', async () => {
      useSettingsStore().setSetting('sdr', 'aprs_radio_id', 2)
      const wrapper = await mountSelect([radio({ id: 1 }), radio({ id: 2, name: 'Shed Dongle' })])

      expect(lockText(wrapper, '2')).toBe('IN USE · APRS')
      expect(lockText(wrapper, '1')).toBeNull()
      await wrapper.get('[role="option"][data-value="2"]').trigger('mousedown')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('locks the radio AIR receives ADS-B on, matched by its SDR Manager device', async () => {
      useSettingsStore().setSetting('air', 'offgridSdrSource', {
        sdr_manager_host_id: 4,
        sdr_manager_device_id: 'serial-9',
      })
      const wrapper = await mountSelect([
        radio({ id: 1, sdrManagerHostId: 4, sdrManagerDeviceId: 'serial-9' }),
        radio({ id: 2, sdrManagerHostId: 4, sdrManagerDeviceId: 'serial-10' }),
      ])

      expect(lockText(wrapper, '1')).toBe('IN USE · ADS-B')
      expect(lockText(wrapper, '2')).toBeNull()
    })

    it("does not lock the radio this picker's own job holds", async () => {
      useSettingsStore().setSetting('sdr', 'ais_radio_id', 1)
      const wrapper = await mountSelect([radio({ id: 1 })], { reservationKind: 'AIS' })
      expect(lockText(wrapper, '1')).toBeNull()
    })

    it('never locks the chosen radio, so the current setting stays visible', async () => {
      useSettingsStore().setSetting('sdr', 'aprs_radio_id', 1)
      const wrapper = await mountSelect([radio({ id: 1 })], { modelValue: '1' })
      expect(lockText(wrapper, '1')).toBeNull()
    })

    it('locks and frees a radio as reservations are applied elsewhere', async () => {
      const wrapper = await mountSelect([radio({ id: 1 })])
      expect(lockText(wrapper, '1')).toBeNull()

      useSettingsStore().setSetting('sdr', 'aprs_radio_id', 1)
      await flushPromises()
      expect(lockText(wrapper, '1')).toBe('IN USE · APRS')

      useSettingsStore().setSetting('sdr', 'aprs_radio_id', null)
      await flushPromises()
      expect(lockText(wrapper, '1')).toBeNull()
    })
  })

  it('has no accessibility violations, with a radio chosen or withdrawn', async () => {
    // `region` is off: the control always renders inside the Settings panel's
    // landmark, never as a bare page fragment as it does here.
    const axeOptions = { rules: { region: { enabled: false } } }
    const chosen = await mountSelect([radio({ id: 1 })], { modelValue: '1' })
    expect(await axe(chosen.html(), axeOptions)).toHaveNoViolations()

    const withdrawn = await mountSelect([radio({ id: 1, available: false })], {
      modelValue: '1',
    })
    expect(await axe(withdrawn.html(), axeOptions)).toHaveNoViolations()
  })

  it('is reachable and operable from the keyboard', async () => {
    const wrapper = await mountSelect([radio({ id: 1, name: 'Attic Dongle' })])
    document.body.appendChild(wrapper.element)
    const trigger = wrapper.get('[role="combobox"]')
    const element = trigger.element as HTMLButtonElement
    element.focus()
    expect(document.activeElement).toBe(element)
    expect(trigger.attributes('aria-expanded')).toBe('false')

    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(trigger.attributes('aria-expanded')).toBe('true')
    // The first ArrowDown only opens the list (nothing is chosen yet, so there
    // is no active option); the second points at the first radio.
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toEqual([['1']])
    wrapper.unmount()
  })
})

describe('RadioSelect — the Sentinel each radio is on', () => {
  const SCOUT = { id: 7, name: 'Scout', address: '192.168.5.67', is_local: false }
  let fakeSites: ReturnType<typeof provideFakeRadioSites>

  beforeEach(() => {
    fakeSites = provideFakeRadioSites({ hosts: [SCOUT as SdrManagerHost] })
  })
  afterEach(() => fakeSites.withdraw())

  it('puts the Sentinel before the SDR name, in the list and once chosen', async () => {
    const wrapper = await mountSelect([radio({ sdrManagerHostId: 7 })], { modelValue: '1' })
    expect(optionLabels(wrapper)).toContain('Scout — Attic Dongle')
    expect(triggerText(wrapper)).toBe('Scout — Attic Dongle')
  })

  it('tells apart two SDRs with the same name', async () => {
    fakeSites.listHosts.mockResolvedValue([
      SCOUT as SdrManagerHost,
      { ...SCOUT, id: 8, name: 'Attic Pi' } as SdrManagerHost,
    ])
    const wrapper = await mountSelect([
      radio({ id: 1, name: 'ADSB', sdrManagerHostId: 7 }),
      radio({ id: 2, name: 'ADSB', sdrManagerHostId: 8 }),
    ])
    expect(optionLabels(wrapper)).toEqual(['Scout — ADSB', 'Attic Pi — ADSB'])
  })

  it('keeps the Sentinel on a chosen radio that has become unavailable', async () => {
    const wrapper = await mountSelect([radio({ sdrManagerHostId: 7, available: false })], {
      modelValue: '1',
    })
    expect(triggerText(wrapper)).toBe('Scout — Attic Dongle (unavailable)')
  })

  it.each([
    ['has no Sentinel', null],
    ['is on a Sentinel that is not in the list', 99],
  ])('shows the SDR name alone when it %s', async (_case, sdrManagerHostId) => {
    const wrapper = await mountSelect([radio({ sdrManagerHostId })])
    expect(optionLabels(wrapper)).toEqual(['Attic Dongle'])
  })

  it('still lists the radios when the Sentinels cannot be read', async () => {
    fakeSites.listHosts.mockRejectedValue(new Error('offline'))
    const wrapper = await mountSelect([radio({ sdrManagerHostId: 7 })])
    expect(optionLabels(wrapper)).toEqual(['Attic Dongle'])
  })
})
