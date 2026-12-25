import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { MeshApi } from '../api/meshApi'
import type { MeshMessage } from '../api/meshTypes'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import { useMeshStore } from '../stores/meshStore'
import { deferred } from '../testing/deferred'
import { ALICE_KEY, meshMessage, meshNode, meshSending } from '../testing/meshFixtures'
import { MESH_MESSAGES_POLL_MS, useMeshMessages } from './useMeshMessages'

/**
 * Keeping the messages up to date. What matters: they are read at once and then
 * regularly until the caller goes, a slow answer never replaces a newer one, and
 * a failed read keeps what was there.
 */

let scope: ReturnType<typeof effectScope>
const listMessages = vi.fn<MeshApi['listMessages']>()
const getSending = vi.fn<MeshApi['getSending']>()

function start() {
  return scope.run(() => useMeshMessages({ listMessages, getSending }))!
}

describe('useMeshMessages', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    scope = effectScope()
    listMessages.mockReset().mockResolvedValue([meshMessage(1)])
    getSending.mockReset().mockResolvedValue(meshSending())
  })
  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
  })

  it('reads at once, then again and again until the caller goes', async () => {
    const store = useMeshMessagesStore()
    expect(store.readState).toBe('reading')
    start()
    await flushPromises()
    expect(store.readState).toBe('read')
    expect(store.messages).toEqual([meshMessage(1)])
    expect(store.sending).toEqual(meshSending())
    vi.advanceTimersByTime(MESH_MESSAGES_POLL_MS)
    expect(listMessages).toHaveBeenCalledTimes(2)
    scope.stop()
    vi.advanceTimersByTime(MESH_MESSAGES_POLL_MS * 3)
    expect(listMessages).toHaveBeenCalledTimes(2)
  })

  it('drops an answer, or a failure, overtaken by a later read', async () => {
    const slow = deferred<MeshMessage[]>()
    const failing = deferred<MeshMessage[]>()
    listMessages.mockReturnValueOnce(slow.promise).mockReturnValueOnce(failing.promise)
    const { read } = start()
    void read()
    await read()
    slow.resolve([meshMessage(9)])
    failing.reject(new Error('down'))
    await flushPromises()
    expect(useMeshMessagesStore().messages).toEqual([meshMessage(1)])
    expect(useMeshMessagesStore().readState).toBe('read')
  })

  it('says when nothing could ever be read, but keeps what was read before', async () => {
    const store = useMeshMessagesStore()
    getSending.mockRejectedValueOnce(new Error('down'))
    const { read } = start()
    await flushPromises()
    expect(store.readState).toBe('failed')
    await read()
    getSending.mockRejectedValueOnce(new Error('down'))
    await read()
    expect(store.readState).toBe('read')
    expect(store.messages).toHaveLength(1)
  })
})

describe('the messages store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('names nodes as the map does, and finds the open conversation', () => {
    const store = useMeshMessagesStore()
    useMeshStore().setNodes([meshNode(ALICE_KEY, { name: 'Alice on the hill' })])
    store.messages = [meshMessage(1, { channelName: null, peerPublicKey: ALICE_KEY })]
    expect(store.conversations.map(({ label }) => label)).toEqual(['Alice on the hill'])
    expect(store.openConversation).toBeNull()
    store.openKey = `node:${ALICE_KEY}`
    expect(store.openConversation?.label).toBe('Alice on the hill')
    store.openKey = 'channel:gone'
    expect(store.openConversation).toBeNull()
  })

  it('changes only whether this browser can send, once that much is known', () => {
    const store = useMeshMessagesStore()
    store.setUnlocked(true)
    expect(store.sending).toBeNull()
    store.sending = meshSending()
    store.setUnlocked(false)
    expect(store.sending).toEqual(meshSending({ unlocked: false }))
  })
})
