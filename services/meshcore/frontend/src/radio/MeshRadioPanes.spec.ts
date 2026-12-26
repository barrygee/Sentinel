import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { MeshApiError, type MeshApi } from '../api/meshApi'
import type { MeshSending } from '../api/meshTypes'
import { deferred } from '../testing/deferred'
import { meshSending } from '../testing/meshFixtures'
import MeshScopes from './MeshScopes.vue'

/**
 * The panes of the radio's settings, run whole against a fake API. What matters: only a
 * signed-in browser is offered a change, a failure says why and keeps what was typed, and
 * the keyboard is never left on something that has gone.
 */

const NOT_SIGNED_IN = new MeshApiError(403, 'x', 'Sign in to transmit.')

let sending: MeshSending
let wrapper: VueWrapper
const getSending = vi.fn<MeshApi['getSending']>()
const signInToSend = vi.fn<MeshApi['signInToSend']>()
const addScope = vi.fn<MeshApi['addScope']>()
const removeScope = vi.fn<MeshApi['removeScope']>()
const setChannelScope = vi.fn<MeshApi['setChannelScope']>()
const setDefaultScope = vi.fn<MeshApi['setDefaultScope']>()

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
  setDefaultScope.mockReset()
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
    setDefaultScope,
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

describe('the pane', () => {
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

  it('has no accessibility violations, and is named by its heading', async () => {
    await show(MeshScopes)
    expect(await axe(wrapper.element)).toHaveNoViolations()
    const titleId = wrapper.get('section').attributes('aria-labelledby')
    expect(wrapper.get(`[id="${titleId}"]`).text()).toBe('SCOPES')
  })
})

describe('MeshScopes', () => {
  const rows = () => wrapper.findAll('.mesh-scopes-list > li').map((row) => row.text())

  it('lists the scopes with the channels that use them, each with a way to remove it', async () => {
    sending = withRadio({
      channels: [
        { index: 1, name: '#test', scope: 'northeast' },
        { index: 2, name: '#walks', scope: 'northeast' },
        { index: 3, name: 'Public', scope: '' },
      ],
    })
    await show(MeshScopes)
    expect(rows()[0]).toContain('northeastUsed by #test, #walks')
    expect(rows()[1]).toContain('yorkshireNot used by a channel')
    expect(buttonNames()).toContain('Remove scope yorkshire')
    expect(buttonNames()).toContain('Remove scope northeast')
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
    expect(rows()[1]).toContain('yorkshireUsed by Public')
  })

  it.each([
    ['no radio', () => meshSending({ radio: null })],
    ['no channels', () => withRadio({ channels: [] })],
  ])('asks for the radio when there are no channels to set: %s', async (_case, read) => {
    sending = read()
    await show(MeshScopes)
    expect(wrapper.text()).toContain('Connect the companion radio')
    expect(wrapper.find('.mesh-scopes-channels').exists()).toBe(false)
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

  it('one a channel uses is kept, and says which channel to change first', async () => {
    const reason = '#test uses this scope. Choose another for it first.'
    removeScope.mockRejectedValueOnce(new MeshApiError(409, 'x', reason))
    await show(MeshScopes)
    await press('Remove scope yorkshire')
    await press('Confirm remove scope yorkshire')
    expect(alert()).toBe(reason)
    expect(rows()).toHaveLength(2)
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

  describe('the radio’s own setting', () => {
    const menu = () => wrapper.get('[aria-label="The radio’s default scope"]')
    async function choose(label: string): Promise<void> {
      await menu().trigger('click')
      const listId = menu().attributes('aria-controls')
      const option = wrapper
        .findAll(`[id="${listId}"] [role="option"]`)
        .find((found) => found.text() === label)!
      await option.trigger('mousedown')
      await flushPromises()
    }

    it('is shown, and set on the radio', async () => {
      sending = withRadio({ defaultScope: 'kent' })
      setDefaultScope.mockImplementation(async (scope) => {
        sending = withRadio({ defaultScope: scope })
      })
      await show(MeshScopes)
      // Set in the MeshCore app, so it isn't in Sentinel's list.
      expect(menu().text()).toBe('kent')
      await choose('yorkshire')
      expect(setDefaultScope).toHaveBeenCalledExactlyOnceWith('yorkshire')
      expect(menu().text()).toBe('yorkshire')
      await choose('None')
      expect(setDefaultScope).toHaveBeenLastCalledWith('')
      expect(menu().text()).toBe('None')
    })

    it('is not offered when the firmware has none', async () => {
      sending = withRadio({ defaultScope: null })
      await show(MeshScopes)
      expect(wrapper.text()).toContain('firmware has no scope of its own')
      expect(wrapper.find('[aria-label="The radio’s default scope"]').exists()).toBe(false)
    })
  })
})
