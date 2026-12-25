import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import type { MeshSourceStatus, MeshStatus } from '@sentinel/meshcore/api/meshTypes'
import CommsMeshCompanionControl from './CommsMeshCompanionControl.vue'

/**
 * Settings › COMMS › MESH › Companion Radio, run whole against a fake backend.
 * What matters: a radio is found and chosen by scanning, or why not is said;
 * nothing is saved before APPLY CHANGES; a mistake or refusal keeps the edits;
 * and the PIN goes only to its own write-only endpoint.
 */

const SETTING_URL = '/api/settings/comms/meshCompanion'
const PIN_URL = '/api/comms/mesh/companion/pin'
const SHED = { address: 'AA:BB', name: 'Shed', rssi: -58 }
const NAMELESS = { address: 'CC:DD', name: '', rssi: -83 }
const SAVED = { transport: 'ble', bleAddress: 'AA:BB', bleName: 'Shed' }

interface SentRequest {
  url: string
  body: unknown
}

let stored: unknown
let settingsReadable: boolean
let status: MeshStatus | null
let scan: () => Promise<Response>
let sent: SentRequest[]
let refuse: Record<string, Response>
let wrapper: VueWrapper

function companionSource(fields: Partial<MeshSourceStatus> = {}): MeshSourceStatus {
  return {
    id: 'companion',
    kind: 'companion',
    label: 'Companion',
    state: 'live',
    error: null,
    packets: 0,
    lastPacketAt: null,
    nextAttemptAt: null,
    passwordSet: false,
    ...fields,
  }
}

async function fakeBackend(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input)
  if (init?.method === 'POST') return scan()
  if (init?.method === 'PUT') {
    const body: unknown = JSON.parse(init.body as string)
    sent.push({ url, body })
    if (refuse[url]) return refuse[url]
    if (url === SETTING_URL) stored = (body as { value: unknown }).value
    return new Response(null, { status: 204 })
  }
  if (url === '/api/comms/mesh/status') {
    return status ? Response.json(status) : new Response('', { status: 503 })
  }
  return settingsReadable
    ? Response.json({ meshCompanion: stored })
    : new Response('', { status: 500 })
}

beforeEach(() => {
  setActivePinia(createPinia())
  stored = null
  settingsReadable = true
  status = { configured: true, configError: null, bluetoothPinEntry: 'sentinel', sources: [] }
  scan = async () => Response.json({ radios: [SHED, NAMELESS] })
  sent = []
  refuse = {}
  vi.stubGlobal('fetch', vi.fn(fakeBackend))
})
afterEach(() => {
  wrapper.unmount()
  vi.unstubAllGlobals()
})

async function show(): Promise<void> {
  useSettingsStore().open = true
  wrapper = mount(CommsMeshCompanionControl, { attachTo: document.body })
  await flushPromises()
}

async function press(name: string): Promise<void> {
  const found = wrapper
    .findAll<HTMLButtonElement>('button')
    .find((candidate) => (candidate.attributes('aria-label') ?? candidate.text()) === name)
  if (!found) throw new Error(`no button named ${name}`)
  await found.trigger('click')
  await flushPromises()
}

function field(caption: string): DOMWrapper<HTMLInputElement> {
  const label = wrapper.findAll('label').find((candidate) => candidate.text() === caption)
  if (!label) throw new Error(`no field captioned ${caption}`)
  return wrapper.find<HTMLInputElement>(`[id="${label.attributes('for')}"]`)
}

const hasField = (caption: string) =>
  wrapper.findAll('label').some((candidate) => candidate.text() === caption)
const choose = (value: string) =>
  wrapper.get(`[role="radio"][data-value="${value}"]`).trigger('click')
const radios = () => wrapper.findAll('.mesh-radio-option')
const scanMessage = () => wrapper.get('.mesh-radio-message').text()

/** Runs what APPLY CHANGES would. */
async function apply(): Promise<void> {
  const staged = wrapper.emitted<[() => Promise<void>]>('stage')
  if (!staged) throw new Error('nothing is staged')
  await staged.at(-1)![0]()
  await flushPromises()
}

/** Answers the row's "remove?" question. */
async function answerRemoval(answer: 'confirm' | 'cancel'): Promise<void> {
  wrapper.getComponent({ name: 'BaseInlineConfirm' }).vm.$emit(answer)
  await flushPromises()
}

describe('adding a radio over Bluetooth', () => {
  it('scans, marks the one chosen, and saves it on APPLY only', async () => {
    await show()
    expect(wrapper.text()).toContain('No companion radio yet.')
    await press('+ ADD A COMPANION RADIO')
    expect(wrapper.text()).toContain('New radio')
    expect(wrapper.text()).toContain('None chosen yet')
    expect(document.activeElement?.textContent.trim()).toBe('SCAN')

    await press('SCAN')
    expect(radios().map((radio) => radio.text())).toEqual(['Shed-58 dBm', 'CC:DD-83 dBm'])
    await radios()[0]!.trigger('click')
    expect(radios().map((radio) => radio.attributes('aria-pressed'))).toEqual(['true', 'false'])
    expect(wrapper.text()).toContain('Chosen: Shed')
    expect(sent).toEqual([])

    await apply()
    expect(sent).toEqual([
      { url: SETTING_URL, body: { value: expect.objectContaining({ ...SAVED, enabled: true }) } },
    ])
    expect(wrapper.find('.mesh-companion-form').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('ADD A COMPANION RADIO')
  })

  it('names a radio without a name by its address', async () => {
    await show()
    await press('+ ADD A COMPANION RADIO')
    await press('SCAN')
    await radios()[1]!.trigger('click')
    expect(wrapper.text()).toContain('Chosen: CC:DD')
  })

  it('says it is looking, and can’t be asked twice', async () => {
    let finish = (_response: Response): void => {}
    scan = () => new Promise((resolve) => (finish = resolve))
    await show()
    await press('+ ADD A COMPANION RADIO')
    await press('SCAN')
    expect(scanMessage()).toContain('Looking for radios')
    expect(wrapper.get('.mesh-radio-picker button').attributes('disabled')).toBeDefined()
    finish(Response.json({ radios: [] }))
    await flushPromises()
    expect(scanMessage()).toContain('No radio found')
    expect(wrapper.get('.mesh-radio-picker button').attributes('disabled')).toBeUndefined()
  })

  it.each<[string, () => Promise<Response>, string]>([
    [
      'the reason given',
      async () => Response.json({ detail: 'Bluetooth is off' }, { status: 503 }),
      'Could not scan: Bluetooth is off.',
    ],
    [
      'that Sentinel gave none',
      async () => new Response('', { status: 502 }),
      'Could not scan: Sentinel did not answer.',
    ],
    [
      'that Sentinel can’t be reached',
      async () => Promise.reject(new TypeError('Failed to fetch')),
      'Could not scan: Sentinel did not answer.',
    ],
  ])('a failed scan says %s and drops the old list', async (_label, failure, message) => {
    await show()
    await press('+ ADD A COMPANION RADIO')
    await press('SCAN')
    scan = failure
    await press('SCAN')
    expect(scanMessage()).toBe(message)
    expect(radios()).toHaveLength(0)
  })

  it('CANCEL drops a new radio, and removing one never saved stages nothing', async () => {
    await show()
    await press('+ ADD A COMPANION RADIO')
    await press('CANCEL')
    expect(wrapper.text()).toContain('No companion radio yet.')
    await press('+ ADD A COMPANION RADIO')
    await press('Remove New radio')
    await answerRemoval('confirm')
    expect(wrapper.text()).toContain('No companion radio yet.')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })
})

describe('the other connections', () => {
  it('saves a USB device', async () => {
    await show()
    await press('+ ADD A COMPANION RADIO')
    await choose('serial')
    await field('Device').setValue(' /dev/ttyUSB0 ')
    await apply()
    expect(sent[0]!.body).toMatchObject({
      value: { transport: 'serial', serialDevice: '/dev/ttyUSB0', bleAddress: null },
    })
  })

  it('saves a network address, with its messages left and the radio off', async () => {
    await show()
    await press('+ ADD A COMPANION RADIO')
    await choose('tcp')
    await field('Host').setValue('mesh.lan')
    await field('Port').setValue('5001')
    await choose('leave')
    await choose('off')
    await apply()
    expect(sent[0]!.body).toMatchObject({
      value: {
        transport: 'tcp',
        tcpHost: 'mesh.lan',
        tcpPort: 5001,
        readMessages: false,
        enabled: false,
      },
    })
  })
})

describe('the saved radio', () => {
  beforeEach(() => {
    stored = SAVED
  })

  it.each([
    ['live', '.sdr-status-dot--connected'],
    ['reconnecting', '.sdr-status-dot--disconnected'],
  ] as const)('shows its connection when %s', async (state, dot) => {
    status!.sources = [companionSource({ state, error: 'out of range' })]
    await show()
    expect(wrapper.text()).toContain('Shed')
    expect(wrapper.find(dot).exists()).toBe(true)
  })

  it('shows no state before one is known', async () => {
    status = null
    await show()
    expect(wrapper.find('.sdr-status-dot--connected').exists()).toBe(false)
    expect(wrapper.find('.sdr-status-dot--disconnected').exists()).toBe(false)
    await press('Edit Shed')
    expect(hasField('PIN')).toBe(true)
  })

  it('marks edits, and CANCEL puts them back', async () => {
    await show()
    await press('Edit Shed')
    await choose('off')
    expect(wrapper.text()).toContain('EDITED — APPLY TO SAVE')
    await press('CANCEL')
    expect(wrapper.text()).not.toContain('APPLY TO SAVE')
    await apply()
    expect(sent).toEqual([])
  })

  it('asks before removing, then waits for APPLY', async () => {
    await show()
    await press('Remove Shed')
    await answerRemoval('cancel')
    expect(wrapper.text()).toContain('Shed')
    await press('Remove Shed')
    await answerRemoval('confirm')
    expect(wrapper.text()).toContain('Radio removed — APPLY TO SAVE')
    expect(sent).toEqual([])
    await apply()
    expect(sent).toEqual([{ url: SETTING_URL, body: { value: null } }])
    expect(wrapper.text()).toContain('No companion radio yet.')
  })
})

describe('the PIN', () => {
  beforeEach(() => {
    stored = SAVED
  })

  it('is sent after the setting, to its own endpoint only, then dropped from the page', async () => {
    await show()
    await press('Edit Shed')
    expect(field('PIN').attributes('type')).toBe('password')
    await field('PIN').setValue('123456 ')
    await apply()
    expect(sent.map((request) => request.url)).toEqual([SETTING_URL, PIN_URL])
    expect(sent[1]!.body).toEqual({ pin: '123456' })
    expect(JSON.stringify(sent[0])).not.toContain('123456')
    await press('Edit Shed')
    expect(field('PIN').element.value).toBe('')
  })

  it('says when one is set, until another radio is chosen', async () => {
    status!.sources = [companionSource({ passwordSet: true })]
    await show()
    await press('Edit Shed')
    expect(field('PIN').attributes('placeholder')).toContain('Leave blank to keep it')
    await press('SCAN')
    await radios()[1]!.trigger('click')
    expect(field('PIN').attributes('placeholder')).toBe('The radio’s PIN')
  })

  it('typed before moving off Bluetooth is not sent', async () => {
    await show()
    await press('Edit Shed')
    await field('PIN').setValue('123456')
    await choose('serial')
    await field('Device').setValue('/dev/ttyUSB0')
    await apply()
    expect(sent.map((request) => request.url)).toEqual([SETTING_URL])
  })

  it('is left to macOS where only the system may ask', async () => {
    status!.bluetoothPinEntry = 'system'
    await show()
    await press('Edit Shed')
    expect(hasField('PIN')).toBe(false)
    expect(wrapper.text()).toContain('macOS asks for the radio’s PIN')
  })

  it('that could not be saved is kept to try again', async () => {
    refuse[PIN_URL] = new Response('', { status: 503 })
    await show()
    await press('Edit Shed')
    await field('PIN').setValue('123456')
    await expect(apply()).rejects.toThrow('503')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('503')
    refuse = {}
    await apply()
    expect(sent.filter((request) => request.url === PIN_URL)).toHaveLength(2)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})

describe('APPLY CHANGES', () => {
  it('stops at a mistake, opening the form and explaining it, and saves nothing', async () => {
    await show()
    await press('+ ADD A COMPANION RADIO')
    await choose('tcp')
    await press('Edit New radio')
    expect(wrapper.find('.mesh-companion-form').exists()).toBe(false)
    await expect(apply()).rejects.toThrow('needs correcting')
    await flushPromises()
    expect(sent).toEqual([])
    expect(field('Host').attributes('aria-invalid')).toBe('true')
  })

  it('shows a refusal and keeps the edits', async () => {
    refuse[SETTING_URL] = Response.json({ detail: 'meshCompanion: no' }, { status: 400 })
    await show()
    await press('+ ADD A COMPANION RADIO')
    await press('SCAN')
    await radios()[0]!.trigger('click')
    await expect(apply()).rejects.toThrow('meshCompanion: no')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('meshCompanion: no')
    expect(wrapper.text()).toContain('Chosen: Shed')
  })
})

describe('staying in step with what is saved', () => {
  const settingsReloaded = async () => {
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
  }

  beforeEach(() => {
    stored = SAVED
  })

  it('reads the radio again when settings change elsewhere, but not over waiting edits', async () => {
    await show()
    stored = { ...SAVED, bleName: 'Loft' }
    await settingsReloaded()
    expect(wrapper.text()).toContain('Loft')
    await press('Edit Loft')
    await choose('off')
    stored = SAVED
    await settingsReloaded()
    expect(wrapper.text()).toContain('Loft')
  })

  it('keeps what it shows when the settings can’t be read', async () => {
    await show()
    settingsReadable = false
    await settingsReloaded()
    expect(wrapper.text()).toContain('Shed')
  })

  it('drops edits when Settings is opened again, not when it closes', async () => {
    await show()
    await press('Edit Shed')
    await choose('off')
    const settingsStore = useSettingsStore()
    settingsStore.open = false
    await flushPromises()
    expect(wrapper.text()).toContain('EDITED')
    settingsStore.open = true
    await flushPromises()
    expect(wrapper.text()).not.toContain('EDITED')
  })
})

describe('accessibility', () => {
  it('has no violations, empty, with radios listed, and with mistakes shown', async () => {
    const rules = { rules: { region: { enabled: false } } }
    await show()
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
    await press('+ ADD A COMPANION RADIO')
    await press('SCAN')
    await field('PIN').setValue('12')
    await expect(apply()).rejects.toThrow()
    await flushPromises()
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
  })
})
