import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import type { MeshSourceStatus } from '@sentinel/meshcore/api/meshTypes'
import CommsMeshBrokersControl from './CommsMeshBrokersControl.vue'
import { newMeshBroker, type MeshBroker } from '../constants/meshBrokers'

/**
 * Settings › COMMS › MESH › MQTT Brokers, run whole against a fake backend.
 * What matters: nothing is saved before APPLY CHANGES; a mistake or a refusal
 * is shown and keeps the operator's edits; and a password is sent only to its
 * own write-only endpoint, never in the settings, and never shown again.
 */

const LAN: MeshBroker = { ...newMeshBroker([]), id: 'lan', host: '192.168.1.20', label: 'Shed' }
const EU: MeshBroker = {
  ...newMeshBroker([]),
  id: 'eu',
  host: 'mqtt.example',
  port: 443,
  transport: 'wss',
  username: 'me',
}

interface SentRequest {
  url: string
  body: unknown
}

/** What the fake backend holds, and what it was sent. */
let stored: unknown
let sources: MeshSourceStatus[]
let sent: SentRequest[]
let refuse: Record<string, Response>
let wrapper: VueWrapper

function source(brokerId: string, fields: Partial<MeshSourceStatus> = {}): MeshSourceStatus {
  return {
    id: `mqtt:${brokerId}`,
    kind: 'mqtt',
    label: brokerId,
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
  if (init?.method === 'PUT') {
    const body: unknown = JSON.parse(init.body as string)
    sent.push({ url, body })
    if (refuse[url]) return refuse[url]
    if (url.endsWith('/meshBrokers')) stored = (body as { value: unknown }).value
    return new Response(null, { status: 204 })
  }
  if (url === '/api/comms/mesh/status') {
    return Response.json({ configured: true, configError: null, sources })
  }
  return stored === undefined
    ? new Response('', { status: 500 })
    : Response.json({ meshBrokers: stored })
}

beforeEach(() => {
  setActivePinia(createPinia())
  stored = [LAN, EU]
  sources = [source('lan'), source('eu')]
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
  wrapper = mount(CommsMeshBrokersControl, { attachTo: document.body })
  await flushPromises()
}

const rows = () => wrapper.findAll('.sdr-device-item')
const press = (name: string) => button(name).trigger('click')

function button(name: string): DOMWrapper<HTMLButtonElement> {
  const found = wrapper
    .findAll<HTMLButtonElement>('button')
    .find((candidate) => (candidate.attributes('aria-label') ?? candidate.text()) === name)
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

function field(caption: string): DOMWrapper<HTMLInputElement> {
  const label = wrapper.findAll('label').find((candidate) => candidate.text() === caption)
  if (!label) throw new Error(`no field captioned ${caption}`)
  return wrapper.find<HTMLInputElement>(`[id="${label.attributes('for')}"]`)
}

const choose = (value: string) =>
  wrapper.get(`[role="radio"][data-value="${value}"]`).trigger('click')

/** Runs what APPLY CHANGES would. */
async function apply(): Promise<void> {
  const staged = wrapper.emitted<[() => Promise<void>]>('stage')
  if (!staged) throw new Error('nothing is staged')
  await staged.at(-1)![0]()
  await flushPromises()
}

const savedLists = () =>
  sent
    .filter((request) => request.url === '/api/settings/comms/meshBrokers')
    .map((request) => (request.body as { value: MeshBroker[] }).value)
const savedPasswords = () => sent.filter((request) => request.url.endsWith('/password'))

describe('the list', () => {
  it('shows each broker with its address and connection', async () => {
    sources = [
      source('lan'),
      source('eu', { state: 'reconnecting', error: 'the host name was not found' }),
    ]
    await show()
    expect(rows()).toHaveLength(2)
    expect(rows()[0]!.text()).toContain('Shed')
    expect(rows()[0]!.text()).toContain('192.168.1.20:1883')
    expect(rows()[0]!.text()).toContain('Connected. No packets yet')
    expect(rows()[0]!.find('.sdr-status-dot--connected').exists()).toBe(true)
    // No label: the address names it, once.
    expect(
      rows()[1]!
        .text()
        .match(/mqtt\.example:443/g),
    ).toHaveLength(1)
    expect(rows()[1]!.text()).toContain('the host name was not found')
    expect(rows()[1]!.find('.sdr-status-dot--disconnected').exists()).toBe(true)
  })

  it('says when there are none, and none is made up when settings can’t be read', async () => {
    stored = undefined
    await show()
    expect(wrapper.text()).toContain('No MQTT brokers yet.')
  })

  it('shows neither state for a broker with no status yet', async () => {
    sources = []
    await show()
    expect(wrapper.find('.sdr-status-dot--connected').exists()).toBe(false)
    expect(wrapper.find('.sdr-status-dot--disconnected').exists()).toBe(false)
    expect(wrapper.find('.mesh-broker-status').exists()).toBe(false)
  })

  it('offers no more brokers at the limit', async () => {
    stored = Array.from({ length: 8 }, (_, index) => ({ ...LAN, id: `b${index}` }))
    await show()
    expect(wrapper.text()).not.toContain('ADD AN MQTT BROKER')
  })
})

describe('adding', () => {
  it('opens a blank form at the host, and saves nothing until APPLY', async () => {
    stored = []
    await show()
    await press('+ ADD AN MQTT BROKER')
    expect(rows()[0]!.text()).toContain('New broker')
    expect(rows()[0]!.text()).toContain('NEW — APPLY TO SAVE')
    expect(document.activeElement).toBe(field('Host').element)

    await field('Host').setValue(' mqtt.example ')
    await field('Label').setValue('Europe')
    await field('Topic').setValue('meshcore/EU/#')
    await choose('off')
    expect(sent).toEqual([])

    await apply()
    expect(savedLists()).toEqual([
      [
        expect.objectContaining({
          host: 'mqtt.example',
          label: 'Europe',
          topic: 'meshcore/EU/#',
          enabled: false,
        }),
      ],
    ])
    expect(savedPasswords()).toEqual([])
    expect(wrapper.find('.mesh-broker-form').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('APPLY TO SAVE')
  })

  it('CANCEL drops a new broker altogether', async () => {
    await show()
    await press('+ ADD AN MQTT BROKER')
    await press('CANCEL')
    expect(rows()).toHaveLength(2)
  })

  it('removing one never saved leaves nothing to apply', async () => {
    await show()
    await press('+ ADD AN MQTT BROKER')
    await press('Remove New broker')
    await wrapper.getComponent({ name: 'BaseInlineConfirm' }).vm.$emit('confirm')
    await flushPromises()
    expect(rows()).toHaveLength(2)
    expect(wrapper.emitted('stage')).toBeUndefined()
    expect(wrapper.text()).not.toContain('removed')
  })
})

describe('editing', () => {
  it('marks what changed, and CANCEL puts it back', async () => {
    await show()
    await press('Edit Shed')
    await field('Port').setValue('1884')
    expect(rows()[0]!.text()).toContain('EDITED — APPLY TO SAVE')
    await press('CANCEL')
    expect(rows()[0]!.text()).toContain('192.168.1.20:1883')
    expect(wrapper.text()).not.toContain('APPLY TO SAVE')
    // The edit already staged now has nothing to save.
    await apply()
    expect(sent).toEqual([])
  })

  it('opens one form at a time, and closes it again', async () => {
    await show()
    await press('Edit Shed')
    await press('Edit mqtt.example:443')
    expect(wrapper.findAll('.mesh-broker-form')).toHaveLength(1)
    expect(button('Edit mqtt.example:443').attributes('aria-expanded')).toBe('true')
    await press('Edit mqtt.example:443')
    expect(wrapper.find('.mesh-broker-form').exists()).toBe(false)
  })

  it('CANCEL on one broker leaves another’s edits and open form', async () => {
    await show()
    await press('Edit Shed')
    await field('Label').setValue('Loft')
    await press('Edit mqtt.example:443')
    wrapper.findAllComponents({ name: 'MeshBrokerRow' })[0]!.vm.$emit('cancel')
    await flushPromises()
    expect(rows()[0]!.text()).toContain('Shed')
    expect(field('Host').element.value).toBe('mqtt.example')
  })

  it('moves to the new connection’s usual port, but keeps one the operator chose', async () => {
    await show()
    await press('Edit Shed')
    await choose('tls')
    expect(field('Port').element.value).toBe('8883')
    await field('Port').setValue('9999')
    await choose('wss')
    expect(field('Port').element.value).toBe('9999')
    await field('Path').setValue('/feed')
    await apply()
    expect(savedLists()[0]![0]).toMatchObject({
      transport: 'wss',
      port: 9999,
      websocketPath: '/feed',
    })
  })

  it('keeps every field when several change at once, as autofill does', async () => {
    await show()
    await press('Edit Shed')
    const host = field('Host').element
    const username = field('Username').element
    host.value = '10.0.0.9'
    username.value = 'observer'
    host.dispatchEvent(new Event('input'))
    username.dispatchEvent(new Event('input'))
    await flushPromises()
    await apply()
    expect(savedLists()[0]![0]).toMatchObject({ host: '10.0.0.9', username: 'observer' })
  })
})

describe('removing', () => {
  it('asks first, then waits for APPLY', async () => {
    await show()
    await press('Remove Shed')
    const confirm = () => wrapper.getComponent({ name: 'BaseInlineConfirm' })
    confirm().vm.$emit('cancel')
    await flushPromises()
    expect(rows()).toHaveLength(2)

    await press('Remove Shed')
    confirm().vm.$emit('confirm')
    await flushPromises()
    expect(rows()).toHaveLength(1)
    expect(wrapper.text()).toContain('1 broker removed — APPLY TO SAVE')
    expect(sent).toEqual([])

    await press('Remove mqtt.example:443')
    confirm().vm.$emit('confirm')
    await flushPromises()
    expect(wrapper.text()).toContain('2 brokers removed — APPLY TO SAVE')
    await apply()
    expect(savedLists()).toEqual([[]])
    expect(wrapper.text()).not.toContain('removed')
  })
})

describe('APPLY CHANGES', () => {
  it('stops at a mistake, opening the broker and explaining it, and saves nothing', async () => {
    await show()
    await press('Edit Shed')
    await field('Host').setValue('mqtt://broker')
    await press('Edit Shed')
    await expect(apply()).rejects.toThrow('A broker needs correcting')
    await flushPromises()
    expect(sent).toEqual([])
    expect(field('Host').attributes('aria-invalid')).toBe('true')
    expect(wrapper.text()).toContain('Only the host name or IP address')

    await field('Host').setValue('broker.example')
    await apply()
    expect(savedLists()).toHaveLength(1)
    await press('Edit Shed')
    expect(field('Host').attributes('aria-invalid')).toBeUndefined()
  })

  it('CANCEL clears the mistake it was about', async () => {
    await show()
    await press('Edit Shed')
    await field('Host').setValue('')
    await expect(apply()).rejects.toThrow()
    await flushPromises()
    await press('CANCEL')
    await press('Edit Shed')
    expect(field('Host').attributes('aria-invalid')).toBeUndefined()
  })

  it('shows a refusal and keeps the edits to try again', async () => {
    refuse['/api/settings/comms/meshBrokers'] = Response.json(
      { detail: 'meshBrokers 0.host: no' },
      { status: 400 },
    )
    await show()
    await press('Edit Shed')
    await field('Label').setValue('Loft')
    await expect(apply()).rejects.toThrow('meshBrokers 0.host: no')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('meshBrokers 0.host: no')
    expect(rows()[0]!.text()).toContain('EDITED — APPLY TO SAVE')

    refuse = {}
    await apply()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(rows()[0]!.text()).toContain('Loft')
  })
})

describe('passwords', () => {
  const PASSWORD_URL = '/api/comms/mesh/brokers/eu/password'

  it('are sent after the list, to their own endpoint only, then dropped from the page', async () => {
    await show()
    await press('Edit mqtt.example:443')
    await field('Password').setValue('hunter2')
    expect(rows()[1]!.text()).toContain('EDITED')
    await apply()
    expect(sent.map((request) => request.url)).toEqual([
      '/api/settings/comms/meshBrokers',
      PASSWORD_URL,
    ])
    expect(savedPasswords()[0]!.body).toEqual({ password: 'hunter2' })
    expect(JSON.stringify(savedLists())).not.toContain('hunter2')
    await press('Edit mqtt.example:443')
    expect(field('Password').element.value).toBe('')
    expect(field('Password').attributes('type')).toBe('password')
  })

  it('one that could not be saved is kept to try again', async () => {
    refuse[PASSWORD_URL] = new Response('', { status: 503 })
    await show()
    await press('Edit mqtt.example:443')
    await field('Password').setValue('hunter2')
    await expect(apply()).rejects.toThrow('503')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('503')
    refuse = {}
    await apply()
    expect(savedPasswords()).toHaveLength(2)
    expect(wrapper.text()).not.toContain('APPLY TO SAVE')
  })

  it('clearing the username forgets the saved password', async () => {
    await show()
    await press('Edit mqtt.example:443')
    await field('Password').setValue('typed then abandoned')
    await field('Username').setValue('')
    expect(field('Password').attributes('disabled')).toBeDefined()
    expect(field('Password').attributes('placeholder')).toBe('Needs a username')
    await apply()
    expect(savedPasswords()).toEqual([{ url: PASSWORD_URL, body: { password: '' } }])
  })

  it('says whether one is set, and asks again when the address changes', async () => {
    sources = [source('lan'), source('eu', { passwordSet: true })]
    await show()
    await press('Edit mqtt.example:443')
    expect(field('Password').attributes('placeholder')).toContain('Leave blank to keep it')
    await field('Host').setValue('other.example')
    expect(field('Password').attributes('placeholder')).toContain('Enter the password again')
  })

  it('is optional where none is set, with a warning on unencrypted connections only', async () => {
    await show()
    await press('Edit Shed')
    expect(wrapper.text()).not.toContain('isn’t encrypted')
    await field('Username').setValue('me')
    expect(field('Password').attributes('placeholder')).toBe('Optional')
    expect(wrapper.text()).toContain('TCP isn’t encrypted')
    await choose('tls')
    expect(wrapper.text()).not.toContain('isn’t encrypted')
  })
})

describe('staying in step with what is saved', () => {
  const settingsReloaded = async () => {
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
  }

  it('reads the list again when settings change elsewhere', async () => {
    await show()
    stored = [{ ...LAN, label: 'Edited in the file' }]
    await settingsReloaded()
    expect(rows()).toHaveLength(1)
    expect(wrapper.text()).toContain('Edited in the file')
  })

  it('but not over edits still waiting', async () => {
    await show()
    await press('Edit Shed')
    await field('Label').setValue('Mine')
    stored = []
    await settingsReloaded()
    expect(rows()).toHaveLength(2)
    expect(wrapper.text()).toContain('Mine')
  })

  it('drops edits when Settings is opened again, not when it closes', async () => {
    await show()
    await press('Edit Shed')
    await field('Label').setValue('Abandoned')
    const settingsStore = useSettingsStore()
    settingsStore.open = false
    await flushPromises()
    expect(wrapper.text()).toContain('Abandoned')
    settingsStore.open = true
    await flushPromises()
    expect(wrapper.text()).not.toContain('Abandoned')
    expect(wrapper.find('.mesh-broker-form').exists()).toBe(false)
  })
})

describe('accessibility', () => {
  it('has no violations, with a form open and its mistakes shown', async () => {
    await show()
    const rules = { rules: { region: { enabled: false } } }
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
    await press('Edit mqtt.example:443')
    await field('Host').setValue('')
    await expect(apply()).rejects.toThrow()
    await flushPromises()
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
  })
})
