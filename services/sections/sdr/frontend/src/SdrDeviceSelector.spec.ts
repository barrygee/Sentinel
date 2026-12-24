import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { axe } from 'jest-axe'
import SdrDeviceSelector from './SdrDeviceSelector.vue'
import { useSdrStore } from './stores/sdr'
import type { SdrRadio } from './stores/sdr'
import { MENU_OPEN_SETTLE_MS } from '@sentinel/ui/composables/useTeleportedMenu'
import { flushPromises } from '@vue/test-utils'
import { provideFakeRadioSites } from '@sentinel/shell-api/testing/fakeRadio'
import type { SdrManagerHost } from '@sentinel/shell-api/types/sdrManager'

enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  // The teleported menu can linger between mounts — clear it so document
  // queries always resolve to the current instance.
  document.querySelectorAll('.base-select-menu-popup').forEach((node) => node.remove())
})

function makeRadio(overrides: Partial<SdrRadio> = {}): SdrRadio {
  return {
    id: 1,
    name: 'Rooftop',
    host: '10.0.0.5',
    port: 1234,
    enabled: true,
    ...overrides,
  }
}

interface MountOptions {
  radios?: SdrRadio[]
  label?: string
  loading?: boolean
  connected?: boolean
  selectedRadioId?: number | null
  readOnly?: boolean
}

function mountSelector(options: MountOptions = {}): VueWrapper {
  const store = useSdrStore()
  store.radios = options.radios ?? [makeRadio()]
  if (options.readOnly) {
    store.controlAvailable = true
    store.isOwner = false
    store.locked = true
  }
  return mount(SdrDeviceSelector, {
    props: {
      label: options.label ?? 'Rooftop',
      loading: options.loading ?? false,
      connected: options.connected ?? false,
      selectedRadioId: options.selectedRadioId !== undefined ? options.selectedRadioId : 1,
    },
    attachTo: document.body,
  })
}

function menuItems(): HTMLElement[] {
  return Array.from(document.querySelectorAll('.base-select-menu-popup .base-select-menu-option'))
}

describe('SdrDeviceSelector — trigger', () => {
  it('shows the label, connection dot state and combobox ARIA', () => {
    const wrapper = mountSelector({ connected: true })
    const dropdown = wrapper.find('.base-select-menu')
    expect(dropdown.attributes('role')).toBe('combobox')
    expect(dropdown.attributes('aria-expanded')).toBe('false')
    expect(dropdown.attributes('aria-activedescendant')).toBeUndefined()
    expect(wrapper.find('.base-select-menu-text').text()).toBe('Rooftop')
    expect(wrapper.find('.sdr-conn-dot').classes()).toContain('sdr-dot-on')
    expect(wrapper.find('.base-select-menu-text').classes()).toContain(
      'base-select-menu-text--chosen',
    )
  })

  it('shows the disconnected dot, loading style and unchosen text', () => {
    const wrapper = mountSelector({ loading: true, connected: false, selectedRadioId: null })
    expect(wrapper.find('.sdr-conn-dot').classes()).toContain('sdr-dot-off')
    expect(wrapper.find('.base-select-menu').classes()).toContain('base-select-menu--loading')
    expect(wrapper.find('.base-select-menu-text').classes()).not.toContain(
      'base-select-menu-text--chosen',
    )
  })

  it('shows the padlock and sr-only announcement for a read-only follower', () => {
    const wrapper = mountSelector({ readOnly: true })
    expect(wrapper.find('.sdr-device-lock').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').text()).toContain('Another Sentinel')
    expect(wrapper.find('.base-select-menu-text').classes()).toContain('sdr-device-text--readonly')
  })
})

describe('SdrDeviceSelector — menu', () => {
  it('opens with the placeholder plus one row per ENABLED radio, read from the store at open time', async () => {
    const wrapper = mountSelector({
      radios: [
        makeRadio(),
        makeRadio({ id: 2, name: 'Attic', host: '10.0.0.6' }),
        makeRadio({ id: 3, name: 'Disabled', enabled: false }),
      ],
    })
    await wrapper.find('.base-select-menu').trigger('click')
    const items = menuItems()
    expect(items).toHaveLength(3) // placeholder + 2 enabled
    expect(items[0].textContent).toContain('select radio')
    expect(items[1].textContent).toContain('Rooftop')
    expect(items[1].textContent).toContain('10.0.0.5')
    expect(wrapper.find('.base-select-menu').attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('.base-select-menu').attributes('aria-activedescendant')).toBe(
      'sdr-device-opt-0',
    )
  })

  it("lists a private dongle's radio: private means this machine and the Sentinels its host allows", async () => {
    // The regression: a Mac's own private dongle, added as a radio, never
    // appeared in its own picker because every private radio was hidden.
    const wrapper = mountSelector({
      radios: [
        makeRadio({ id: 1, name: 'Nooelec', visibility: 'public' }),
        makeRadio({ id: 2, name: 'This Mac', host: '127.0.0.1', visibility: 'private' }),
      ],
    })
    await wrapper.find('.base-select-menu').trigger('click')
    const names = menuItems()
      .slice(1)
      .map((item) => item.textContent)
    expect(names).toHaveLength(2)
    expect(names[1]).toContain('This Mac')
  })

  it('still leaves out a disabled radio, private or not', async () => {
    const wrapper = mountSelector({
      radios: [
        makeRadio({ id: 1, name: 'Shown' }),
        makeRadio({ id: 2, name: 'Off', visibility: 'private', enabled: false }),
      ],
    })
    await wrapper.find('.base-select-menu').trigger('click')
    expect(menuItems().map((item) => item.textContent)).not.toContainEqual(
      expect.stringContaining('Off'),
    )
  })

  it('shows the "no radios configured" note when nothing is enabled', async () => {
    const wrapper = mountSelector({ radios: [makeRadio({ enabled: false })] })
    await wrapper.find('.base-select-menu').trigger('click')
    expect(document.querySelector('.base-select-menu-popup')?.textContent).toContain(
      'no radios configured',
    )
  })

  it('marks only the connected radio row read-only for a follower', async () => {
    const wrapper = mountSelector({
      readOnly: true,
      selectedRadioId: 1,
      radios: [makeRadio(), makeRadio({ id: 2, name: 'Attic' })],
    })
    await wrapper.find('.base-select-menu').trigger('click')
    const items = menuItems()
    expect(items[1].classList.contains('sdr-device-option--readonly')).toBe(true)
    expect(items[2].classList.contains('sdr-device-option--readonly')).toBe(false)
    expect(items[1].querySelector('.sdr-device-option-lock')).not.toBeNull()
  })

  it('toggles closed on a second click and closes on an outside click', async () => {
    const wrapper = mountSelector()
    await wrapper.find('.base-select-menu').trigger('click')
    expect(document.querySelector('.base-select-menu-popup')).not.toBeNull()
    await wrapper.find('.base-select-menu').trigger('click')
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
    await wrapper.find('.base-select-menu').trigger('click')
    document.body.click()
    await wrapper.vm.$nextTick()
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
  })

  it('survives the settle scroll, then closes on a later scroll and on resize', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(50_000)
    const wrapper = mountSelector()
    await wrapper.find('.base-select-menu').trigger('click')
    document.dispatchEvent(new Event('scroll'))
    await wrapper.vm.$nextTick()
    expect(document.querySelector('.base-select-menu-popup')).not.toBeNull()
    vi.setSystemTime(50_000 + MENU_OPEN_SETTLE_MS + 1)
    document.dispatchEvent(new Event('scroll'))
    await wrapper.vm.$nextTick()
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
    await wrapper.find('.base-select-menu').trigger('click')
    window.dispatchEvent(new Event('resize'))
    await wrapper.vm.$nextTick()
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
  })

  it('positions the menu from the trigger rect at open time', async () => {
    const wrapper = mountSelector()
    const trigger = wrapper.find('.base-select-menu').element as HTMLElement
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      left: 12,
      bottom: 44,
      width: 180,
      top: 24,
      right: 192,
      height: 20,
      x: 12,
      y: 24,
      toJSON: () => ({}),
    } as DOMRect)
    await wrapper.find('.base-select-menu').trigger('click')
    const menu = document.querySelector('.base-select-menu-popup') as HTMLElement
    expect(menu.style.left).toBe('12px')
    expect(menu.style.top).toBe('44px')
    expect(menu.style.width).toBe('180px')
  })
})

describe('SdrDeviceSelector — selection', () => {
  it('emits select with the clicked radio and null for the placeholder', async () => {
    const wrapper = mountSelector({ radios: [makeRadio()] })
    await wrapper.find('.base-select-menu').trigger('click')
    menuItems()[1].click()
    await wrapper.vm.$nextTick()
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
    await wrapper.find('.base-select-menu').trigger('click')
    menuItems()[0].click()
    await wrapper.vm.$nextTick()
    const emitted = wrapper.emitted('select')!
    expect((emitted[0][0] as SdrRadio).id).toBe(1)
    expect(emitted[1][0]).toBeNull()
  })
})

describe('SdrDeviceSelector — keyboard', () => {
  it('opens with Enter/Space/Arrows and ignores other keys while closed', async () => {
    const wrapper = mountSelector()
    const dropdown = wrapper.find('.base-select-menu')
    await dropdown.trigger('keydown', { key: 'x' })
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
    await dropdown.trigger('keydown', { key: 'ArrowDown' })
    expect(document.querySelector('.base-select-menu-popup')).not.toBeNull()
  })

  it('moves the highlight with arrows/Home/End (wrapping) and updates aria-activedescendant', async () => {
    const wrapper = mountSelector({
      radios: [makeRadio(), makeRadio({ id: 2, name: 'Attic' })],
    })
    const dropdown = wrapper.find('.base-select-menu')
    await dropdown.trigger('keydown', { key: 'Enter' })
    await dropdown.trigger('keydown', { key: 'ArrowDown' })
    expect(dropdown.attributes('aria-activedescendant')).toBe('sdr-device-opt-1')
    await dropdown.trigger('keydown', { key: 'ArrowUp' })
    expect(dropdown.attributes('aria-activedescendant')).toBe('sdr-device-opt-0')
    // ArrowUp from 0 wraps to the last option.
    await dropdown.trigger('keydown', { key: 'ArrowUp' })
    expect(dropdown.attributes('aria-activedescendant')).toBe('sdr-device-opt-2')
    // ArrowDown from the last wraps back to 0.
    await dropdown.trigger('keydown', { key: 'ArrowDown' })
    expect(dropdown.attributes('aria-activedescendant')).toBe('sdr-device-opt-0')
    await dropdown.trigger('keydown', { key: 'End' })
    expect(dropdown.attributes('aria-activedescendant')).toBe('sdr-device-opt-2')
    await dropdown.trigger('keydown', { key: 'Home' })
    expect(dropdown.attributes('aria-activedescendant')).toBe('sdr-device-opt-0')
    // Unhandled keys leave the highlight alone.
    await dropdown.trigger('keydown', { key: 'x' })
    expect(dropdown.attributes('aria-activedescendant')).toBe('sdr-device-opt-0')
  })

  it('highlights rows on mousemove', async () => {
    const wrapper = mountSelector()
    await wrapper.find('.base-select-menu').trigger('click')
    menuItems()[1].dispatchEvent(new MouseEvent('mousemove'))
    await wrapper.vm.$nextTick()
    expect(menuItems()[1].classList.contains('base-select-menu-option--active')).toBe(true)
  })

  it('selects the highlighted radio with Enter and the placeholder at index 0', async () => {
    const wrapper = mountSelector({ radios: [makeRadio()] })
    const dropdown = wrapper.find('.base-select-menu')
    await dropdown.trigger('keydown', { key: 'Enter' })
    await dropdown.trigger('keydown', { key: 'ArrowDown' })
    await dropdown.trigger('keydown', { key: 'Enter' })
    expect((wrapper.emitted('select')![0][0] as SdrRadio).id).toBe(1)
    await dropdown.trigger('keydown', { key: ' ' })
    await dropdown.trigger('keydown', { key: ' ' })
    expect(wrapper.emitted('select')![1][0]).toBeNull()
  })

  it('closes with Escape and Tab', async () => {
    const wrapper = mountSelector()
    const dropdown = wrapper.find('.base-select-menu')
    await dropdown.trigger('keydown', { key: 'Enter' })
    await dropdown.trigger('keydown', { key: 'Escape' })
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
    await dropdown.trigger('keydown', { key: 'Enter' })
    await dropdown.trigger('keydown', { key: 'Tab' })
    expect(document.querySelector('.base-select-menu-popup')).toBeNull()
  })
})

describe('SdrDeviceSelector — accessibility', () => {
  it('has no axe violations with the listbox open and a read-only row', async () => {
    const wrapper = mountSelector({
      readOnly: true,
      radios: [makeRadio(), makeRadio({ id: 2, name: 'Attic' })],
    })
    await wrapper.find('.base-select-menu').trigger('click')
    expect(
      await axe(document.body.innerHTML, {
        rules: { region: { enabled: false } },
      }),
    ).toHaveNoViolations()
  })
})

// A radio named as a domain receiver in Settings (AIR's ADS-B source, COMMS's
// APRS decoder) is doing a job that retuning it from here would silently break,
// so it is listed for context but cannot be picked.
describe('SdrDeviceSelector — radios reserved by a domain', () => {
  function mountWithReservedAprsRadio() {
    const store = useSdrStore()
    store.setAprsRadioId(2)
    return mountSelector({
      radios: [makeRadio(), makeRadio({ id: 2, name: 'Attic', host: '10.0.0.6' })],
    })
  }

  it('says which domain reserved the radio, in place of its host', async () => {
    const wrapper = mountWithReservedAprsRadio()
    await wrapper.find('.base-select-menu').trigger('click')
    const reservedRow = menuItems()[2]!

    expect(reservedRow.textContent).toContain('RESERVED · APRS RECEIVER')
    expect(reservedRow.textContent).not.toContain('10.0.0.6')
  })

  it('padlocks the reserved row and marks it unavailable to assistive tech', async () => {
    const wrapper = mountWithReservedAprsRadio()
    await wrapper.find('.base-select-menu').trigger('click')
    const items = menuItems()

    expect(items[2]!.classList).toContain('base-select-menu-option--unavailable')
    expect(items[2]!.getAttribute('aria-disabled')).toBe('true')
    expect(items[2]!.querySelector('.sdr-device-option-lock')).not.toBeNull()
    // The free radio beside it is untouched.
    expect(items[1]!.getAttribute('aria-disabled')).toBe('false')
    expect(items[1]!.querySelector('.sdr-device-option-lock')).toBeNull()
  })

  it('ignores a click on a reserved row, leaving the menu open to pick another', async () => {
    const wrapper = mountWithReservedAprsRadio()
    await wrapper.find('.base-select-menu').trigger('click')
    menuItems()[2]!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('select')).toBeUndefined()
    expect(wrapper.find('.base-select-menu').attributes('aria-expanded')).toBe('true')
  })

  it('ignores the keyboard selecting a reserved row', async () => {
    const wrapper = mountWithReservedAprsRadio()
    const dropdown = wrapper.find('.base-select-menu')
    await dropdown.trigger('click')
    // 0 = placeholder, 1 = free radio, 2 = the reserved one.
    await dropdown.trigger('keydown', { key: 'ArrowDown' })
    await dropdown.trigger('keydown', { key: 'ArrowDown' })
    await dropdown.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('select')).toBeUndefined()
  })

  it('still lets a free radio be picked while another is reserved', async () => {
    const wrapper = mountWithReservedAprsRadio()
    await wrapper.find('.base-select-menu').trigger('click')
    menuItems()[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('select')![0]![0]).toMatchObject({ id: 1 })
  })
})

describe('SdrDeviceSelector — where each radio is', () => {
  const THIS_MACHINE = { id: 2, name: null, address: '127.0.0.1', is_local: true }
  const PI = { id: 1, name: 'RPi', address: '192.168.5.67', is_local: false }
  const RADIOS = [
    makeRadio({ id: 1, name: 'Nooelec', host: '192.168.5.67', sdr_manager_host_id: 1 }),
    makeRadio({ id: 2, name: 'RTLSDR V4', host: '127.0.0.1', sdr_manager_host_id: 2 }),
    makeRadio({ id: 3, name: 'Shed', host: '10.0.0.9', sdr_manager_host_id: null }),
  ]

  let withdrawHosts: (() => void) | null = null

  function hostsAnswer(listHosts: () => Promise<unknown[]>): void {
    const sites = provideFakeRadioSites()
    sites.listHosts.mockImplementation(listHosts as () => Promise<SdrManagerHost[]>)
    withdrawHosts = sites.withdraw
  }

  async function openedDetails(): Promise<string[]> {
    const wrapper = mountSelector({ radios: RADIOS })
    await wrapper.find('.base-select-menu').trigger('click')
    await flushPromises()
    return menuItems()
      .slice(1)
      .map((item) => item.querySelector('.base-select-menu-option-detail')!.textContent!)
  }

  afterEach(() => {
    withdrawHosts?.()
    withdrawHosts = null
  })

  function triggerText(wrapper: VueWrapper): string {
    return wrapper.find('.base-select-menu-text').text()
  }

  it('names the selected radio with its Sentinel before the menu is opened', async () => {
    hostsAnswer(() => Promise.resolve([PI, THIS_MACHINE]))
    const wrapper = mountSelector({ radios: RADIOS, label: 'Nooelec', selectedRadioId: 1 })
    await flushPromises()
    expect(triggerText(wrapper)).toBe('RPi — Nooelec')
  })

  it('renames the trigger when another radio is selected', async () => {
    hostsAnswer(() => Promise.resolve([PI, THIS_MACHINE]))
    const wrapper = mountSelector({ radios: RADIOS, label: 'Nooelec', selectedRadioId: 1 })
    await wrapper.setProps({ label: 'RTLSDR V4', selectedRadioId: 2 })
    await flushPromises()
    expect(triggerText(wrapper)).toBe('This machine — RTLSDR V4')
  })

  it.each([
    ['a radio added by IP and port', 'Shed', 3],
    ['the placeholder', '— select radio —', null],
  ])('shows %s without a Sentinel name', async (_case, label, selectedRadioId) => {
    hostsAnswer(() => Promise.resolve([PI, THIS_MACHINE]))
    const wrapper = mountSelector({ radios: RADIOS, label, selectedRadioId })
    await flushPromises()
    expect(triggerText(wrapper)).toBe(label)
  })

  it("names a host's radios by the host — This machine, not its loopback 127.0.0.1", async () => {
    hostsAnswer(() => Promise.resolve([PI, THIS_MACHINE]))
    expect(await openedDetails()).toEqual(['RPi', 'This machine', '10.0.0.9'])
  })

  it("names this machine's radios by the machine name, and follows a rename", async () => {
    hostsAnswer(() => Promise.resolve([PI, { ...THIS_MACHINE, name: 'Old label' }]))
    useAppStore().setMachineName('Home')
    const wrapper = mountSelector({ radios: RADIOS })
    await wrapper.find('.base-select-menu').trigger('click')
    await flushPromises()
    const details = () =>
      menuItems()
        .slice(1)
        .map((item) => item.querySelector('.base-select-menu-option-detail')!.textContent!)
    expect(details()).toEqual(['RPi', 'Home (This machine)', '10.0.0.9'])

    useAppStore().setMachineName('Shed')
    await flushPromises()
    expect(details()).toEqual(['RPi', 'Shed (This machine)', '10.0.0.9'])
  })

  it('shows addresses when SDR Manager is not deployed', async () => {
    expect(await openedDetails()).toEqual(['192.168.5.67', '127.0.0.1', '10.0.0.9'])
  })

  it('shows addresses when the host list cannot be read', async () => {
    hostsAnswer(() => Promise.reject(new Error('offline')))
    expect(await openedDetails()).toEqual(['192.168.5.67', '127.0.0.1', '10.0.0.9'])
  })

  it("shows a radio's address when its host is not in the list", async () => {
    hostsAnswer(() => Promise.resolve([PI]))
    expect(await openedDetails()).toEqual(['RPi', '127.0.0.1', '10.0.0.9'])
  })
})

describe('SdrDeviceSelector — radios whose device is unavailable', () => {
  const UNPLUGGED = makeRadio({
    id: 4,
    name: 'RTL-SDR V4',
    device_available: false,
    unavailable_reason: 'SDR IS UNPLUGGED',
  })

  async function openWith(radios: SdrRadio[]) {
    const wrapper = mountSelector({ radios, selectedRadioId: null })
    vi.spyOn(useSdrStore(), 'loadRadios').mockResolvedValue()
    await wrapper.find('.base-select-menu').trigger('click')
    await flushPromises()
    return wrapper
  }

  it('lists them greyed, with the reason in place of where they are', async () => {
    await openWith([makeRadio(), UNPLUGGED])
    const [, rooftop, unplugged] = menuItems()
    expect(unplugged!.classList).toContain('base-select-menu-option--unavailable')
    expect(unplugged!.getAttribute('aria-disabled')).toBe('true')
    expect(unplugged!.querySelector('.base-select-menu-option-detail')!.textContent).toBe(
      'SDR IS UNPLUGGED',
    )
    expect(rooftop!.getAttribute('aria-disabled')).toBe('false')
  })

  it('says it is unavailable even when the hub gives no reason', async () => {
    await openWith([makeRadio({ id: 5, device_available: false, unavailable_reason: '' })])
    expect(menuItems()[1]!.querySelector('.base-select-menu-option-detail')!.textContent).toBe(
      'Not available right now.',
    )
  })

  it('leaves the menu open on a click: there is nothing to connect to', async () => {
    const wrapper = await openWith([UNPLUGGED])
    menuItems()[1]!.click()
    await flushPromises()
    expect(wrapper.emitted('select')).toBeUndefined()
    expect(wrapper.find('.base-select-menu').attributes('aria-expanded')).toBe('true')
  })

  it('reads availability afresh each time the menu opens, and redraws the rows', async () => {
    const wrapper = mountSelector({
      radios: [makeRadio({ id: 6, name: 'Attic' })],
      selectedRadioId: null,
    })
    const store = useSdrStore()
    const load = vi.spyOn(store, 'loadRadios').mockImplementation(async () => {
      store.radios = [
        makeRadio({ id: 6, name: 'Attic', device_available: false, unavailable_reason: 'Gone.' }),
      ]
    })

    await wrapper.find('.base-select-menu').trigger('click')
    await flushPromises()

    expect(load).toHaveBeenCalledTimes(1)
    expect(menuItems()[1]!.querySelector('.base-select-menu-option-detail')!.textContent).toBe(
      'Gone.',
    )
  })
})
