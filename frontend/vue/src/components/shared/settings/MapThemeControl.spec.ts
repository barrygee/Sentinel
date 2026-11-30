import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import MapThemeControl from './MapThemeControl.vue'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/** Set what the theme store's hydrateMapThemeFromDb reads. */
function stubStoredSettings(storedSettings: Record<string, unknown>): void {
  vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedSettings)
}

/** The sun / moon toggle, as the operator would click it. */
function toggle(wrapper: VueWrapper) {
  return wrapper.get('button.theme-icon-toggle')
}

/** The map style the toggle says is showing, read from its accessible name. */
function shownStyle(wrapper: VueWrapper): string | undefined {
  return toggle(wrapper)
    .attributes('aria-label')
    ?.match(/^Map style: (dark|light)\./)?.[1]
    ?.toUpperCase()
}

describe('MapThemeControl', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.mapTheme
    setActivePinia(createPinia())
    stubStoredSettings({}) // hydrate is a no-op: the store keeps its default (dark)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('starts on dark, reflecting the default', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(shownStyle(wrapper)).toBe('DARK')
  })

  it('leaves the interface alone — the chrome has its own control', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    await toggle(wrapper).trigger('click')

    // The two palettes are independent: a light basemap must not drag the
    // panels with it (`ThemeControl` owns those).
    expect(useThemeStore().mapTheme).toBe('light')
    expect(useThemeStore().theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('is one sun / moon button, not a pair of options', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(wrapper.findAll('button')).toHaveLength(1)
    expect(wrapper.find('[role="radio"]').exists()).toBe(false)
  })

  it('repaints the map at once and stages the DB write', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    await toggle(wrapper).trigger('click')

    // Mirrored immediately — the maps reload the style while the panel is open.
    expect(useThemeStore().mapTheme).toBe('light')
    expect(document.documentElement.dataset.mapTheme).toBe('light')
    expect(shownStyle(wrapper)).toBe('LIGHT')

    // ...but nothing is persisted until APPLY CHANGES runs the staged writer.
    expect(settingsApi.put).not.toHaveBeenCalled()
    const staged = wrapper.emitted('stage')
    expect(staged).toHaveLength(1)
    await (staged![0]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('app', 'mapTheme', 'light')
  })

  it('switches back to dark and stages that too', async () => {
    stubStoredSettings({ mapTheme: 'light' })
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    await toggle(wrapper).trigger('click')

    expect(useThemeStore().mapTheme).toBe('dark')
    const staged = wrapper.emitted('stage')!
    await (staged[staged.length - 1]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('app', 'mapTheme', 'dark')
  })

  it('flips back on a second click, staging each change', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    await toggle(wrapper).trigger('click')
    await toggle(wrapper).trigger('click')
    expect(useThemeStore().mapTheme).toBe('dark')
    expect(shownStyle(wrapper)).toBe('DARK')
    expect(wrapper.emitted('stage')).toHaveLength(2)
  })

  it('hydrates the selection from the DB on mount', async () => {
    stubStoredSettings({ mapTheme: 'light' })
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(useThemeStore().mapTheme).toBe('light')
    expect(shownStyle(wrapper)).toBe('LIGHT')
  })

  it('shows a retired "colour" from the DB as LIGHT', async () => {
    stubStoredSettings({ mapTheme: 'colour' })
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(shownStyle(wrapper)).toBe('LIGHT')
  })

  it('hydrates from the older boolean when that is all the config has', async () => {
    stubStoredSettings({ lightMapTheme: true })
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(shownStyle(wrapper)).toBe('LIGHT')
  })

  it('re-syncs when a new config is uploaded', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(shownStyle(wrapper)).toBe('DARK')
    stubStoredSettings({ mapTheme: 'light' })
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
    expect(shownStyle(wrapper)).toBe('LIGHT')
  })

  it('names what it switches and to what, and hints the same on hover', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(toggle(wrapper).attributes('aria-label')).toBe('Map style: dark. Switch to light')
    expect(toggle(wrapper).attributes('data-tooltip')).toBe('Light map')
    await toggle(wrapper).trigger('click')
    expect(toggle(wrapper).attributes('aria-label')).toBe('Map style: light. Switch to dark')
    expect(toggle(wrapper).attributes('data-tooltip')).toBe('Dark map')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
