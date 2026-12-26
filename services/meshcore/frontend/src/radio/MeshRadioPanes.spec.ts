import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { MeshApiError, type MeshApi } from '../api/meshApi'
import type { MeshSending } from '../api/meshTypes'
import { MESH_MESSAGES_POLL_MS } from '../composables/useMeshMessages'
import { deferred } from '../testing/deferred'
import { meshSending } from '../testing/meshFixtures'
import MeshRadioLocation from './MeshRadioLocation.vue'
import MeshScopes from './MeshScopes.vue'

/**
 * The panes of the radio's settings, run whole against a fake API. What matters: only a
 * signed-in browser is offered a change, a failure says why and keeps what was typed, and
 * the keyboard is never left on something that has gone.
 */

const NOT_SIGNED_IN = new MeshApiError(403, 'x', 'Sign in to transmit.')
const PLACE = { latitude: 54.978312, longitude: -1.617812 }

let sending: MeshSending
let wrapper: VueWrapper
const getSending = vi.fn<MeshApi['getSending']>()
const signInToSend = vi.fn<MeshApi['signInToSend']>()
const addScope = vi.fn<MeshApi['addScope']>()
const removeScope = vi.fn<MeshApi['removeScope']>()
const setChannelScope = vi.fn<MeshApi['setChannelScope']>()
const setRadioLocation = vi.fn<MeshApi['setRadioLocation']>()

beforeEach(() => {
  setActivePinia(createPinia())
  sending = meshSending()
  getSending.mockReset().mockImplementation(async () => sending)
  signInToSend.mockReset().mockImplementation(async () => {
    sending = { ...sending, signedIn: true }
  })
  addScope.mockReset().mockImplementation(async (name) => {
    sending = { ...sending, scopes: [...sending.scopes, name] }
  })
  removeScope.mockReset().mockImplementation(async (name) => {
    sending = { ...sending, scopes: sending.scopes.filter((scope) => scope !== name) }
  })
  setChannelScope.mockReset().mockImplementation(async (index, _name, scope) => {
    const channels = sending.radio!.channels.map((channel) =>
      channel.index === index ? { ...channel, scope } : channel,
    )
    sending = withRadio({ channels })
  })
  setRadioLocation.mockReset().mockImplementation(async (location) => {
    sending = withRadio({ location })
  })
})
afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
})

const withRadio = (fields: Partial<NonNullable<MeshSending['radio']>>): MeshSending => ({
  ...sending,
  radio: { ...sending.radio!, ...fields },
})

async function show(pane: Component): Promise<void> {
  const listMessages: MeshApi['listMessages'] = async () => []
  const api = {
    listMessages,
    getSending,
    signInToSend,
    addScope,
    removeScope,
    setChannelScope,
    setRadioLocation,
  }
  wrapper = mount(pane, { props: { api }, attachTo: document.body })
  await flushPromises()
}

const buttonNames = () =>
  wrapper.findAll('button').map((found) => found.attributes('aria-label') ?? found.text())
function button(name: string) {
  const index = buttonNames().indexOf(name)
  if (index < 0) throw new Error(`no button named ${name}`)
  return wrapper.findAll('button')[index]!
}
async function press(name: string): Promise<void> {
  await button(name).trigger('click')
  await flushPromises()
}
const isDisabled = (name: string) => 'disabled' in button(name).attributes()
function field(caption: string) {
  const label = wrapper.findAll('label').find((candidate) => candidate.text() === caption)!
  return wrapper.get<HTMLInputElement>(`[id="${label.attributes('for')}"]`)
}
async function submit(): Promise<void> {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}
async function signIn(): Promise<void> {
  await field('Username').setValue('barney')
  await field('Password').setValue('long enough')
  await submit()
}
const alert = () => wrapper.get('[role="alert"]').text()
const hasAlert = () => wrapper.findAll('[role="alert"]').some((found) => found.text() !== '')

describe('either pane', () => {
  it.each([
    ['Transmit is off', { loginSet: false }],
    ['', {}],
  ])('explains why nothing can be changed: “%s”', async (reason, fields) => {
    sending = meshSending(fields)
    await show(MeshScopes)
    expect(wrapper.find('form').exists()).toBe(reason === '')
    if (reason) expect(wrapper.get('[role="status"]').text()).toContain(reason)
  })

  it('says that it is reading, or that it can’t', async () => {
    const answer = deferred<MeshSending>()
    getSending.mockReturnValueOnce(answer.promise)
    await show(MeshScopes)
    expect(wrapper.get('[role="status"]').text()).toBe('Reading the radio’s settings…')
    answer.reject(new Error('down'))
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe('The radio’s settings can’t be read.')
  })

  it('asks for the login first, then moves the keyboard to its heading', async () => {
    sending = meshSending({ signedIn: false })
    await show(MeshScopes)
    expect(buttonNames()).not.toContain('Add')
    await signIn()
    expect(signInToSend).toHaveBeenCalledExactlyOnceWith('barney', 'long enough')
    expect(buttonNames()).toContain('Add')
    expect(document.activeElement).toBe(wrapper.get('h2').element)
  })

  it.each([
    ['SCOPES', MeshScopes],
    ['RADIO LOCATION', MeshRadioLocation],
  ])('%s has no accessibility violations, and is named by its heading', async (heading, pane) => {
    await show(pane)
    expect(await axe(wrapper.element)).toHaveNoViolations()
    const titleId = wrapper.get('section').attributes('aria-labelledby')
    expect(wrapper.get(`[id="${titleId}"]`).text()).toBe(heading)
  })
})

describe('MeshScopes', () => {
  const rows = () => wrapper.findAll('.mesh-scopes-list > li').map((row) => row.text())

  it('lists the scopes with the channels that use them, and removes only unused ones', async () => {
    sending = withRadio({
      channels: [
        { index: 1, name: '#test', scope: 'northeast' },
        { index: 2, name: '#walks', scope: 'northeast' },
        { index: 3, name: 'Public', scope: '' },
      ],
    })
    await show(MeshScopes)
    expect(rows()[0]).toBe('northeastUsed by #test, #walks')
    expect(rows()[1]).toContain('yorkshireNot used by a channel')
    expect(buttonNames()).toContain('Remove scope yorkshire')
    expect(buttonNames()).not.toContain('Remove scope northeast')
  })

  it('lists them without a radio, and says when there are none', async () => {
    sending = meshSending({ radio: null })
    await show(MeshScopes)
    expect(rows()).toHaveLength(2)
    wrapper.unmount()
    sending = meshSending({ scopes: [] })
    await show(MeshScopes)
    expect(rows()).toEqual([])
    expect(wrapper.text()).toContain('No scopes yet.')
  })

  it('sets the scope of each of the radio’s channels, listed by name', async () => {
    sending = withRadio({
      channels: [
        { index: 0, name: 'Public', scope: '' },
        { index: 1, name: '#test', scope: 'northeast' },
      ],
    })
    await show(MeshScopes)
    const channels = () => wrapper.findAll('.mesh-scopes-channels > li')
    const chosen = () => channels().map((row) => row.get('[role="combobox"]').text())
    expect(channels().map((row) => row.get('span').text())).toEqual(['Public', '#test'])
    expect(chosen()).toEqual(['The radio’s own setting', 'northeast'])
    await channels()[0]!.get('[role="combobox"]').trigger('click')
    const option = channels()[0]!
      .findAll('[role="option"]')
      .find((found) => found.text() === 'yorkshire')!
    await option.trigger('mousedown')
    await flushPromises()
    expect(setChannelScope).toHaveBeenCalledExactlyOnceWith(0, 'Public', 'yorkshire')
    expect(chosen()).toEqual(['yorkshire', 'northeast'])
    expect(rows()[1]).toBe('yorkshireUsed by Public')
  })

  it.each([
    ['no radio', () => meshSending({ radio: null })],
    ['no channels', () => withRadio({ channels: [] })],
  ])('asks for the radio when there are no channels to set: %s', async (_case, read) => {
    sending = read()
    await show(MeshScopes)
    expect(wrapper.text()).toContain('Connect the companion radio')
    expect(wrapper.find('[role="combobox"]').exists()).toBe(false)
  })

  it('adds one, and is ready for the next', async () => {
    await show(MeshScopes)
    expect(isDisabled('Add')).toBe(true)
    await field('New scope').setValue('  ')
    expect(isDisabled('Add')).toBe(true)
    await submit()
    expect(addScope).not.toHaveBeenCalled()
    await field('New scope').setValue('wales')
    await submit()
    expect(addScope).toHaveBeenCalledExactlyOnceWith('wales')
    expect(rows()).toHaveLength(3)
    expect(field('New scope').element.value).toBe('')
  })

  it('makes one change at a time', async () => {
    const answer = deferred<void>()
    addScope.mockReturnValueOnce(answer.promise)
    await show(MeshScopes)
    await field('New scope').setValue('wales')
    await submit()
    expect(isDisabled('Add')).toBe(true)
    await submit()
    await press('Remove scope yorkshire')
    await press('Confirm remove scope yorkshire')
    expect(addScope).toHaveBeenCalledTimes(1)
    expect(removeScope).not.toHaveBeenCalled()
    answer.resolve()
    await flushPromises()
    await field('New scope').setValue('kent')
    expect(isDisabled('Add')).toBe(false)
  })

  it('removes one, and leaves the keyboard on the field', async () => {
    await show(MeshScopes)
    await press('Remove scope yorkshire')
    expect(removeScope).not.toHaveBeenCalled()
    await press('Confirm remove scope yorkshire')
    expect(removeScope).toHaveBeenCalledExactlyOnceWith('yorkshire')
    expect(rows()).toHaveLength(1)
    expect(document.activeElement).toBe(field('New scope').element)
  })

  it.each([
    [new MeshApiError(409, 'x', 'Use letters.'), 'Use letters.'],
    [new MeshApiError(500, 'x'), 'The scope could not be added.'],
    [
      new MeshApiError(404, 'x', 'Not Found'),
      'Sentinel was updated but is still running the old version. Restart it, then try again.',
    ],
    [new TypeError('offline'), 'The scope could not be added.'],
  ])('a failure to add keeps the name and says why: %s', async (failure, expected) => {
    addScope.mockRejectedValueOnce(failure)
    await show(MeshScopes)
    await field('New scope').setValue('wales')
    await submit()
    expect(alert()).toBe(expected)
    expect(field('New scope').element.value).toBe('wales')
    await submit()
    expect(hasAlert()).toBe(false)
  })

  it('a failure to remove says why and keeps the row', async () => {
    removeScope.mockRejectedValueOnce(new TypeError('offline'))
    await show(MeshScopes)
    await press('Remove scope yorkshire')
    await press('Confirm remove scope yorkshire')
    expect(alert()).toBe('The scope could not be removed.')
    expect(rows()).toHaveLength(2)
  })

  it('asks to sign in again when the password was changed elsewhere', async () => {
    addScope.mockImplementationOnce(async () => {
      sending = { ...sending, signedIn: false }
      throw NOT_SIGNED_IN
    })
    await show(MeshScopes)
    await field('New scope').setValue('wales')
    await submit()
    expect(buttonNames()).toEqual(['Sign in'])
  })
})

describe('MeshRadioLocation', () => {
  const values = () => [field('Latitude').element.value, field('Longitude').element.value]
  async function enter(latitude: string, longitude: string): Promise<void> {
    await field('Latitude').setValue(latitude)
    await field('Longitude').setValue(longitude)
  }
  const outcome = () => wrapper.get('[role="status"]').text()

  it('needs a radio', async () => {
    sending = meshSending({ radio: null })
    await show(MeshRadioLocation)
    expect(wrapper.text()).toContain('The companion radio isn’t connected.')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it.each([
    [true, 'It includes its location'],
    [false, 'It is set not to share its location'],
  ])('says whether others can see it (%s)', async (sharesLocation, expected) => {
    sending = withRadio({ sharesLocation })
    await show(MeshRadioLocation)
    expect(wrapper.text()).toContain(expected)
  })

  it('saves a first location, and shows it as the radio’s', async () => {
    await show(MeshRadioLocation)
    expect(values()).toEqual(['', ''])
    expect(buttonNames()).toEqual(['Save'])
    expect(isDisabled('Save')).toBe(true)
    await enter(' 54.978312', '-1.617812')
    await submit()
    expect(setRadioLocation).toHaveBeenCalledExactlyOnceWith(PLACE)
    expect(outcome()).toBe('Saved on the radio.')
    expect(values()).toEqual(['54.978312', '-1.617812'])
    expect(buttonNames()).toEqual(['Save', 'Remove location'])
  })

  it('removes it', async () => {
    sending = withRadio({ location: PLACE })
    await show(MeshRadioLocation)
    await press('Remove location')
    expect(setRadioLocation).toHaveBeenCalledExactlyOnceWith(null)
    expect(outcome()).toBe('Removed from the radio.')
    expect(values()).toEqual(['', ''])
  })

  it.each([
    ['91', '0', 'Enter a number from -90 to 90.'],
    ['0', '181', 'Enter a number from -180 to 180.'],
    ['north', '0', 'Enter a number from -90 to 90.'],
  ])('refuses %s, %s', async (latitude, longitude, reason) => {
    await show(MeshRadioLocation)
    await enter(latitude, longitude)
    expect(wrapper.text()).toContain(reason)
    expect(isDisabled('Save')).toBe(true)
    await submit()
    expect(setRadioLocation).not.toHaveBeenCalled()
  })

  it('needs both numbers', async () => {
    await show(MeshRadioLocation)
    await enter('54', ' ')
    expect(isDisabled('Save')).toBe(true)
    expect(wrapper.text()).not.toContain('Enter a number')
  })

  it('leaves what is being typed when it reads the radio again', async () => {
    vi.useFakeTimers()
    sending = withRadio({ location: PLACE })
    await show(MeshRadioLocation)
    await enter('10', '20')
    sending = withRadio({ location: { ...PLACE } })
    const readsBefore = getSending.mock.calls.length
    await vi.advanceTimersByTimeAsync(MESH_MESSAGES_POLL_MS)
    expect(getSending.mock.calls.length).toBe(readsBefore + 1)
    expect(values()).toEqual(['10', '20'])
  })

  it.each([
    [new MeshApiError(502, 'x', 'The radio refused it.'), 'The radio refused it.'],
    [new TypeError('offline'), 'The location could not be saved.'],
  ])('a failure says why and keeps the numbers: %s', async (failure, expected) => {
    setRadioLocation.mockRejectedValueOnce(failure)
    await show(MeshRadioLocation)
    await enter('10', '20')
    await submit()
    expect(alert()).toBe(expected)
    expect(outcome()).toBe('')
    expect(values()).toEqual(['10', '20'])
  })
})
