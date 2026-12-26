import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import type { MeshApi } from '../api/meshApi'
import type { MeshSourceStatus, MeshStatus } from '../api/meshTypes'
import { useMeshLogStore } from '../stores/meshLogStore'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import { useMeshStore } from '../stores/meshStore'
import { deferred } from '../testing/deferred'
import {
  meshNode,
  meshPacket,
  meshPacketDetail,
  meshSource,
  routeStop,
  travelled,
} from '../testing/meshFixtures'
import MeshLiveLog from './MeshLiveLog.vue'

/**
 * The live log as a whole. What matters: it says why it is empty in terms the
 * operator can act on, a failed read can be tried again, and the window, the
 * pause and the two lists work from their buttons.
 */

function status(overrides: Partial<MeshStatus> = {}): MeshStatus {
  return {
    configured: false,
    configError: null,
    bluetoothPinEntry: 'sentinel',
    sources: [],
    ...overrides,
  }
}
const listening = (...sources: Partial<MeshSourceStatus>[]) =>
  status({ configured: true, sources: sources.map(meshSource) })

const LIVE = listening({})

async function mountLog(
  meshStatus: MeshStatus | null = LIVE,
  hashes: string[] = [],
  listPackets = vi.fn<MeshApi['listPackets']>(async () => ({
    packets: hashes.map((hash) =>
      meshPacket(hash, { receivedAt: Date.now(), route: travelled(routeStop('ab', [1, 2])) }),
    ),
    hasMore: false,
  })),
) {
  useMeshStore().streamState = 'live'
  const api = {
    listPackets,
    getPacket: async (hash: string) => meshPacketDetail(hash),
    listMessages: async () => [],
    getSending: async () => ({ loginSet: false, signedIn: false, scopes: [], radio: null }),
    sendMessage: vi.fn<MeshApi['sendMessage']>(),
    signInToSend: vi.fn<MeshApi['signInToSend']>(),
    setChannelScope: vi.fn<MeshApi['setChannelScope']>(),
    addScope: vi.fn<MeshApi['addScope']>(),
  }
  const log = mount(MeshLiveLog, {
    props: { api, status: meshStatus, ground: 'dark' },
    attachTo: document.body,
  })
  await flushPromises()
  const button = (name: string) =>
    log
      .findAll('button')
      .find((found) => (found.attributes('aria-label') ?? found.text()) === name)!
  return { log, button, listPackets, message: () => log.get('.mesh-live-log-message').text() }
}

describe('MeshLiveLog', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
  })

  it.each([
    ['before the first status', null, 'Checking the MeshCore sources…'],
    ['with no source', status(), 'No MeshCore source is set.'],
    [
      'with refused settings',
      status({ configError: 'bad' }),
      'The MeshCore settings can’t be used.',
    ],
    ['while it connects', listening({ state: 'connecting' }), 'Connecting…'],
    [
      'with a source it can’t reach',
      listening({ state: 'reconnecting', error: 'the host name was not found' }),
      'Can’t reach Shed: the host name was not found. Trying again.',
    ],
    [
      'with a source that gives no reason',
      listening({ state: 'reconnecting' }),
      'Can’t reach Shed: no answer. Trying again.',
    ],
    [
      'with one source up and another down',
      listening({ state: 'reconnecting' }, {}),
      'No packets heard in the last hour.',
    ],
  ])('says why it is empty %s', async (_label, meshStatus, expected) => {
    const { log, message } = await mountLog(meshStatus)
    expect(message()).toBe(expected)
    expect(log.get('.mesh-live-log-message').attributes('role')).toBe('status')
  })

  it('says so while it reads, and names the window or the filters that found nothing', async () => {
    const answer = deferred<{ packets: []; hasMore: false }>()
    const { button, message } = await mountLog(
      LIVE,
      [],
      vi.fn<MeshApi['listPackets']>().mockReturnValue(answer.promise),
    )
    expect(message()).toBe('Reading the packets…')
    answer.resolve({ packets: [], hasMore: false })
    await button('6 hours').trigger('click')
    await flushPromises()
    expect(message()).toBe('No packets heard in the last 6 hours.')
    useMeshLogStore().toggleKind('trace')
    await flushPromises()
    expect(message()).toBe('No packets match the filters.')
  })

  it('offers to try a failed read again', async () => {
    const listPackets = vi
      .fn<MeshApi['listPackets']>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue({
        packets: [meshPacket('aa', { receivedAt: Date.now() })],
        hasMore: false,
      })
    const { log, button, message } = await mountLog(LIVE, [], listPackets)
    expect(message()).toBe('The packets can’t be read.')
    await button('Try again').trigger('click')
    await flushPromises()
    expect(message()).toBe('')
    expect(button('Try again')).toBeUndefined()
    expect(log.findAll('.mesh-packet-list li')).toHaveLength(1)
  })

  it('chooses how far back to look', async () => {
    const { button, listPackets } = await mountLog()
    expect(button('1 hour').attributes('aria-pressed')).toBe('true')
    await button('24 hours').trigger('click')
    expect(button('24 hours').attributes('aria-pressed')).toBe('true')
    expect(button('1 hour').attributes('aria-pressed')).toBe('false')
    expect(listPackets).toHaveBeenCalledTimes(2)
  })

  it('pauses and resumes, counting what waits', async () => {
    const { button, message } = await mountLog(LIVE, ['aa'])
    await button('Pause').trigger('click')
    expect(message()).toBe('Paused.')
    useMeshStore().receivePacket(meshPacket('bb', { receivedAt: Date.now() }))
    await flushPromises()
    expect(message()).toBe('Paused. 1 new packet.')
    await button('Resume').trigger('click')
    expect(message()).toBe('')
    expect(button('Pause')).toBeDefined()
  })

  it('goes to the nodes, and back when one’s packets are wanted', async () => {
    useMeshStore().setNodes([meshNode('ab', { name: 'Hilltop' })])
    const { log, button } = await mountLog(LIVE, ['aa'])
    await button('Nodes').trigger('click')
    expect(button('Nodes').attributes('aria-pressed')).toBe('true')
    expect(log.find('.mesh-packet-list').exists()).toBe(false)
    await log.get('.mesh-node-list li button').trigger('click')
    await button('Passed on').trigger('click')
    expect(button('Packets').attributes('aria-pressed')).toBe('true')
    expect(useMeshLogStore().nodeFilters.via).toBe('ab')
    await button('Nodes').trigger('click')
    await button('Packets').trigger('click')
    expect(log.find('.mesh-packet-list').exists()).toBe(true)
  })

  it('goes to the messages', async () => {
    const { log, button } = await mountLog()
    await button('Messages').trigger('click')
    await flushPromises()
    expect(button('Messages').attributes('aria-pressed')).toBe('true')
    expect(log.find('.mesh-conversation-list').exists()).toBe(true)
  })

  it('searches each list from the top, and keeps each one’s search', async () => {
    useMeshStore().setNodes([meshNode('ab', { name: 'Hilltop' }), meshNode('cd', { name: 'Shed' })])
    const { log, button, message } = await mountLog(LIVE, ['aa'])
    const search = () => log.get<HTMLInputElement>('input[type="search"]')
    expect(log.get('section').element.firstElementChild!.contains(search().element)).toBe(true)
    expect(search().attributes('aria-label')).toBe('Search packets')
    await search().setValue('zebra')
    expect(message()).toBe('No packet matches the search.')
    expect(log.findAll('.mesh-packet-list li')).toHaveLength(0)
    await button('Nodes').trigger('click')
    expect(search().attributes('aria-label')).toBe('Search nodes')
    expect(search().element.value).toBe('')
    await search().setValue('hill')
    expect(log.findAll('.mesh-node-list li')).toHaveLength(1)
    await button('Packets').trigger('click')
    expect(search().element.value).toBe('zebra')
    await search().setValue('')
    expect(log.findAll('.mesh-packet-list li')).toHaveLength(1)
  })

  it('leaves a conversation open while the list is searched', async () => {
    const { log, button } = await mountLog()
    await button('Messages').trigger('click')
    await flushPromises()
    const search = log.get('input[type="search"]')
    expect(search.attributes('aria-label')).toBe('Search conversations')
    useMeshMessagesStore().openKey = 'channel:#test'
    await search.setValue('ali')
    expect(useMeshMessagesStore().openKey).toBe('channel:#test')
  })

  it('folds the choice of list away, and names it in the title', async () => {
    const { log, button } = await mountLog()
    const title = button('Mesh traffic (Packets)')
    const choices = log.get(`[id="${title.attributes('aria-controls')}"]`)
    expect(log.get('section').attributes('aria-label')).toBe('Mesh traffic')
    expect(title.text()).toBe('Mesh traffic (Packets)')
    expect(title.attributes('aria-expanded')).toBe('false')
    expect(choices.isVisible()).toBe(false)
    await title.trigger('click')
    expect(choices.isVisible()).toBe(true)
    await button('Nodes').trigger('click')
    expect(title.text()).toBe('Mesh traffic (Nodes)')
    expect(choices.isVisible()).toBe(true)
  })

  it('has no accessibility violations, listing packets or nodes', async () => {
    useMeshStore().setNodes([meshNode('ab')])
    const { log, button } = await mountLog(LIVE, ['aa'])
    await button('Packet filters').trigger('click')
    await log.get('.mesh-packet-list li button').trigger('click')
    await flushPromises()
    expect(await axe(log.element)).toHaveNoViolations()
    await button('Nodes').trigger('click')
    await log.get('.mesh-node-list li button').trigger('click')
    expect(await axe(log.element)).toHaveNoViolations()
  })
})
