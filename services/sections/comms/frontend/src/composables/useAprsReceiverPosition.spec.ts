import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { effectScope, ref, type ComputedRef, type EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import type { RadioSummary } from '@sentinel/shell-api/shell/radioCapability'
import type { RadioSite } from '@sentinel/shell-api/shell/radioSitesCapability'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useAprsReceiverPosition } from './useAprsReceiverPosition'
import type { RoutePoint } from '../utils/aprsRoutes'

const operator = ref<{ lat: number; lon: number } | null>(null)
vi.mock('@sentinel/map-kit/composables/useUserLocation', () => ({
  useUserLocation: () => ({ location: operator }),
}))

const HOST_SITE: RadioSite = {
  id: 7,
  name: 'Hill',
  address: '192.0.2.7',
  port: 8000,
  reachable: true,
  latitude: 53,
  longitude: -2,
  updated_at: null,
}

function radio(overrides: Partial<RadioSummary> = {}): RadioSummary {
  return { id: 3, name: 'APRS', enabled: true, available: true, ...overrides }
}

describe('useAprsReceiverPosition', () => {
  let scope: EffectScope
  let withdraw: (() => void) | undefined

  beforeEach(() => {
    setActivePinia(createPinia())
    operator.value = { lat: 51, lon: 0 }
    scope = effectScope()
  })
  afterEach(() => {
    scope.stop()
    withdraw?.()
    withdraw = undefined
  })

  function chooseRadio(radioId: number | null): void {
    useSettingsStore().allSettings = { comms: { aprsSdrRadioId: radioId } }
  }
  function offerRadios(...radios: RadioSummary[]) {
    const fake = provideFakeRadio({ radios })
    withdraw = fake.withdraw
    return fake
  }
  async function resolvePosition(): Promise<ComputedRef<RoutePoint | null>> {
    const position = scope.run(() => useAprsReceiverPosition())!
    await flushPromises()
    return position
  }

  it('is the operator’s location with no APRS SDR chosen (a KISS TNC)', async () => {
    const position = await resolvePosition()
    expect(position.value).toEqual([0, 51])
    operator.value = null
    expect(position.value).toBeNull()
  })

  it('is the position of the host the chosen radio is on', async () => {
    offerRadios(radio({ id: 9 }), radio({ sdrManagerHostId: 7 }))
    chooseRadio(3)
    useSdrManagerSitesStore().sites = [{ ...HOST_SITE, id: 1, latitude: 10 }, HOST_SITE]
    expect((await resolvePosition()).value).toEqual([-2, 53])
  })

  it('is unknown, not the operator’s, when that host reports no position', async () => {
    offerRadios(radio({ sdrManagerHostId: 7 }))
    chooseRadio(3)
    expect((await resolvePosition()).value).toBeNull()
  })

  it('is a radio’s own position when it was given one, else the operator’s', async () => {
    offerRadios(radio({ latitude: 54, longitude: -3 }), radio({ id: 4 }))
    chooseRadio(3)
    const position = await resolvePosition()
    expect(position.value).toEqual([-3, 54])
    chooseRadio(4)
    await flushPromises()
    expect(position.value).toEqual([0, 51])
  })

  it('is unknown while the radio can’t be found, then found on a later sites poll', async () => {
    chooseRadio(3)
    const position = await resolvePosition()
    expect(position.value).toBeNull()
    offerRadios(radio({ sdrManagerHostId: 7 }))
    useSdrManagerSitesStore().sites = [HOST_SITE]
    await flushPromises()
    expect(position.value).toEqual([-2, 53])
  })

  it('is unknown when the chosen radio is no longer configured', async () => {
    offerRadios(radio({ id: 9 }))
    chooseRadio(3)
    expect((await resolvePosition()).value).toBeNull()
  })

  it('keeps the radio already found when a later read fails', async () => {
    const fake = offerRadios(radio({ sdrManagerHostId: 7 }))
    chooseRadio(3)
    useSdrManagerSitesStore().sites = [HOST_SITE]
    const position = await resolvePosition()
    fake.listRadios.mockRejectedValue(new Error('offline'))
    useSdrManagerSitesStore().sites = [{ ...HOST_SITE, latitude: 55 }]
    await flushPromises()
    expect(position.value).toEqual([-2, 55])
  })

  it('ignores a slow answer for a radio that is no longer the chosen one', async () => {
    const fake = offerRadios()
    let answerFirst: (radios: RadioSummary[]) => void = () => {}
    const both = [
      radio({ latitude: 54, longitude: -3 }),
      radio({ id: 4, latitude: 56, longitude: -4 }),
    ]
    fake.listRadios
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValue(both)
    chooseRadio(3)
    const position = await resolvePosition()
    chooseRadio(4)
    await flushPromises()
    answerFirst(both)
    await flushPromises()
    expect(position.value).toEqual([-4, 56])
  })
})
