import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { effectScope, nextTick, ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshStreamState } from '../api/meshLiveStream'
import type { MeshPacketPage } from '../api/meshTypes'
import { useMeshLogStore } from '../stores/meshLogStore'
import { useMeshStore } from '../stores/meshStore'
import { deferred, type Deferred } from '../testing/deferred'
import { meshPacket } from '../testing/meshFixtures'
import { useMeshPacketLog } from './useMeshPacketLog'

/**
 * What keeps the log filled. What matters: it reads again whenever something
 * may have been missed, only the newest read counts, and it never leaves the
 * map paused behind it.
 */

const page = (...hashes: string[]): MeshPacketPage => ({
  packets: hashes.map((hash) => meshPacket(hash, { receivedAt: Date.now() })),
  hasMore: false,
})

function runLog({ isActive = true, state = 'live' as MeshStreamState | null } = {}) {
  const listPackets = vi.fn<MeshApi['listPackets']>(async () => page('read'))
  const mesh = useMeshStore()
  mesh.streamState = state
  const active = ref(isActive)
  const scope = effectScope()
  const { read } = scope.run(() => useMeshPacketLog({ listPackets }, active))!
  return { listPackets, mesh, log: useMeshLogStore(), active, scope, read }
}
const hashesOf = (log: ReturnType<typeof useMeshLogStore>) =>
  log.shownPackets.map(({ hash }) => hash)

describe('useMeshPacketLog', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('reads the log when there is already a connection', async () => {
    const { listPackets, log } = runLog()
    await flushPromises()
    expect(listPackets).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ limit: 500, since: expect.any(Number) }),
    )
    expect(hashesOf(log)).toEqual(['read'])
  })

  it('reads again when kept traffic is shown or hidden, from the time that asks for', async () => {
    const { listPackets, mesh } = runLog()
    await flushPromises()
    mesh.retainedShown = false
    await flushPromises()
    expect(listPackets).toHaveBeenCalledTimes(2)
    const [whenShown, whenHidden] = listPackets.mock.calls.map(([filters]) => filters!.since!)
    expect(whenHidden).toBeGreaterThan(whenShown!)
    expect(whenHidden).toBeLessThanOrEqual(Date.now())
  })

  it.each([null, 'connecting'] as const)(
    'waits for the first connection from %s',
    async (state) => {
      const { listPackets, mesh } = runLog({ state })
      expect(listPackets).not.toHaveBeenCalled()
      mesh.streamState = 'live'
      await nextTick()
      expect(listPackets).toHaveBeenCalledOnce()
    },
  )

  it('reads again on reconnecting, but not on losing the connection', async () => {
    const { listPackets, mesh } = runLog()
    mesh.streamState = 'reconnecting'
    await nextTick()
    expect(listPackets).toHaveBeenCalledOnce()
    mesh.streamState = 'live'
    await nextTick()
    expect(listPackets).toHaveBeenCalledTimes(2)
  })

  it('reads what the API has while the stream can’t be reached', () => {
    expect(runLog({ state: 'reconnecting' }).listPackets).toHaveBeenCalledOnce()
  })

  it('reads again for new filters and windows', async () => {
    const { listPackets, log } = runLog()
    log.filterByNode('sender', 'alice')
    await nextTick()
    expect(listPackets.mock.lastCall![0]).toMatchObject({ sender: 'alice' })
    log.toggleKind('trace')
    await nextTick()
    expect(listPackets.mock.lastCall![0]).toMatchObject({ types: ['trace'] })
    log.setWindow(6)
    await nextTick()
    expect(listPackets).toHaveBeenCalledTimes(4)
  })

  it('takes only the newest read, whichever ends last', async () => {
    const { listPackets, log, read } = runLog()
    await flushPromises()
    const answers: Deferred<MeshPacketPage>[] = []
    listPackets.mockImplementation(() => {
      const answer = deferred<MeshPacketPage>()
      answers.push(answer)
      return answer.promise
    })
    void read()
    void read()
    void read()
    answers[2]!.resolve(page('newest'))
    await flushPromises()
    answers[0]!.resolve(page('stale'))
    answers[1]!.reject(new Error('stale'))
    await flushPromises()
    expect(hashesOf(log)).toEqual(['newest'])
    expect(log.readState).toBe('ready')
  })

  it('says when a read failed, and can try again', async () => {
    const { listPackets, log, read } = runLog({ state: null })
    listPackets.mockRejectedValueOnce(new Error('down'))
    await read()
    expect(log.readState).toBe('failed')
    await read()
    expect(log.readState).toBe('ready')
  })

  it('takes in live packets only while active', async () => {
    const { mesh, log, active } = runLog({ state: null })
    mesh.receivePacket(meshPacket('heard', { receivedAt: Date.now() }))
    active.value = false
    await nextTick()
    mesh.receivePacket(meshPacket('missed', { receivedAt: Date.now() }))
    expect(hashesOf(log)).toEqual(['heard'])
  })

  it('drops a read it no longer wants, and reads again when active', async () => {
    const { listPackets, mesh, log, active } = runLog({ state: null })
    const slow = deferred<MeshPacketPage>()
    listPackets.mockReturnValueOnce(slow.promise)
    mesh.streamState = 'live'
    await nextTick()
    active.value = false
    await nextTick()
    slow.resolve(page('unwanted'))
    await flushPromises()
    expect(hashesOf(log)).toEqual([])
    active.value = true
    await flushPromises()
    expect(listPackets).toHaveBeenCalledTimes(2)
    expect(hashesOf(log)).toEqual(['read'])
  })

  it('stops listening and resumes the map when it goes', async () => {
    const { mesh, log, scope } = runLog()
    log.pause()
    scope.stop()
    await flushPromises()
    mesh.receivePacket(meshPacket('late', { receivedAt: Date.now() }))
    expect(log.isPaused).toBe(false)
    expect(hashesOf(log)).toEqual([])
  })
})
