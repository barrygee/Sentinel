import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'

vi.mock('../services/repeatersApi', () => ({
  fetchRepeaterDirectory: vi.fn(),
  requestRepeaterUpdate: vi.fn(),
}))

import CommsRepeatersUpdateControl from './CommsRepeatersUpdateControl.vue'
import { fetchRepeaterDirectory, requestRepeaterUpdate } from '../services/repeatersApi'
import type { RepeaterDirectory, RepeaterStation, RepeaterUpdateResult } from '../types/repeaters'

/** Local time, so the expected text holds in any time zone the tests run in. */
const UPDATED_AT = new Date(2026, 11, 15, 10, 32).getTime()

function directory(
  stationCount: number,
  overrides: Partial<RepeaterDirectory> = {},
): RepeaterDirectory {
  const stations = Array.from({ length: stationCount }, () => ({}) as RepeaterStation)
  return { source: 'updated', fetchedAt: UPDATED_AT, stations, ...overrides }
}

const BUILT_IN = { source: 'bundled', fetchedAt: null } as const

async function mountControl() {
  const wrapper = mount(CommsRepeatersUpdateControl, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

enableAutoUnmount(afterEach)

describe('CommsRepeatersUpdateControl', () => {
  const configUploaded = vi.fn()

  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
    vi.mocked(fetchRepeaterDirectory).mockResolvedValue(directory(1294, BUILT_IN))
    document.addEventListener('sentinel:config-uploaded', configUploaded)
  })
  afterEach(() => {
    document.removeEventListener('sentinel:config-uploaded', configUploaded)
  })

  it('says the built-in list is in use, and downloads nothing on its own', async () => {
    const wrapper = await mountControl()
    expect(wrapper.find('.repeaters-update-summary').text()).toBe('1,294 repeaters · built-in list')
    expect(requestRepeaterUpdate).not.toHaveBeenCalled()
  })

  it('says when a stored list was updated', async () => {
    vi.mocked(fetchRepeaterDirectory).mockResolvedValue(directory(1))
    const wrapper = await mountControl()
    expect(wrapper.find('.repeaters-update-summary').text()).toBe(
      '1 repeater · updated 15 Dec 2026, 10:32',
    )
  })

  it('shows no summary when the list cannot be read', async () => {
    vi.mocked(fetchRepeaterDirectory).mockResolvedValue(null)
    const wrapper = await mountControl()
    expect(wrapper.find('.repeaters-update-summary').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(true)
  })

  it('downloads once per press, stays focusable while busy, then shows the new list', async () => {
    let finishUpdate: (result: RepeaterUpdateResult) => void = () => {}
    vi.mocked(requestRepeaterUpdate).mockReturnValue(
      new Promise((resolve) => (finishUpdate = resolve)),
    )
    const wrapper = await mountControl()
    const button = wrapper.find('button')
    button.element.focus()

    await button.trigger('click')
    await button.trigger('click')
    expect(requestRepeaterUpdate).toHaveBeenCalledOnce()
    expect(button.text()).toBe('UPDATING…')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(button.element)

    vi.mocked(fetchRepeaterDirectory).mockResolvedValue(directory(1312))
    finishUpdate({ ok: true, stationCount: 1312 })
    await flushPromises()
    expect(button.text()).toBe('UPDATE NOW')
    expect(button.attributes('aria-disabled')).toBe('false')
    expect(wrapper.find('[role="status"]').text()).toBe('Downloaded 1,312 repeaters')
    expect(wrapper.find('.repeaters-update-summary').text()).toBe(
      '1,312 repeaters · updated 15 Dec 2026, 10:32',
    )
    // The JSON editor re-reads its text on this.
    expect(configUploaded).toHaveBeenCalledOnce()
  })

  it('shows why an update failed, changes nothing, and clears the error on a retry', async () => {
    vi.mocked(requestRepeaterUpdate).mockResolvedValueOnce({ ok: false, message: 'No internet' })
    const wrapper = await mountControl()
    await wrapper.find('button').trigger('click')
    await flushPromises()
    const result = wrapper.find('[role="status"]')
    expect(result.text()).toBe('No internet')
    expect(result.classes()).toContain('repeaters-update-result--error')
    expect(wrapper.find('.repeaters-update-summary').text()).toContain('built-in list')
    expect(configUploaded).not.toHaveBeenCalled()

    vi.mocked(requestRepeaterUpdate).mockResolvedValueOnce({ ok: true, stationCount: 1 })
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(result.text()).toBe('Downloaded 1 repeater')
    expect(result.classes()).not.toContain('repeaters-update-result--error')
  })

  it('follows a list saved from the JSON editor', async () => {
    const wrapper = await mountControl()
    vi.mocked(fetchRepeaterDirectory).mockResolvedValue(directory(2))
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
    expect(wrapper.find('.repeaters-update-summary').text()).toContain('2 repeaters · updated')
  })

  it('has no accessibility violations, at rest or showing an error', async () => {
    vi.mocked(requestRepeaterUpdate).mockResolvedValue({ ok: false, message: 'No internet' })
    const wrapper = await mountControl()
    expect(await axe(wrapper.element)).toHaveNoViolations()
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
