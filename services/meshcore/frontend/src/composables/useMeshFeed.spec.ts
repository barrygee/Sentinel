import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { effectScope, nextTick, ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { openMeshLiveStream, type MeshLiveStreamHandlers } from '../api/meshLiveStream'
import type { MeshNode } from '../api/meshTypes'
import { MESH_ACTIVE_WINDOW_MS, MESH_RATE_WINDOW_MS, useMeshStore } from '../stores/meshStore'
import { HEARD_AT, meshLink, meshNode, meshPacket } from '../testing/meshFixtures'
import { MESH_REFRESH_MS, MESH_TICK_MS, useMeshFeed } from './useMeshFeed'

/**
 * What keeps the mesh store live. What matters: it listens only while wanted,
 * reads everything again on every connection, loses no node announced while a
 * list is on its way, and ignores answers that arrive after it stopped.
 */

vi.mock('../api/meshLiveStream', () => ({ openMeshLiveStream: vi.fn() }))

const close = vi.fn()
let handlers: MeshLiveStreamHandlers

function fakeApi() {
  return {
    baseUrl: '/api/mesh',
    getStatus: vi.fn<MeshApi['getStatus']>(),
    saveBrokerPassword: vi.fn<MeshApi['saveBrokerPassword']>(),
    scanForRadios: vi.fn<MeshApi['scanForRadios']>(),
    saveRadioPin: vi.fn<MeshApi['saveRadioPin']>(),
    getPacket: vi.fn<MeshApi['getPacket']>(),
    listMessages: vi.fn<MeshApi['listMessages']>(),
    getSending: vi.fn<MeshApi['getSending']>(),
    saveSendingLogin: vi.fn<MeshApi['saveSendingLogin']>(),
    sendMessage: vi.fn<MeshApi['sendMessage']>(),
    signInToSend: vi.fn<MeshApi['signInToSend']>(),
    addScope: vi.fn<MeshApi['addScope']>(),
    removeScope: vi.fn<MeshApi['removeScope']>(),
    listRadios: vi.fn<MeshApi['listRadios']>(),
    forgetRadio: vi.fn<MeshApi['forgetRadio']>(),
    setDefaultScope: vi.fn<MeshApi['setDefaultScope']>(),
    setChannelScope: vi.fn<MeshApi['setChannelScope']>(),
    setRadioLocation: vi.fn<MeshApi['setRadioLocation']>(),
    listNodes: vi.fn<MeshApi['listNodes']>(async () => [meshNode('a')]),
    listLinks: vi.fn<MeshApi['listLinks']>(async () => [meshLink('a', 'b', 1)]),
    listPackets: vi.fn<MeshApi['listPackets']>(async () => ({
      packets: [meshPacket('aa')],
      hasMore: false,
    })),
  }
}

function runFeed(initiallyActive = true) {
  const api = fakeApi()
  const active = ref(initiallyActive)
  const scope = effectScope()
  scope.run(() => useMeshFeed(api, active))
  return { api, active, scope, store: useMeshStore() }
}

describe('useMeshFeed', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: HEARD_AT })
    setActivePinia(createPinia())
    close.mockClear()
    vi.mocked(openMeshLiveStream).mockReset()
    vi.mocked(openMeshLiveStream).mockImplementation((_baseUrl, given) => {
      handlers = given
      return { close }
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does nothing while not wanted', async () => {
    const { api } = runFeed(false)
    await vi.advanceTimersByTimeAsync(MESH_REFRESH_MS)
    expect(openMeshLiveStream).not.toHaveBeenCalled()
    expect(api.listNodes).not.toHaveBeenCalled()
  })

  it('reads the nodes, a day’s links and the recent packets on every connection', async () => {
    const { api, store } = runFeed()
    expect(vi.mocked(openMeshLiveStream).mock.calls[0]![0]).toBe('/api/mesh')
    expect(api.listNodes).not.toHaveBeenCalled()

    handlers.onConnected()
    await flushPromises()
    expect(store.nodeCount).toBe(1)
    expect(store.links).toEqual([meshLink('a', 'b', 1)])
    expect(store.packetsPerMinute).toBe(1 / 5)
    expect(api.listLinks).toHaveBeenCalledWith({ since: HEARD_AT - MESH_ACTIVE_WINDOW_MS })
    expect(api.listPackets).toHaveBeenCalledWith({
      since: HEARD_AT - MESH_RATE_WINDOW_MS,
      limit: 500,
    })

    handlers.onConnected()
    expect(api.listNodes).toHaveBeenCalledTimes(2)
    expect(api.listPackets).toHaveBeenCalledTimes(2)
  })

  it('reads only the links since opening when kept traffic is hidden, at once', async () => {
    const { api, active, store } = runFeed()
    store.retainedShown = false
    await nextTick()
    expect(api.listLinks).toHaveBeenCalledExactlyOnceWith({ since: HEARD_AT })
    active.value = false
    await nextTick()
    store.retainedShown = true
    await nextTick()
    expect(api.listLinks).toHaveBeenCalledOnce()
  })

  it('takes in live packets, live nodes and the stream’s state', () => {
    const { store } = runFeed()
    const heard = vi.fn()
    store.onLivePacket(heard)
    handlers.onPacket(meshPacket('aa'))
    handlers.onNode(meshNode('n1'))
    handlers.onStateChange!('live')
    expect(heard).toHaveBeenCalledExactlyOnceWith(meshPacket('aa'))
    expect([...store.nodes.keys()]).toEqual(['n1'])
    expect(store.streamState).toBe('live')
  })

  it('reads the nodes and links again on a beat, and moves the counts on', async () => {
    const { api, store } = runFeed()
    await vi.advanceTimersByTimeAsync(MESH_TICK_MS)
    expect(store.now).toBe(HEARD_AT + MESH_TICK_MS)
    expect(api.listNodes).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(MESH_REFRESH_MS - MESH_TICK_MS)
    expect(api.listNodes).toHaveBeenCalledOnce()
    expect(api.listLinks).toHaveBeenCalledOnce()
    expect(api.listPackets).not.toHaveBeenCalled()
  })

  it('keeps a node announced while an older list was on its way', async () => {
    const { api, store } = runFeed()
    let answer!: (nodes: MeshNode[]) => void
    api.listNodes.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    handlers.onConnected()
    handlers.onNode(meshNode('new'))
    answer([meshNode('a')])
    await flushPromises()
    expect([...store.nodes.keys()]).toEqual(['a', 'new'])

    // The next list is read after the announcement, so it alone decides.
    handlers.onConnected()
    await flushPromises()
    expect([...store.nodes.keys()]).toEqual(['a'])
  })

  it('keeps what is known when the reads fail', async () => {
    const { api, store } = runFeed()
    handlers.onConnected()
    await flushPromises()
    const offline = new Error('offline')
    api.listNodes.mockRejectedValueOnce(offline)
    api.listLinks.mockRejectedValueOnce(offline)
    api.listPackets.mockRejectedValueOnce(offline)
    handlers.onConnected()
    await flushPromises()
    expect(store.nodeCount).toBe(1)
    expect(store.links).toHaveLength(1)
    expect(store.packetsPerMinute).toBe(1 / 5)
  })

  it('stops when no longer wanted, and ignores the answers still on their way', async () => {
    const { api, active, store } = runFeed()
    // Answers held back until after the feed has stopped.
    let release!: () => void
    const released = new Promise<void>((resolve) => (release = resolve))
    api.listNodes.mockImplementationOnce(() => released.then(() => [meshNode('a')]))
    api.listLinks.mockImplementationOnce(() => released.then(() => [meshLink('a', 'b', 1)]))
    api.listPackets.mockImplementationOnce(() =>
      released.then(() => ({ packets: [meshPacket('aa')], hasMore: false })),
    )
    handlers.onStateChange!('live')
    handlers.onConnected()
    active.value = false
    await nextTick()
    release()
    await flushPromises()
    expect(close).toHaveBeenCalledOnce()
    expect(store.streamState).toBeNull()
    expect(store.nodeCount).toBe(0)
    expect(store.links).toEqual([])
    expect(store.packetsPerMinute).toBeNull()

    api.listNodes.mockClear()
    await vi.advanceTimersByTimeAsync(MESH_REFRESH_MS)
    expect(api.listNodes).not.toHaveBeenCalled()
    expect(store.now).toBe(HEARD_AT)

    active.value = true
    await nextTick()
    expect(openMeshLiveStream).toHaveBeenCalledTimes(2)
  })

  it('stops when its owner goes away', () => {
    const { scope } = runFeed()
    scope.stop()
    expect(close).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })
})
