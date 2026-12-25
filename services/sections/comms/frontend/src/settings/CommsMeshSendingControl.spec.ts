import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import CommsMeshSendingControl from './CommsMeshSendingControl.vue'

/**
 * Settings › COMMS › MESH › Sending, run whole against a fake backend. What
 * matters: sending is only on with a PIN, a change needs the current one, and a
 * mistake or refusal is told and keeps what was typed.
 */

const PIN_URL = '/api/comms/mesh/sending/pin'

let pinSet: boolean
let readable: boolean
let refusal: Response | null
let saved: unknown[]
let wrapper: VueWrapper

async function fakeBackend(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (init?.method === 'PUT') {
    expect(String(input)).toBe(PIN_URL)
    const body = JSON.parse(init.body as string) as { newPin: string }
    saved.push(body)
    if (refusal) return refusal
    pinSet = body.newPin !== ''
    return new Response(null, { status: 204 })
  }
  return readable
    ? Response.json({ pinSet, unlocked: false, radio: null })
    : new Response('', { status: 503 })
}

beforeEach(() => {
  setActivePinia(createPinia())
  pinSet = true
  readable = true
  refusal = null
  saved = []
  vi.stubGlobal('fetch', vi.fn(fakeBackend))
})
afterEach(() => {
  wrapper.unmount()
  vi.unstubAllGlobals()
})

async function show(): Promise<void> {
  useSettingsStore().open = true
  wrapper = mount(CommsMeshSendingControl, { attachTo: document.body })
  await flushPromises()
}
const labels = () => wrapper.findAll('label').map((label) => label.text())
const buttons = () => wrapper.findAll('button').map((found) => found.text())
const state = () => wrapper.get('[role="status"]').text()
function field(caption: string) {
  const label = wrapper.findAll('label').find((candidate) => candidate.text() === caption)!
  return wrapper.get<HTMLInputElement>(`[id="${label.attributes('for')}"]`)
}
async function save(): Promise<void> {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}
async function turnOff(): Promise<void> {
  await wrapper.findAll('button')[1]!.trigger('click')
  await flushPromises()
}

it('turns sending on by setting a PIN', async () => {
  pinSet = false
  await show()
  expect(state()).toContain('Sending is off')
  expect(labels()).toEqual(['Sending PIN'])
  expect(buttons()).toEqual(['TURN ON SENDING'])
  await field('Sending PIN').setValue('4821')
  await save()
  expect(saved).toEqual([{ currentPin: '', newPin: '4821' }])
  expect(state()).toContain('Sending is on')
  expect(labels()).toEqual(['Current PIN', 'New PIN'])
  expect(field('New PIN').element.value).toBe('')
})

it.each(['', '123', '1234567890123', '12a4'])('refuses “%s” as a PIN', async (newPin) => {
  await show()
  await field('Current PIN').setValue('4821')
  await field('New PIN').setValue(newPin)
  await save()
  expect(wrapper.text()).toContain('Use 4 to 12 digits')
  expect(saved).toEqual([])
})

it('changes the PIN, or turns sending off, with the current one only', async () => {
  await show()
  await field('New PIN').setValue('9999')
  await save()
  expect(wrapper.text()).toContain('Enter the current PIN')
  await turnOff()
  expect(saved).toEqual([])

  await field('Current PIN').setValue('4821')
  await save()
  expect(wrapper.text()).not.toContain('Enter the current PIN')
  expect(field('Current PIN').element.value).toBe('')
  await field('Current PIN').setValue('9999')
  await turnOff()
  expect(saved).toEqual([
    { currentPin: '4821', newPin: '9999' },
    { currentPin: '9999', newPin: '' },
  ])
  expect(state()).toContain('Sending is off')
})

describe('a refusal', () => {
  it.each([
    [403, { detail: 'That’s not the PIN.' }, 'That’s not the PIN.', 'true'],
    [403, null, 'Wrong PIN.', 'true'],
    [429, { detail: 'Try again in 5 minutes.' }, 'Try again in 5 minutes.', undefined],
    [500, null, 'The PIN could not be saved.', undefined],
  ])('of %i with %o is shown, and keeps what was typed', async (status, body, text, invalid) => {
    refusal = Response.json(body, { status })
    await show()
    await field('Current PIN').setValue('0000')
    await field('New PIN').setValue('9999')
    await save()
    const alerts = wrapper.findAll('[role="alert"]').map((alert) => alert.text())
    expect(alerts.filter(Boolean)).toEqual([text])
    expect(field('Current PIN').attributes('aria-invalid')).toBe(invalid)
    expect(field('New PIN').element.value).toBe('9999')
    expect(wrapper.get('button').attributes()).not.toHaveProperty('disabled')
  })
})

it('says so when the PIN can’t be sent at all', async () => {
  await show()
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('offline')))
  await field('Current PIN').setValue('4821')
  await turnOff()
  expect(wrapper.text()).toContain('The PIN could not be saved.')
})

it('offers nothing until the state is known, and reads it again on opening Settings', async () => {
  readable = false
  await show()
  expect(state()).toBe('Can’t be read just now.')
  expect(labels()).toEqual([])
  readable = true
  const settings = useSettingsStore()
  settings.open = false
  await flushPromises()
  expect(state()).toBe('Can’t be read just now.')
  settings.open = true
  await flushPromises()
  expect(state()).toContain('Sending is on')
})

it('says so while it reads', () => {
  useSettingsStore().open = true
  wrapper = mount(CommsMeshSendingControl)
  expect(state()).toBe('Checking…')
})

it('has no accessibility violations', async () => {
  await show()
  expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations()
})
