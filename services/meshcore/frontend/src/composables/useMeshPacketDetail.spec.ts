import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { effectScope, nextTick, shallowRef } from 'vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshPacket } from '../api/meshTypes'
import { deferred } from '../testing/deferred'
import { meshPacket, meshPacketDetail } from '../testing/meshFixtures'
import { MESH_DETAIL_SETTLE_MS, useMeshPacketDetail } from './useMeshPacketDetail'

/**
 * One packet's detail. What matters: it is always the packet chosen now, a
 * burst of hearings costs one read, and a failed refresh keeps what is shown.
 */

function runDetail(chosen: MeshPacket | null) {
  const getPacket = vi.fn<MeshApi['getPacket']>(async (hash) => meshPacketDetail(hash))
  const packet = shallowRef(chosen)
  const scope = effectScope()
  const state = scope.run(() => useMeshPacketDetail({ getPacket }, packet))!
  return { getPacket, packet, scope, ...state }
}
const heardBy = (observationCount: number) => meshPacket('aa', { observationCount })

describe('useMeshPacketDetail', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('reads nothing until a packet is chosen, and clears when none is', async () => {
    const { getPacket, packet, detail } = runDetail(null)
    expect(getPacket).not.toHaveBeenCalled()
    packet.value = meshPacket('aa')
    await flushPromises()
    expect(detail.value?.hash).toBe('aa')
    packet.value = null
    await nextTick()
    expect(detail.value).toBeNull()
    expect(getPacket).toHaveBeenCalledOnce()
  })

  it.each(['answer', 'failure'])('ignores a late %s for the packet chosen before', async (kind) => {
    const { getPacket, packet, detail, failed } = runDetail(null)
    const slow = deferred<ReturnType<typeof meshPacketDetail>>()
    getPacket.mockReturnValueOnce(slow.promise)
    packet.value = meshPacket('aa')
    await nextTick()
    packet.value = meshPacket('bb')
    await flushPromises()
    if (kind === 'answer') slow.resolve(meshPacketDetail('aa'))
    else slow.reject(new Error('late'))
    await flushPromises()
    expect(detail.value?.hash).toBe('bb')
    expect(failed.value).toBe(false)
  })

  it('reads once more after a burst of hearings', async () => {
    const { getPacket, packet } = runDetail(heardBy(1))
    await flushPromises()
    for (const count of [2, 3]) {
      packet.value = heardBy(count)
      await nextTick()
      vi.advanceTimersByTime(MESH_DETAIL_SETTLE_MS - 1)
    }
    expect(getPacket).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(1)
    expect(getPacket).toHaveBeenCalledTimes(2)
  })

  it('says a packet can’t be read, and forgets it for the next one', async () => {
    const { getPacket, packet, failed } = runDetail(null)
    getPacket.mockRejectedValueOnce(new Error('gone'))
    packet.value = meshPacket('aa')
    await flushPromises()
    expect(failed.value).toBe(true)
    packet.value = meshPacket('bb')
    await flushPromises()
    expect(failed.value).toBe(false)
  })

  it('keeps what it shows when reading it again fails', async () => {
    const { getPacket, packet, detail, failed } = runDetail(heardBy(1))
    await flushPromises()
    getPacket.mockRejectedValueOnce(new Error('down'))
    packet.value = heardBy(2)
    await nextTick()
    vi.advanceTimersByTime(MESH_DETAIL_SETTLE_MS)
    await flushPromises()
    expect(getPacket).toHaveBeenCalledTimes(2)
    expect(detail.value?.hash).toBe('aa')
    expect(failed.value).toBe(false)
  })

  it('reads no more once its owner has gone', async () => {
    const { getPacket, packet, scope } = runDetail(heardBy(1))
    packet.value = heardBy(2)
    await nextTick()
    scope.stop()
    vi.advanceTimersByTime(MESH_DETAIL_SETTLE_MS)
    expect(getPacket).toHaveBeenCalledOnce()
  })
})
