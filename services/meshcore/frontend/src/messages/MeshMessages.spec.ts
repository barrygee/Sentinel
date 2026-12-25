import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { MeshApiError, type MeshApi } from '../api/meshApi'
import type { MeshMessage, MeshSending } from '../api/meshTypes'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import { deferred } from '../testing/deferred'
import { ALICE_KEY, meshMessage, meshSending } from '../testing/meshFixtures'
import MeshMessages from './MeshMessages.vue'

/**
 * The messages screen, run whole against a fake API. What matters: a message
 * goes to the conversation on show, exactly once and only when it can; signing in
 * is asked for once; a failure says why and keeps what was written; and the keyboard
 * is never left on something that has gone.
 */

let messages: MeshMessage[]
let sending: MeshSending
let wrapper: VueWrapper
const sendMessage = vi.fn<MeshApi['sendMessage']>()
const signInToSend = vi.fn<MeshApi['signInToSend']>()
const setChannelScope = vi.fn<MeshApi['setChannelScope']>()
const listMessages = vi.fn<MeshApi['listMessages']>()

beforeEach(() => {
  setActivePinia(createPinia())
  messages = [meshMessage(1)]
  sending = meshSending()
  sendMessage.mockReset().mockImplementation(async () => meshMessage(50))
  signInToSend.mockReset().mockImplementation(async () => {
    sending = { ...sending, signedIn: true }
  })
  setChannelScope.mockReset()
  listMessages.mockReset().mockImplementation(async () => messages)
})
afterEach(() => {
  wrapper.unmount()
})

async function show(): Promise<void> {
  const api = {
    listMessages,
    getSending: async () => sending,
    sendMessage,
    signInToSend,
    setChannelScope,
  }
  wrapper = mount(MeshMessages, { props: { api, searchText: '' }, attachTo: document.body })
  await flushPromises()
}

function button(name: string) {
  const found = wrapper
    .findAll('button')
    .find((candidate) => (candidate.attributes('aria-label') ?? candidate.text()).startsWith(name))
  if (!found) throw new Error(`no button named ${name}`)
  return found
}
async function press(name: string): Promise<void> {
  await button(name).trigger('click')
  await flushPromises()
}
function field(caption: string) {
  const label = wrapper.findAll('label').find((candidate) => candidate.text() === caption)
  if (!label) throw new Error(`no field captioned ${caption}`)
  return wrapper.get<HTMLInputElement>(`[id="${label.attributes('for')}"]`)
}
const hasField = (caption: string) =>
  wrapper.findAll('label').some((candidate) => candidate.text() === caption)
const rows = () => wrapper.findAll('.mesh-conversation-row').map((row) => row.text())
const note = () => wrapper.get('[role="status"]').text()
async function submit(): Promise<void> {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}
async function openAndWrite(conversation: string, text: string): Promise<void> {
  await show()
  await press(conversation)
  await field('Message').setValue(text)
}

describe('the list', () => {
  it('shows each conversation’s latest message, and who wrote it where that isn’t plain', async () => {
    const alice = { channelName: null, peerPublicKey: ALICE_KEY, senderName: 'Alice' }
    messages = [meshMessage(2, { text: 'latest' }), meshMessage(1)]
    await show()
    expect(rows()).toEqual(['#testChannelBob: latest', 'AliceDirectNo messages yet'])
    messages = [meshMessage(4, { ...alice, text: 'hi' }), meshMessage(3, { senderName: null })]
    wrapper.unmount()
    await show()
    expect(rows()).toEqual(['AliceDirecthi', '#testChannelmessage 3'])
    messages = [meshMessage(5, { ...alice, direction: 'out', text: 'yo' })]
    wrapper.unmount()
    await show()
    expect(rows()[0]).toBe('AliceDirectYou: yo')
  })

  it('finds a conversation, and says when none match', async () => {
    await show()
    expect(note()).toBe('')
    await wrapper.setProps({ searchText: ' ALI ' })
    expect(rows()).toEqual(['AliceDirectNo messages yet'])
    await wrapper.setProps({ searchText: 'zebra' })
    expect(rows()).toEqual([])
    expect(note()).toBe('No channel or contact matches.')
  })

  it('says why it is empty', async () => {
    const answer = deferred<MeshMessage[]>()
    listMessages.mockReturnValueOnce(answer.promise)
    sending = meshSending({ radio: null })
    await show()
    expect(note()).toBe('Reading the messages…')
    answer.resolve([])
    await flushPromises()
    expect(note()).toBe('No messages yet.')
    wrapper.unmount()
    setActivePinia(createPinia())
    listMessages.mockRejectedValueOnce(new Error('down'))
    await show()
    expect(note()).toBe('The messages can’t be read.')
  })

  it('shows a long list a hundred at a time', async () => {
    const contacts = Array.from({ length: 150 }, (_, index) => ({
      publicKey: String(index).padStart(64, '0'),
      name: `Contact ${index}`,
    }))
    sending = meshSending({ radio: { ...meshSending().radio!, contacts } })
    await show()
    expect(rows()).toHaveLength(100)
    await press('Show more')
    expect(rows()).toHaveLength(151)
    expect(wrapper.text()).not.toContain('Show more')
  })
})

describe('a conversation', () => {
  it('opens on its name and goes back to its row, for the keyboard', async () => {
    await show()
    await press('Alice')
    expect(document.activeElement?.textContent.trim()).toBe('Alice')
    expect(wrapper.get('[role="log"]').text()).toBe('No messages yet.')
    await press('Back')
    expect(document.activeElement?.textContent).toContain('Alice')
    expect(document.activeElement?.tagName).toBe('BUTTON')
  })

  it('goes back harmlessly when its row has gone', async () => {
    await show()
    await press('#test')
    sending = meshSending({ radio: null })
    messages = [meshMessage(9, { channelName: 'Other' })]
    const store = useMeshMessagesStore()
    const closing = press('Back')
    store.messages = messages
    store.sending = sending
    await closing
    expect(rows()).toEqual(['OtherChannelBob: message 9'])
    await press('Other')
    const closingTheLast = press('Back')
    store.messages = []
    await closingTheLast
    expect(note()).toBe('No messages yet.')
  })

  it('shows who wrote each message and what became of ours', async () => {
    messages = [
      meshMessage(3, { direction: 'out', status: 'sent', text: 'hello' }),
      meshMessage(2, { senderName: null }),
      meshMessage(1),
    ]
    await show()
    await press('#test')
    const entries = wrapper.findAll('[role="log"] li').map((entry) => entry.text())
    expect(entries[0]).toMatch(/^Bob.*message 1$/)
    expect(entries[1]).toMatch(/^Unknown sender.*message 2$/)
    expect(entries[2]).toMatch(/^You.*helloTransmitted$/)
  })

  it.each([
    ['at the end, follows', 380, 500],
    ['further up, leaves', 100, 100],
  ])('for a reader %s a new message', async (_label, scrollTop, expected) => {
    await show()
    await press('#test')
    const log = wrapper.get('[role="log"]').element
    Object.defineProperties(log, { scrollHeight: { value: 500 }, clientHeight: { value: 100 } })
    log.scrollTop = scrollTop
    useMeshMessagesStore().messages = [meshMessage(2), meshMessage(1)]
    await nextTick()
    await nextTick()
    expect(log.scrollTop).toBe(expected)
  })
})

describe('a channel’s scope', () => {
  const choice = () => wrapper.get('[role="combobox"]')
  async function choose(label: string): Promise<void> {
    const option = wrapper.findAll('[role="option"]').find((found) => found.text() === label)!
    await option.trigger('mousedown')
    await flushPromises()
  }

  it('is chosen from the list, for that channel, and shown', async () => {
    setChannelScope.mockImplementationOnce(async (index, name, scope) => {
      const channels = [{ index, name, scope }]
      sending = meshSending({ radio: { ...meshSending().radio!, channels } })
    })
    await show()
    await press('#test')
    expect(choice().attributes('aria-label')).toBe('Scope of #test')
    expect(choice().text()).toBe('The radio’s own setting')
    const labels = wrapper.findAll('[role="option"]').map((option) => option.text())
    expect(labels).toEqual(['The radio’s own setting', 'northeast', 'yorkshire'])
    await choose('northeast')
    expect(setChannelScope).toHaveBeenCalledExactlyOnceWith(1, '#test', 'northeast')
    expect(choice().text()).toBe('northeast')
  })

  it('stays as it was when it can’t be saved, and says so', async () => {
    setChannelScope.mockRejectedValueOnce(new TypeError('offline'))
    await show()
    await press('#test')
    await choose('northeast')
    expect(wrapper.get('[role="alert"]').text()).toBe('The scope could not be saved.')
    expect(choice().text()).toBe('The radio’s own setting')
  })

  it.each<[string, string, Partial<MeshSending>]>([
    ['a contact', 'Alice', {}],
    ['a browser that hasn’t signed in', '#test', { signedIn: false }],
    ['a channel the radio doesn’t have', '#test', { radio: null }],
  ])('is not offered for %s', async (_label, conversation, fields) => {
    sending = meshSending(fields)
    await show()
    await press(conversation)
    expect(wrapper.find('[role="combobox"]').exists()).toBe(false)
  })
})

describe('writing', () => {
  it.each<[string, Partial<MeshSending>, string]>([
    ['sending is off', { loginSet: false }, 'Transmit is off.'],
    ['no radio is connected', { radio: null }, 'isn’t connected'],
    [
      'the radio has no such channel',
      { radio: { ...meshSending().radio!, channels: [] } },
      'This channel isn’t set up',
    ],
  ])('is not offered when %s, and says so', async (_label, fields, reason) => {
    sending = meshSending(fields)
    await show()
    await press('#test')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.get('.mesh-composer-obstacle').text()).toContain(reason)
  })

  it('is not offered to a node outside the radio’s contacts, or before the radio is known', async () => {
    messages = [meshMessage(1, { channelName: null, peerPublicKey: 'ee'.repeat(32) })]
    await show()
    await press('Bob')
    expect(wrapper.get('.mesh-composer-obstacle').text()).toContain(
      'isn’t in the companion radio’s',
    )
    useMeshMessagesStore().sending = null
    await nextTick()
    expect(wrapper.get('.mesh-composer-obstacle').text()).toContain('Checking')
  })

  it('sends to the conversation on show, once, and shows the result', async () => {
    const answer = deferred<MeshMessage>()
    sendMessage.mockReturnValueOnce(answer.promise)
    await openAndWrite('Alice', '  hello ')
    await submit()
    await submit()
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith({ contactKey: ALICE_KEY }, 'hello')
    expect(button('Transmitting…').attributes()).toHaveProperty('disabled')
    messages = [
      meshMessage(2, {
        channelName: null,
        peerPublicKey: ALICE_KEY,
        direction: 'out',
        status: 'acked',
        text: 'hello',
      }),
    ]
    answer.resolve(messages[0]!)
    await flushPromises()
    expect(wrapper.get('[role="log"]').text()).toMatch(/helloDelivered$/)
    expect(field('Message').element.value).toBe('')
  })

  it('keeps what was typed while a message was going', async () => {
    const answer = deferred<MeshMessage>()
    sendMessage.mockReturnValueOnce(answer.promise)
    await openAndWrite('#test', 'first')
    await submit()
    await field('Message').setValue('second')
    answer.resolve(meshMessage(2))
    await flushPromises()
    expect(field('Message').element.value).toBe('second')
    expect(sendMessage).toHaveBeenCalledWith({ channelIndex: 1, channelName: '#test' }, 'first')
  })

  it.each([
    ['#test', 20, '. Everyone on this channel can read it'],
    ['Alice', 30, ''],
  ])('counts the bytes that fit in %s', async (conversation, limit, warning) => {
    await openAndWrite(conversation, 'é'.repeat(limit / 2))
    const count = wrapper.get('.mesh-composer-note')
    expect(count.text()).toBe(`${limit} of ${limit} bytes${warning}`)
    expect(field('Message').attributes('aria-describedby')).toContain(count.attributes('id'))
    expect(button('Transmit').attributes()).not.toHaveProperty('disabled')
    await field('Message').setValue(`${'é'.repeat(limit / 2)}x`)
    expect(wrapper.text()).toContain('Too long for one message')
    await submit()
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('does not send spaces', async () => {
    await openAndWrite('Alice', '   ')
    expect(button('Transmit').attributes()).toHaveProperty('disabled')
    await submit()
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it.each([
    [
      'the API’s reason',
      new MeshApiError(502, 'x', 'The radio refused it.'),
      'The radio refused it.',
    ],
    [
      'something when there is none',
      new MeshApiError(500, 'x'),
      'The message could not be transmitted.',
    ],
    ['something when offline', new TypeError('offline'), 'The message could not be transmitted.'],
  ])('a failure gives %s and keeps the text', async (_label, failure, expected) => {
    sendMessage.mockRejectedValueOnce(failure)
    await openAndWrite('Alice', 'hello')
    const readsBefore = listMessages.mock.calls.length
    await submit()
    expect(wrapper.get('[role="alert"]').text()).toBe(expected)
    expect(field('Message').element.value).toBe('hello')
    // It may have been sent all the same, so the list is read again.
    expect(listMessages.mock.calls.length).toBe(readsBefore + 1)
    await submit()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})

describe('signing in', () => {
  async function signIn(password: string): Promise<void> {
    await field('Username').setValue('barney')
    await field('Password').setValue(password)
    await submit()
  }

  it('is asked for once, then gives way to writing', async () => {
    sending = meshSending({ signedIn: false })
    await show()
    await press('Alice')
    expect(hasField('Message')).toBe(false)
    await signIn('long enough')
    expect(signInToSend).toHaveBeenCalledExactlyOnceWith('barney', 'long enough')
    expect(document.activeElement).toBe(field('Message').element)
    await press('Back')
    await press('#test')
    expect(hasField('Password')).toBe(false)
  })

  it.each([
    ['', 'long enough'],
    ['  ', 'long enough'],
    ['barney', ''],
  ])('needs both a username and a password, not “%s” and “%s”', async (username, password) => {
    sending = meshSending({ signedIn: false })
    await show()
    await press('Alice')
    await field('Username').setValue(username)
    await field('Password').setValue(password)
    expect(button('Sign in').attributes()).toHaveProperty('disabled')
    await submit()
    expect(signInToSend).not.toHaveBeenCalled()
  })

  it.each([
    [new MeshApiError(403, 'x', 'Wrong username or password.'), 'Wrong username or password.'],
    [new TypeError('offline'), 'Sentinel could not check them.'],
  ])('keeps the username, and asks for the password again, after %s', async (failure, expected) => {
    const answer = deferred<void>()
    signInToSend.mockReturnValueOnce(answer.promise)
    sending = meshSending({ signedIn: false })
    await show()
    await press('Alice')
    await signIn('wrong')
    expect(button('Checking…').attributes()).toHaveProperty('disabled')
    answer.reject(failure)
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe(expected)
    expect(field('Username').element.value).toBe('barney')
    expect(field('Password').element.value).toBe('')
    expect(document.activeElement).toBe(field('Password').element)
  })

  it('is asked for again when the password was changed elsewhere, keeping the text', async () => {
    sendMessage.mockImplementationOnce(async () => {
      sending = meshSending({ signedIn: false })
      // The reading that follows fails, so the refusal alone has to be enough.
      listMessages.mockRejectedValueOnce(new Error('down'))
      throw new MeshApiError(403, 'x', 'Sign in to transmit.')
    })
    await openAndWrite('Alice', 'hello')
    await submit()
    await signIn('new password')
    expect(field('Message').element.value).toBe('hello')
  })
})

it('has no accessibility violations, listing, reading or signing in', async () => {
  await show()
  expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations()
  await press('#test')
  expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations()
  useMeshMessagesStore().sending = meshSending({ signedIn: false })
  await nextTick()
  expect(hasField('Password')).toBe(true)
  expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations()
})
