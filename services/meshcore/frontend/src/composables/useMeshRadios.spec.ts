import { expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshRadios } from '../api/meshTypes'
import { deferred } from '../testing/deferred'
import { useMeshRadios } from './useMeshRadios'

/** The settings control's spec runs the rest of it; this is what only slow answers show. */

const POLL_MS = 1000
const answerOf = (signedIn: boolean): MeshRadios => ({ loginSet: true, signedIn, radios: [] })

function run(initiallyActive: boolean) {
  const listRadios = vi.fn<MeshApi['listRadios']>(async () => answerOf(true))
  const active = ref(initiallyActive)
  const scope = effectScope()
  const radios = scope.run(() => useMeshRadios({ listRadios }, active, POLL_MS))!
  return { listRadios, active, scope, ...radios }
}

it('ignores an older answer that arrives after a newer one', async () => {
  const older = deferred<MeshRadios>()
  const { known, listRadios, read, scope } = run(false)
  listRadios.mockReturnValueOnce(older.promise)
  const firstRead = read()
  await read()
  older.resolve(answerOf(false))
  await firstRead
  expect(known.value).toEqual(answerOf(true))
  scope.stop()
})

it('reads on a beat while active, says when a read failed, and recovers', async () => {
  vi.useFakeTimers()
  const { active, known, hasFailed, listRadios, scope } = run(false)
  await vi.advanceTimersByTimeAsync(POLL_MS)
  expect(listRadios).not.toHaveBeenCalled()
  active.value = true
  await vi.advanceTimersByTimeAsync(0)
  expect(listRadios).toHaveBeenCalledOnce()
  listRadios.mockRejectedValueOnce(new Error('offline'))
  await vi.advanceTimersByTimeAsync(POLL_MS)
  expect(hasFailed.value).toBe(true)
  expect(known.value).toEqual(answerOf(true))
  await vi.advanceTimersByTimeAsync(POLL_MS)
  expect(hasFailed.value).toBe(false)
  scope.stop()
  await vi.advanceTimersByTimeAsync(5 * POLL_MS)
  expect(listRadios).toHaveBeenCalledTimes(3)
  vi.useRealTimers()
})
