import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import CommsMeshSendingControl from './CommsMeshSendingControl.vue'

/**
 * Settings › COMMS › MESH › Transmit, run whole against a fake backend. What
 * matters: sending is only on with a login, a change needs the current password, and a
 * mistake or refusal is told and keeps what was typed.
 */

const LOGIN_URL = '/api/comms/mesh/sending/login'

let loginSet: boolean
let readable: boolean
let refusal: Response | null
let saved: unknown[]
let wrapper: VueWrapper

async function fakeBackend(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (init?.method === 'PUT') {
    expect(String(input)).toBe(LOGIN_URL)
    const body = JSON.parse(init.body as string) as { newPassword: string }
    saved.push(body)
    if (refusal) return refusal
    loginSet = body.newPassword !== ''
    return new Response(null, { status: 204 })
  }
  return readable
    ? Response.json({ loginSet, signedIn: false, radio: null })
    : new Response('', { status: 503 })
}

beforeEach(() => {
  setActivePinia(createPinia())
  loginSet = true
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

async function fill(values: Record<string, string>): Promise<void> {
  for (const [caption, value] of Object.entries(values)) await field(caption).setValue(value)
}

it('turns sending on by choosing a username and password', async () => {
  loginSet = false
  await show()
  expect(state()).toContain('Transmit is off')
  expect(labels()).toEqual(['Username', 'Password'])
  expect(buttons()).toEqual(['TURN ON TRANSMIT'])
  await fill({ Username: 'barney', Password: '8 chars!' })
  await save()
  expect(saved).toEqual([{ currentPassword: '', username: 'barney', newPassword: '8 chars!' }])
  expect(state()).toContain('Transmit is on')
  expect(labels()).toEqual(['Current password', 'New username', 'New password'])
  expect(field('New username').element.value).toBe('')
  expect(field('New password').element.value).toBe('')
})

it.each([
  ['  ', 'long enough', 'Enter a username'],
  ['barney', '7 chars', 'Use at least 8 characters'],
])('refuses “%s” with “%s”', async (username, password, expected) => {
  await show()
  await fill({ 'Current password': 'x', 'New username': username, 'New password': password })
  await save()
  expect(wrapper.text()).toContain(expected)
  expect(saved).toEqual([])
})

it('changes the login, or turns sending off, with the current password only', async () => {
  await show()
  await fill({ 'New username': 'wilma', 'New password': 'new password' })
  await save()
  expect(wrapper.text()).toContain('Enter the current password')
  await turnOff()
  expect(saved).toEqual([])

  await fill({ 'Current password': 'old password' })
  await save()
  expect(wrapper.text()).not.toContain('Enter the current password')
  expect(field('Current password').element.value).toBe('')
  await fill({ 'Current password': 'new password', 'New username': 'ignored' })
  await turnOff()
  expect(saved).toEqual([
    { currentPassword: 'old password', username: 'wilma', newPassword: 'new password' },
    { currentPassword: 'new password', username: '', newPassword: '' },
  ])
  expect(state()).toContain('Transmit is off')
})

describe('a refusal', () => {
  it.each([
    [403, { detail: 'Not that one.' }, 'Not that one.', 'true'],
    [403, null, 'Wrong password.', 'true'],
    [429, { detail: 'Try again in 5 minutes.' }, 'Try again in 5 minutes.', undefined],
    [500, null, 'The login could not be saved.', undefined],
  ])('of %i with %o is shown, and keeps what was typed', async (status, body, text, invalid) => {
    refusal = Response.json(body, { status })
    await show()
    await fill({
      'Current password': 'wrong',
      'New username': 'wilma',
      'New password': 'new password',
    })
    await save()
    const alerts = wrapper.findAll('[role="alert"]').map((alert) => alert.text())
    expect(alerts.filter(Boolean)).toEqual([text])
    expect(field('Current password').attributes('aria-invalid')).toBe(invalid)
    expect(field('New username').element.value).toBe('wilma')
    expect(field('New password').element.value).toBe('new password')
    expect(wrapper.get('button').attributes()).not.toHaveProperty('disabled')
  })
})

it('says so when the login can’t be sent at all', async () => {
  await show()
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('offline')))
  await fill({ 'Current password': 'old password' })
  await turnOff()
  expect(wrapper.text()).toContain('The login could not be saved.')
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
  expect(state()).toContain('Transmit is on')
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
