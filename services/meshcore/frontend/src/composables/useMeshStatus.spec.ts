import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { MeshApi } from '../api/meshApi'
import type { MeshStatus } from '../api/meshTypes'
import { MESH_STATUS_POLL_MS, useMeshStatus } from './useMeshStatus'

/**
 * The sources' status poller. What matters: it reads only while wanted (so a
 * hidden MESH layer costs nothing), straight away and then on a fixed beat; a
 * failed read keeps the last status rather than blanking it; and it stops when
 * no longer wanted or when its owner goes away.
 */

const UNCONFIGURED: MeshStatus = {
  configured: false,
  configError: null,
  bluetoothPinEntry: 'sentinel',
  sources: [],
}
const CONFIGURED: MeshStatus = {
  configured: true,
  configError: null,
  bluetoothPinEntry: 'sentinel',
  sources: [],
}

type StatusApi = Pick<MeshApi, 'getStatus'>

function fakeApi(...answers: Array<MeshStatus | Error>) {
  const getStatus = vi.fn(async () => {
    const answer = answers.length > 1 ? answers.shift()! : answers[0]!
    if (answer instanceof Error) throw answer
    return answer
  })
  const api: StatusApi = { getStatus }
  return { api, getStatus }
}

describe('useMeshStatus', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function run(api: StatusApi, initiallyActive: boolean, pollMs?: number) {
    const active = ref(initiallyActive)
    const scope = effectScope()
    const result = scope.run(() => useMeshStatus(api, active, pollMs))!
    return { active, scope, ...result }
  }

  it('reads nothing while not wanted', async () => {
    const { api, getStatus } = fakeApi(UNCONFIGURED)
    const { status } = run(api, false)
    await vi.advanceTimersByTimeAsync(MESH_STATUS_POLL_MS * 3)
    expect(getStatus).not.toHaveBeenCalled()
    expect(status.value).toBeNull()
  })

  it('reads at once when wanted, then on every beat', async () => {
    const { api, getStatus } = fakeApi(UNCONFIGURED, CONFIGURED)
    const { status } = run(api, true)
    await flushPromises()
    expect(getStatus).toHaveBeenCalledTimes(1)
    expect(status.value).toEqual(UNCONFIGURED)

    await vi.advanceTimersByTimeAsync(MESH_STATUS_POLL_MS - 1)
    expect(getStatus).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(getStatus).toHaveBeenCalledTimes(2)
    expect(status.value).toEqual(CONFIGURED)
  })

  it('reads on the host’s own beat when it gives one', async () => {
    const { api, getStatus } = fakeApi(UNCONFIGURED)
    run(api, true, 3_000)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(getStatus).toHaveBeenCalledTimes(2)
  })

  it('keeps the last status when a read fails', async () => {
    const { api } = fakeApi(CONFIGURED, new Error('offline'))
    const { status } = run(api, true)
    await flushPromises()
    await vi.advanceTimersByTimeAsync(MESH_STATUS_POLL_MS)
    expect(status.value).toEqual(CONFIGURED)
  })

  it('stops reading when no longer wanted, and starts again when wanted', async () => {
    const { api, getStatus } = fakeApi(UNCONFIGURED)
    const { active } = run(api, true)
    await flushPromises()
    active.value = false
    await nextTick()
    await vi.advanceTimersByTimeAsync(MESH_STATUS_POLL_MS * 3)
    expect(getStatus).toHaveBeenCalledTimes(1)

    active.value = true
    await nextTick()
    await flushPromises()
    expect(getStatus).toHaveBeenCalledTimes(2)
  })

  it('stops reading when its owner goes away', async () => {
    const { api, getStatus } = fakeApi(UNCONFIGURED)
    const { scope } = run(api, true)
    await flushPromises()
    scope.stop()
    await vi.advanceTimersByTimeAsync(MESH_STATUS_POLL_MS * 3)
    expect(getStatus).toHaveBeenCalledTimes(1)
  })

  it('refresh reads once more on demand', async () => {
    const { api, getStatus } = fakeApi(UNCONFIGURED, CONFIGURED)
    const { status, refresh } = run(api, false)
    await refresh()
    expect(getStatus).toHaveBeenCalledTimes(1)
    expect(status.value).toEqual(UNCONFIGURED)
  })
})
