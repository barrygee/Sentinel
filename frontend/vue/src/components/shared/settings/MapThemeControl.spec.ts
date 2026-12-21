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

/** The option radio with this label, as the operator would pick it. */
function option(wrapper: VueWrapper, label: 'DARK' | 'LIGHT' | 'NIGHT WATCH' | 'GREEN CAMO') {
  const match = wrapper.findAll('[role="radio"]').find((radio) => radio.text() === label)
  if (!match) throw new Error(`no ${label} option`)
  return match
}

/** The label of the option marked as chosen. */
function chosenStyle(wrapper: VueWrapper): string | undefined {
  return wrapper.find('[role="radio"][aria-checked="true"]').text()
}

/** Run the most recent staged write, as APPLY CHANGES would. */
async function applyLatestStagedWrite(wrapper: VueWrapper): Promise<void> {
  const staged = wrapper.emitted('stage')!
  await (staged[staged.length - 1]![0] as () => unknown)()
}

describe('MapThemeControl', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.mapTheme
    setActivePinia(createPinia())
    // A write recorded by an earlier test must not pass for this one's.
    vi.clearAllMocks()
    stubStoredSettings({}) // hydrate is a no-op: the store keeps its default (dark)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('offers DARK, LIGHT, NIGHT WATCH and GREEN CAMO as one labelled radio group, in that order', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(wrapper.get('[role="radiogroup"]').attributes('aria-label')).toBe('Theme')
    expect(wrapper.findAll('[role="radio"]').map((radio) => radio.text())).toEqual([
      'DARK',
      'LIGHT',
      'NIGHT WATCH',
      'GREEN CAMO',
    ])
  })

  it('starts on dark, reflecting the default', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(chosenStyle(wrapper)).toBe('DARK')
  })

  it('leaves the interface palette alone — the chrome has its own control', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    await option(wrapper, 'LIGHT').trigger('click')

    expect(useThemeStore().mapTheme).toBe('light')
    expect(useThemeStore().theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it.each([
    ['LIGHT', 'light'],
    ['NIGHT WATCH', 'night'],
    ['GREEN CAMO', 'green-camo'],
  ] as const)(
    'repaints at once on %s and stages the DB write for APPLY CHANGES',
    async (label, value) => {
      const wrapper = mount(MapThemeControl)
      await flushPromises()
      await option(wrapper, label).trigger('click')

      // Mirrored immediately — the maps reload their style, and NIGHT's red
      // palette (keyed on this attribute) comes on, while the panel is open.
      expect(useThemeStore().mapTheme).toBe(value)
      expect(document.documentElement.dataset.mapTheme).toBe(value)
      expect(chosenStyle(wrapper)).toBe(label)

      // ...but nothing is persisted until the staged writer runs.
      expect(settingsApi.put).not.toHaveBeenCalled()
      expect(wrapper.emitted('stage')).toHaveLength(1)
      await applyLatestStagedWrite(wrapper)
      expect(settingsApi.put).toHaveBeenCalledWith('app', 'mapTheme', value)
    },
  )

  it('switches back to dark from night and stages that too', async () => {
    stubStoredSettings({ mapTheme: 'night' })
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    await option(wrapper, 'DARK').trigger('click')

    expect(useThemeStore().mapTheme).toBe('dark')
    await applyLatestStagedWrite(wrapper)
    expect(settingsApi.put).toHaveBeenCalledWith('app', 'mapTheme', 'dark')
  })

  it('stages nothing when the chosen style is picked again', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    await option(wrapper, 'DARK').trigger('click')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it.each([
    [{ mapTheme: 'light' }, 'LIGHT'],
    [{ mapTheme: 'night' }, 'NIGHT WATCH'],
    // COLOUR was folded into LIGHT; an old config still shows as LIGHT.
    [{ mapTheme: 'colour' }, 'LIGHT'],
    // The older boolean, when that is all the config has.
    [{ lightMapTheme: true }, 'LIGHT'],
  ])('hydrates the selection %o from the DB on mount as %s', async (stored, label) => {
    stubStoredSettings(stored)
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(chosenStyle(wrapper)).toBe(label)
  })

  it('re-syncs when a new config is uploaded', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(chosenStyle(wrapper)).toBe('DARK')
    stubStoredSettings({ mapTheme: 'night' })
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
    expect(chosenStyle(wrapper)).toBe('NIGHT WATCH')
  })

  it('moves the choice with the arrow keys, as a radio group should', async () => {
    const wrapper = mount(MapThemeControl, { attachTo: document.body })
    await flushPromises()
    await option(wrapper, 'DARK').trigger('keydown', { key: 'ArrowRight' })
    expect(useThemeStore().mapTheme).toBe('light')
    wrapper.unmount()
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(MapThemeControl)
    await flushPromises()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
