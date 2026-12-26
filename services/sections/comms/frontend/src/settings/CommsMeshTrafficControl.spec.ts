import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useCommsStore } from '../stores/comms'
import CommsMeshTrafficControl from './CommsMeshTrafficControl.vue'

/** Settings › COMMS › MESH › Mesh Traffic Shown: the map changes on APPLY, not before. */

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(async () => undefined),
  getNamespace: vi.fn(async () => null),
}))

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  vi.clearAllMocks()
  vi.stubGlobal('fetch', async () => Response.json({ meshTraffic: 'live' }))
})

async function show() {
  const wrapper = mount(CommsMeshTrafficControl)
  await flushPromises()
  const chosen = () => wrapper.get('[aria-checked="true"]').text()
  const choose = (label: string) =>
    wrapper
      .findAll('[role="radio"]')
      .find((option) => option.text() === label)!
      .trigger('click')
  return { wrapper, chosen, choose }
}

it('shows the saved choice', async () => {
  const { wrapper, chosen } = await show()
  expect(chosen()).toBe('LIVE ONLY')
  expect(wrapper.findAll('[role="radio"]')).toHaveLength(2)
})

it('stages a change, and shows it on the map only once it is applied', async () => {
  const { wrapper, chosen, choose } = await show()
  await choose('RETAINED')
  expect(chosen()).toBe('RETAINED')
  expect(useCommsStore().meshTraffic).toBe('live')
  expect(settingsApi.put).not.toHaveBeenCalled()
  const staged = wrapper.emitted<[() => Promise<unknown>]>('stage')!
  await staged.at(-1)![0]()
  expect(settingsApi.put).toHaveBeenCalledExactlyOnceWith('comms', 'meshTraffic', 'retained')
  expect(useCommsStore().meshTraffic).toBe('retained')
})

it('has no accessibility violations', async () => {
  const { wrapper } = await show()
  expect(await axe(wrapper.element, { rules: { region: { enabled: false } } })).toHaveNoViolations()
})
