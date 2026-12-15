import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SpaceTleUrlControl from './SpaceTleUrlControl.vue'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({ put: vi.fn(), getNamespace: vi.fn() }))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { TLE_CATEGORIES, TLE_CATEGORY_URLS } from './tleCategories'

const FEED_URL = 'http://192.168.1.50/satellites.txt'

function stubFetch(payload: unknown, ok = true): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue({ ok, statusText: 'Bad', json: async () => payload })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function urlInput(wrapper: ReturnType<typeof mount>) {
  return wrapper.find('input[type="url"]')
}

describe('SpaceTleUrlControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ tleSourceUrls: {} })
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
    stubFetch({ inserted: 4, updated: 1 })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts on the active satellites URL and downloads nothing by itself', async () => {
    const fetchMock = stubFetch({})
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    expect((urlInput(wrapper).element as HTMLInputElement).value).toBe(TLE_CATEGORY_URLS.active)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  // 'active' is selected from the start (covered above), and re-picking it changes nothing.
  const otherCategories = TLE_CATEGORIES.filter((category) => category.value !== 'active')
  it.each(otherCategories)('fills in the URL for $label when it is selected', async (category) => {
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    await wrapper.find('.settings-dropdown-trigger').trigger('click')
    await wrapper
      .findAll('[role="option"]')
      .find((option) => option.text() === category.label)!
      .trigger('mousedown')
    expect((urlInput(wrapper).element as HTMLInputElement).value).toBe(
      TLE_CATEGORY_URLS[category.value],
    )
    expect(TLE_CATEGORY_URLS[category.value]).toContain('https://celestrak.org/')
    expect(wrapper.find('.settings-dropdown--open').exists()).toBe(false)
  })

  it('closes the category dropdown on blur', async () => {
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    await wrapper.find('.settings-dropdown-trigger').trigger('click')
    expect(wrapper.find('.settings-dropdown--open').exists()).toBe(true)
    await wrapper.find('.settings-dropdown-trigger').trigger('blur')
    expect(wrapper.find('.settings-dropdown--open').exists()).toBe(false)
  })

  describe("the operator's own URLs", () => {
    function shownUrl(wrapper: ReturnType<typeof mount>): string {
      return (urlInput(wrapper).element as HTMLInputElement).value
    }

    async function pickCategory(wrapper: ReturnType<typeof mount>, label: string): Promise<void> {
      await wrapper.find('.settings-dropdown-trigger').trigger('click')
      await wrapper
        .findAll('[role="option"]')
        .find((option) => option.text() === label)!
        .trigger('mousedown')
    }

    /** Run what APPLY CHANGES would: the last staged write. */
    async function applyChanges(wrapper: ReturnType<typeof mount>): Promise<void> {
      const staged = wrapper.emitted('stage') as Array<[() => Promise<unknown>]>
      await staged.at(-1)![0]()
    }

    it('shows saved URLs for their categories and built-in ones for the rest', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({
        tleSourceUrls: { active: FEED_URL, weather: 42, science: ' ', nonsense: FEED_URL },
      })
      const wrapper = mount(SpaceTleUrlControl)
      await flushPromises()
      expect(shownUrl(wrapper)).toBe(FEED_URL)
      await pickCategory(wrapper, 'Weather')
      expect(shownUrl(wrapper)).toBe(TLE_CATEGORY_URLS.weather)
      await pickCategory(wrapper, 'Science')
      expect(shownUrl(wrapper)).toBe(TLE_CATEGORY_URLS.science)
    })

    it('keeps the built-in URLs when the settings cannot be read or hold none', async () => {
      for (const stored of [null, {}]) {
        vi.mocked(settingsApi.getNamespace).mockResolvedValue(stored)
        const wrapper = mount(SpaceTleUrlControl)
        await flushPromises()
        expect(shownUrl(wrapper)).toBe(TLE_CATEGORY_URLS.active)
      }
    })

    it('saves every changed URL in one write, and only on APPLY', async () => {
      const wrapper = mount(SpaceTleUrlControl)
      await flushPromises()
      await urlInput(wrapper).setValue(FEED_URL)
      await pickCategory(wrapper, 'Military')
      await urlInput(wrapper).setValue('https://mirror.example/military.txt')
      await pickCategory(wrapper, 'All Active (no category)')
      expect(shownUrl(wrapper)).toBe(FEED_URL)
      expect(settingsApi.put).not.toHaveBeenCalled()
      await applyChanges(wrapper)
      expect(settingsApi.put).toHaveBeenCalledExactlyOnceWith('space', 'tleSourceUrls', {
        active: FEED_URL,
        military: 'https://mirror.example/military.txt',
      })
    })

    it('goes back to the built-in URL when the field is cleared', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({ tleSourceUrls: { active: FEED_URL } })
      const wrapper = mount(SpaceTleUrlControl)
      await flushPromises()
      await urlInput(wrapper).setValue('  ')
      await urlInput(wrapper).trigger('change')
      expect(shownUrl(wrapper)).toBe(TLE_CATEGORY_URLS.active)
      await applyChanges(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('space', 'tleSourceUrls', {})
    })

    it('does not store a built-in URL that was typed back in', async () => {
      const wrapper = mount(SpaceTleUrlControl)
      await flushPromises()
      await urlInput(wrapper).setValue(FEED_URL)
      await urlInput(wrapper).setValue(TLE_CATEGORY_URLS.active)
      await applyChanges(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('space', 'tleSourceUrls', {})
    })

    it('re-reads the saved URLs when the config file is edited', async () => {
      const wrapper = mount(SpaceTleUrlControl)
      await flushPromises()
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({ tleSourceUrls: { active: FEED_URL } })
      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()
      expect(shownUrl(wrapper)).toBe(FEED_URL)
      wrapper.unmount()
    })
  })

  it('downloads the TLE list once, reports the result and leaves saving to APPLY', async () => {
    const refresh = vi.fn()
    document.addEventListener('tle:refreshStatus', refresh)
    const fetchMock = stubFetch({ inserted: 4, updated: 1 })
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    await urlInput(wrapper).setValue(`  ${FEED_URL} `)
    await wrapper.find('.tle-action-btn--primary').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/space/tle/fetch',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ url: FEED_URL, category: 'active' }),
      }),
    )
    expect(settingsApi.put).not.toHaveBeenCalled()
    expect(wrapper.find('.tle-status-badge').text()).toContain('5 satellites loaded')
    expect(refresh).toHaveBeenCalled()
    document.removeEventListener('tle:refreshStatus', refresh)
  })

  it('reports zero counts when the response omits them', async () => {
    stubFetch({})
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    await urlInput(wrapper).setValue(`  ${FEED_URL} `)
    await wrapper.find('.tle-action-btn--primary').trigger('click')
    await flushPromises()
    expect(wrapper.find('.tle-status-badge').text()).toBe('0 satellites loaded · 0 new · 0 updated')
  })

  it('surfaces a fetch error', async () => {
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    stubFetch({ error: 'unreachable' }, false)
    await urlInput(wrapper).setValue(`  ${FEED_URL} `)
    await wrapper.find('.tle-action-btn--primary').trigger('click')
    await flushPromises()
    expect(wrapper.find('.tle-status-badge--error').text()).toBe('Error: unreachable')
  })

  it('falls back to the status text for an error with no message', async () => {
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    stubFetch({}, false)
    await urlInput(wrapper).setValue(`  ${FEED_URL} `)
    await wrapper.find('.tle-action-btn--primary').trigger('click')
    await flushPromises()
    expect(wrapper.find('.tle-status-badge--error').text()).toBe('Error: Bad')
  })

  it('chooses a category from the keyboard', async () => {
    const wrapper = mount(SpaceTleUrlControl, { attachTo: document.body })
    await flushPromises()
    const trigger = wrapper.get('[role="combobox"]')
    expect(trigger.attributes('aria-label')).toBe('Category for the downloaded TLE data')
    await trigger.trigger('keydown', { key: 'ArrowDown' }) // opens on the current choice
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(trigger.text()).toBe('Amateur Radio')
    wrapper.unmount()
  })

  it('leaves the category alone when the menu is dismissed with Escape', async () => {
    const wrapper = mount(SpaceTleUrlControl, { attachTo: document.body })
    await flushPromises()
    const trigger = wrapper.get('[role="combobox"]')
    await trigger.trigger('keydown', { key: 'Enter' })
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Escape' })
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(trigger.text()).toBe('All Active (no category)')
    wrapper.unmount()
  })

  it('downloads into the chosen category', async () => {
    const fetchMock = stubFetch({ inserted: 2, updated: 0 })
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    await wrapper.get('[role="combobox"]').trigger('click')
    await wrapper
      .findAll('[role="option"]')
      .find((option) => option.text() === 'Military')!
      .trigger('mousedown')
    await wrapper.find('.tle-action-btn--primary').trigger('click')
    await flushPromises()
    const call = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/space/tle'))!
    const body = JSON.parse(call[1].body as string)
    expect(body.category).toBe('military')
    expect(body.url).toBe(TLE_CATEGORY_URLS.military)
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(SpaceTleUrlControl)
    await flushPromises()
    expect(
      await axe(wrapper.html(), {
        rules: { region: { enabled: false } },
      }),
    ).toHaveNoViolations()
  })
})
