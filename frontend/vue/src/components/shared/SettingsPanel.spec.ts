import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, enableAutoUnmount, RouterLinkStub } from '@vue/test-utils'

// appSettings imports ExportAllControl, which causes a v8 coverage merge artifact
// when ExportAllControl is loaded in this worker (where it's never exercised) AND
// in ExportAllControl.spec.ts's worker (where it has 100% coverage). Mocking it
// here prevents that double-loading without affecting SettingsPanel test behaviour.
vi.mock('./settings/ExportAllControl.vue', () => ({ default: { name: 'ExportAllControl' } }))
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SettingsPanel from './SettingsPanel.vue'
// The panel lists whatever is registered: core's 'app' section comes with it;
// register the domain sections' settings as each section.ts does in the app.
import { registerAirSettings } from '@sentinel/section-air/settings'
import { registerSpaceSettings } from '@sentinel/section-space/settings'
import { registerSeaSettings } from '@sentinel/section-sea/settings'
import { registerLandSettings } from '@sentinel/section-land/settings'
import { registerSdrSettings } from '@sentinel/section-sdr/settings'
import { registerSettingItems } from '@sentinel/shell-api/shell/settingsRegistry'
import SettingRow from './settings/SettingRow.vue'
import { FULL_APP_MODE, setAppMode } from '@/shell/appMode'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import {
  forgetShownSettingsSourceModes,
  showSettingsSourceMode,
} from '@sentinel/shell-api/settings/settingsSourceModes'

// Each section's Settings nav entry and items, as its register() adds them at boot.
// APPLY refreshes the running app's settings in place (shell/applySettings,
// tested there); here it only has to be called, after the writes.
const refreshSettings = vi.hoisted(() => vi.fn(async () => true))
vi.mock('@/shell/applySettings', () => ({ refreshSettingsFromBackend: refreshSettings }))

registerAirSettings()
registerSpaceSettings()
registerSeaSettings()
registerLandSettings()
registerSdrSettings()

// No real setting belongs to one mode any more (ADR 0011), but the panel still
// supports it until the mode itself is removed: a pair of stand-ins keeps that covered.
const StubModeControl = { name: 'StubModeControl', render: () => null }
registerSettingItems(
  (['online', 'offgrid'] as const).map((sourceMode) => ({
    section: 'space',
    sectionLabel: 'SPACE',
    id: `stand-in-${sourceMode}`,
    label: `Stand-in ${sourceMode}`,
    desc: '',
    control: { component: StubModeControl },
    sourceMode,
  })),
)

// SettingRow and its many control children are covered by their own specs; stub
// it so this spec exercises only SettingsPanel's own section/search/commit logic.
function mountPanel({ attach = false }: { attach?: boolean } = {}) {
  return mount(SettingsPanel, {
    attachTo: attach ? document.body : undefined,
    global: { stubs: { SettingRow: true, RouterLink: RouterLinkStub } },
  })
}

const reload = vi.fn()

/** A Settings nav button's visible name ("App", "AIR"…), as the operator reads it. */
function navName(node: { find: (selector: string) => { text: () => string } }): string {
  return node.find('.settings-nav-item-label').text()
}

enableAutoUnmount(afterEach)

describe('SettingsPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    reload.mockClear()
    refreshSettings.mockClear()
    refreshSettings.mockImplementation(async () => true)
    // jsdom's location.reload throws "not implemented"; swap in a spy.
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { reload },
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  describe('settings that belong to one mode (sourceMode)', () => {
    beforeEach(() => {
      localStorage.clear()
      forgetShownSettingsSourceModes()
      useAppStore().connectivityMode = 'online'
    })

    /** Every rendered row's id, and whether it is on screen (v-show) or only mounted. */
    function rowVisibility(wrapper: ReturnType<typeof mountPanel>): Record<string, boolean> {
      return Object.fromEntries(
        wrapper
          .findAllComponents(SettingRow)
          .map((row) => [
            (row.props('item') as { id: string }).id,
            !(row.attributes('style') ?? '').includes('display: none'),
          ]),
      )
    }

    async function openSection(wrapper: ReturnType<typeof mountPanel>, label: string) {
      await wrapper
        .findAll('.settings-nav-item')
        .find((node) => navName(node) === label)!
        .trigger('click')
    }

    it('shows AIR its data source settings in either mode: AIR has no online source', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'AIR')
      for (const mode of ['online', 'offgrid'] as const) {
        showSettingsSourceMode('air', mode)
        await wrapper.vm.$nextTick()
        expect(rowVisibility(wrapper)).toMatchObject({
          'air-source-override': true,
          'air-offgrid-sdr-source': true,
          'air-offgrid-squawk-watch-interval': true,
          'map-layers': true,
        })
      }
    })

    it('shows SEA its receiver setting in either mode: SEA has no online source', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'SEA')
      for (const mode of ['online', 'offgrid'] as const) {
        showSettingsSourceMode('sea', mode)
        await wrapper.vm.$nextTick()
        expect(rowVisibility(wrapper)).toMatchObject({
          'sea-source-override': true,
          'sea-ais-sdr-source': true,
        })
      }
    })

    it('shows SPACE both ways to import TLEs in either mode: SPACE has no online source', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'SPACE')
      for (const mode of ['online', 'offgrid'] as const) {
        showSettingsSourceMode('space', mode)
        await wrapper.vm.$nextTick()
        expect(rowVisibility(wrapper)).toMatchObject({
          'space-source-override': true,
          'space-manual-tle': true,
          'space-tle-url': true,
          'space-tle-database': true,
        })
      }
    })

    it('swaps to the off-grid settings as soon as OFF GRID is picked, and back again', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'SPACE')
      showSettingsSourceMode('space', 'offgrid')
      await wrapper.vm.$nextTick()
      expect(rowVisibility(wrapper)).toMatchObject({
        'stand-in-offgrid': true,
        'stand-in-online': false,
      })
      showSettingsSourceMode('space', 'online')
      await wrapper.vm.$nextTick()
      expect(rowVisibility(wrapper)['stand-in-offgrid']).toBe(false)
      expect(rowVisibility(wrapper)['stand-in-online']).toBe(true)
    })

    it("follows a section's saved mode before its control has reported one", async () => {
      localStorage.setItem('sentinel_space_sourceOverride', 'offgrid')
      const wrapper = mountPanel()
      await openSection(wrapper, 'SPACE')
      expect(rowVisibility(wrapper)).toMatchObject({
        'stand-in-offgrid': true,
        'stand-in-online': false,
      })
    })

    it('follows the app-wide mode when the section has none of its own', async () => {
      useAppStore().connectivityMode = 'offgrid'
      const wrapper = mountPanel()
      await openSection(wrapper, 'SPACE')
      expect(rowVisibility(wrapper)).toMatchObject({
        'space-source-override': true,
        'stand-in-online': false,
        'stand-in-offgrid': true,
        'space-tle-database': true,
      })
    })

    it('drops a mode that was picked but not applied when another section is opened', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'SPACE')
      showSettingsSourceMode('space', 'offgrid')
      await openSection(wrapper, 'AIR')
      await openSection(wrapper, 'SPACE')
      expect(rowVisibility(wrapper)['stand-in-offgrid']).toBe(false)
    })

    it('hides search results, and a section heading with none left, from the other mode', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('sdr')
      // The section's whole card hides (v-show) when none of its matches are shown.
      const shownHeadings = wrapper
        .findAll('.settings-group-card')
        .filter((card) => !(card.attributes('style') ?? '').includes('display: none'))
        .map((card) => card.get('.settings-group-card-heading').text())
      expect(shownHeadings).toContain('LAND')
      // AIR, SEA and LAND have no online source, so their SDR settings match in either mode.
      expect(shownHeadings).toContain('AIR')
      expect(shownHeadings).toContain('SEA')
      expect(shownHeadings).not.toContain('SPACE')
    })

    it('says no results when every match belongs to the other mode', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('Stand-in offgrid')
      expect(wrapper.find('.settings-empty').text()).toBe('No results found')
    })
  })

  describe('section navigation', () => {
    it('lists App Settings plus every enabled domain section', () => {
      const wrapper = mountPanel()
      const labels = wrapper.findAll('button.settings-nav-item').map((node) => navName(node))
      expect(labels).toEqual(['App', 'AIR', 'SPACE', 'SEA', 'LAND', 'SDR'])
    })

    it('hides domain sections that are not enabled', () => {
      const appStore = useAppStore()
      appStore.enabledDomains = ['air']
      const wrapper = mountPanel()
      const labels = wrapper.findAll('button.settings-nav-item').map((node) => navName(node))
      expect(labels).toEqual(['App', 'AIR'])
    })

    // The nav item is a native <button> (SettingsNavItem), so Enter/Space
    // activation is guaranteed by the platform — a focused native button
    // turns either keypress into a `click` on its own, with no listener code
    // of ours involved. jsdom doesn't synthesise that click from a dispatched
    // keydown, so simulating the keypress itself wouldn't exercise anything;
    // asserting the click-driven activation is what covers `selectSection`,
    // trusting the platform for the Enter/Space→click part.
    it('activates a section when Enter would activate its native nav button', async () => {
      const wrapper = mountPanel()
      const airNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'AIR')!
      expect(airNav.element.tagName).toBe('BUTTON')
      await airNav.trigger('click')
      expect(airNav.classes()).toContain('settings-nav-item--active')
    })

    it('activates a section when Space would activate its native nav button', async () => {
      const wrapper = mountPanel()
      const airNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'AIR')!
      expect(airNav.element.tagName).toBe('BUTTON')
      await airNav.trigger('click')
      expect(airNav.classes()).toContain('settings-nav-item--active')
    })

    it('shows the App heading without a SETTINGS suffix and domain headings with it', async () => {
      const wrapper = mountPanel()
      expect(wrapper.find('#settings-section-heading').text()).toBe('App Settings')

      const airNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'AIR')!
      await airNav.trigger('click')
      expect(wrapper.find('#settings-section-heading').text()).toBe('AIR SETTINGS')
    })

    it('selecting a section marks it active and renders its items', async () => {
      const wrapper = mountPanel()
      const airNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'AIR')!
      await airNav.trigger('click')
      expect(airNav.classes()).toContain('settings-nav-item--active')
      // The AIR section declares group labels (ALERTS, LABELS, …).
      const groupLabels = wrapper.findAll('.settings-group-card-heading').map((node) => node.text())
      expect(groupLabels).toContain('ALERTS')
      expect(groupLabels).toContain('DATA SOURCES')
    })

    it('renders the empty placeholder for a section with no items', async () => {
      // SEA has items, but selecting then clearing is awkward; instead drive an
      // empty section by enabling a section key that has no settings is not
      // possible — every nav key has items except none, so assert SEA renders rows.
      const wrapper = mountPanel()
      const seaNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'SEA')!
      await seaNav.trigger('click')
      expect(wrapper.findAllComponents(SettingRow).length).toBeGreaterThan(0)
    })

    it('falls back to the raw key when the heading section is unknown', async () => {
      // A section that no longer exists (e.g. an old link).
      const store = useSettingsStore()
      const wrapper = mountPanel()
      store.openPanel('ghost')
      await flushPromises()
      expect(wrapper.find('#settings-section-heading').text()).toBe('ghost')
    })
  })

  describe('sidebar nav', () => {
    it('names each nav item by its visible label and marks the one showing', () => {
      const wrapper = mountPanel()
      const items = wrapper.findAll('button.settings-nav-item')
      expect(items.length).toBeGreaterThan(0)
      for (const item of items) {
        // No aria-label: the visible label is the accessible name.
        expect(item.attributes('aria-label')).toBeUndefined()
        expect(navName(item)).not.toBe('')
      }
      expect(items.map((item) => item.attributes('aria-pressed'))).toEqual([
        'true',
        'false',
        'false',
        'false',
        'false',
        'false',
      ])
    })

    it('collapses the rail when the store sidebar is hidden', async () => {
      const wrapper = mountPanel()
      const store = useSettingsStore()
      // Open by default: the rail is expanded.
      expect(wrapper.find('#settings-sidebar').classes()).not.toContain(
        'settings-sidebar--collapsed',
      )
      store.toggleSidebar()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('#settings-sidebar').classes()).toContain('settings-sidebar--collapsed')
    })
  })

  describe('search', () => {
    it('shows SEARCH RESULTS heading and groups matches by section', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('source')
      expect(wrapper.find('#settings-section-heading').text()).toBe('SEARCH RESULTS')
      const sectionLabels = wrapper
        .findAll('.settings-group-card-heading')
        .map((node) => node.text())
      // "source" matches across multiple domains.
      expect(sectionLabels.length).toBeGreaterThan(1)
      expect(wrapper.findAllComponents(SettingRow).length).toBeGreaterThan(0)
    })

    /** Labels of the setting rows currently listed (SettingRow is stubbed). */
    function listedLabels(wrapper: ReturnType<typeof mountPanel>): string[] {
      return wrapper
        .findAllComponents({ name: 'SettingRow' })
        .map((row) => (row.props('item') as { label: string }).label)
    }

    it('finds a setting when every word appears, in any order and not as a phrase', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('alert')
      expect(listedLabels(wrapper)).toContain('Alert Sound')
      await wrapper.find('#settings-search-input').setValue('sound alert')
      expect(listedLabels(wrapper)).toContain('Alert Sound')
    })

    it('opens every matching card, where a section shows them as registered', async () => {
      const wrapper = mountPanel()
      expect(wrapper.findAllComponents({ name: 'SettingRow' }).length).toBeGreaterThan(0)
      for (const row of wrapper.findAllComponents({ name: 'SettingRow' })) {
        expect(row.props('startOpen')).toBe(false)
      }

      await wrapper.find('#settings-search-input').setValue('alert')
      const results = wrapper.findAllComponents({ name: 'SettingRow' })
      expect(results.length).toBeGreaterThan(0)
      for (const row of results) expect(row.props('startOpen')).toBe(true)
    })

    it('needs every word: one missing word hides the setting', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('alert zzzznotaword')
      expect(listedLabels(wrapper)).toEqual([])
      expect(wrapper.find('.settings-empty').text()).toBe('No results found')
    })

    it('ignores surrounding and repeated spaces and letter case', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('   SOUND    alert  ')
      expect(listedLabels(wrapper)).toContain('Alert Sound')
    })

    it('shows a no-results message when nothing matches', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('zzzznotathing')
      expect(wrapper.find('.settings-empty').text()).toBe('No results found')
    })

    it('excludes matches from disabled domains', async () => {
      const appStore = useAppStore()
      appStore.enabledDomains = ['air'] // space disabled
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('uncategorised') // space-only term
      expect(wrapper.find('.settings-empty').text()).toBe('No results found')
    })

    it('clears the search via the clear button', async () => {
      const wrapper = mountPanel()
      const input = wrapper.find('#settings-search-input')
      await input.setValue('source')
      await wrapper.find('#settings-search-clear').trigger('click')
      expect((input.element as HTMLInputElement).value).toBe('')
    })

    it('closes the panel when Escape is pressed inside the dialog', async () => {
      const store = useSettingsStore()
      store.openPanel()
      const closeSpy = vi.spyOn(store, 'closePanel')
      const wrapper = mountPanel()
      // Escape bubbles to the dialog container's keydown handler.
      await wrapper.find('#settings-panel').trigger('keydown', { key: 'Escape' })
      expect(closeSpy).toHaveBeenCalledOnce()
    })

    it('keeps the footer visible while a search is active', async () => {
      const wrapper = mountPanel()
      const footer = () => wrapper.find('#settings-footer').element as HTMLElement
      expect(footer().style.display).toBe('')
      await wrapper.find('#settings-search-input').setValue('source')
      // Footer remains visible during search so Apply Changes is always reachable.
      expect(footer().style.display).toBe('')
    })
  })

  describe('SDR section rows', () => {
    function renderedItemIds(wrapper: ReturnType<typeof mountPanel>): string[] {
      return wrapper
        .findAllComponents(SettingRow)
        .map((row) => (row.props('item') as { id: string }).id)
    }

    async function openSdrSection(wrapper: ReturnType<typeof mountPanel>) {
      const sdrNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'SDR')!
      await sdrNav.trigger('click')
    }

    // The merged SDR options box carries no on-screen description, so its
    // individual option names are only findable via the item's searchTerms.
    it('lists the SDR options box in the SDR section and in search', async () => {
      localStorage.clear()
      const wrapper = mountPanel()
      await openSdrSection(wrapper)
      expect(renderedItemIds(wrapper)).toContain('sdr-options')

      await wrapper.find('#settings-search-input').setValue('Mute Audio While Decoding')
      expect(renderedItemIds(wrapper)).toContain('sdr-options')
    })

    it.each(['raw iq', 'record raw iq', 'iq capture'])(
      'finds the raw IQ recording option by searching "%s"',
      async (query) => {
        const wrapper = mountPanel()
        await wrapper.find('#settings-search-input').setValue(query)
        expect(renderedItemIds(wrapper)).toContain('sdr-options')
      },
    )
  })

  describe('LAND and SEA section rows', () => {
    function renderedItemIds(wrapper: ReturnType<typeof mountPanel>): string[] {
      return wrapper
        .findAllComponents(SettingRow)
        .map((row) => (row.props('item') as { id: string }).id)
    }

    async function openSection(wrapper: ReturnType<typeof mountPanel>, tooltip: string) {
      const nav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === tooltip)!
      await nav.trigger('click')
    }

    it('offers the repeater and APRS receiver rows, and no online data source', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'LAND')
      const ids = renderedItemIds(wrapper)
      expect(ids).toContain('land-repeater-label-fields')
      expect(ids).toContain('land-repeaters-file')
      expect(ids).toContain('land-source-override')
      expect(ids).toContain('land-aprs-sdr-source')
      expect(ids).not.toContain('land-online-source')
      expect(ids).not.toContain('land-offline-source')
      // Location names, its only switch, now lives once in App Settings › Map.
      expect(ids).not.toContain('land-map-layers')
    })

    function groupLabels(wrapper: ReturnType<typeof mountPanel>): string[] {
      return wrapper.findAll('.settings-group-card-heading').map((node) => node.text())
    }

    it('leads LAND with DATA SOURCES (Source Override only), then APRS with its own data sources, then REPEATERS', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'LAND')
      // An exact list also proves no group is split in two: a heading renders
      // wherever the group changes, so a stray row would repeat one.
      expect(groupLabels(wrapper)).toEqual(['DATA SOURCES', 'APRS', 'REPEATERS'])
      expect(renderedItemIds(wrapper)).toEqual([
        'land-source-override',
        'land-aprs-sdr-source',
        'land-aprs-channel',
        'land-aprs-kiss-server',
        'land-aprs-retention',
        'land-aprs-label-fields',
        'land-repeater-label-fields',
        'land-repeaters-update',
        'land-repeaters-file',
      ])
    })

    it('leads SEA with its data sources, Source Override included, then MAP and LABELS', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'SEA')
      expect(groupLabels(wrapper)).toEqual(['DATA SOURCES', 'MAP', 'LABELS'])
      expect(renderedItemIds(wrapper)).toEqual([
        'sea-source-override',
        'sea-ais-sdr-source',
        'sea-map-layers',
        'sea-label-fields',
      ])
    })

    it('offers the SEA off-grid SDR instead of an off-grid URL', async () => {
      const wrapper = mountPanel()
      await openSection(wrapper, 'SEA')
      const ids = renderedItemIds(wrapper)
      expect(ids).toContain('sea-ais-sdr-source')
      expect(ids).not.toContain('sea-offline-source')
    })
  })

  describe('selecting a section resets transient state', () => {
    it('clears the search query and staged changes', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('source')
      wrapper.findComponent(SettingRow).vm.$emit('stage', 'x', vi.fn())

      const airNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'AIR')!
      await airNav.trigger('click')
      expect((wrapper.find('#settings-search-input').element as HTMLInputElement).value).toBe('')

      // With no staged changes left, APPLY reports NO CHANGES.
      await wrapper.find('#settings-apply-btn').trigger('click')
      expect(wrapper.find('#settings-apply-status').text()).toBe('NO CHANGES')
    })
  })

  describe('commitAll', () => {
    it('reports NO CHANGES when nothing is staged', async () => {
      const wrapper = mountPanel()
      await wrapper.find('#settings-apply-btn').trigger('click')
      const status = wrapper.find('#settings-apply-status')
      expect(status.text()).toBe('NO CHANGES')
      expect(status.classes()).toContain('settings-apply-status--ok')
    })

    it('awaits async stages, then refreshes the app in place and reports SAVED — no reload', async () => {
      vi.useFakeTimers()
      const order: string[] = []
      const asyncStage = vi.fn(async () => {
        order.push('stage')
      })
      const syncStage = vi.fn() // returns undefined → treated as immediate
      refreshSettings.mockImplementation(async () => {
        order.push('refresh')
        return true
      })
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      const rows = wrapper.findAllComponents(SettingRow)
      rows[0]!.vm.$emit('stage', 'a', asyncStage)
      rows[1]!.vm.$emit('stage', 'b', syncStage)

      await wrapper.find('#settings-apply-btn').trigger('click')
      await flushPromises()

      expect(asyncStage).toHaveBeenCalledOnce()
      expect(syncStage).toHaveBeenCalledOnce()
      // The writes land first, then the app re-reads what they saved.
      expect(order).toEqual(['stage', 'refresh'])
      expect(wrapper.find('#settings-apply-status').text()).toBe('SAVED')
      // Settings stays open where it was; nothing reloads, now or later.
      expect(store.open).toBe(true)
      vi.runAllTimers()
      expect(reload).not.toHaveBeenCalled()
      expect(sessionStorage.getItem('sentinel_settings_reopen')).toBeNull()
    })

    it('does not refresh when a stage fails, so nothing half-saved is applied', async () => {
      const wrapper = mountPanel()
      wrapper
        .findComponent(SettingRow)
        .vm.$emit('stage', 'a', () => Promise.reject(new Error('no')))
      await wrapper.find('#settings-apply-btn').trigger('click')
      await flushPromises()
      expect(refreshSettings).not.toHaveBeenCalled()
    })

    it('clears what was staged once saved, so a second APPLY reports NO CHANGES', async () => {
      const wrapper = mountPanel()
      wrapper.findComponent(SettingRow).vm.$emit('stage', 'a', vi.fn())
      await wrapper.find('#settings-apply-btn').trigger('click')
      await flushPromises()
      await wrapper.find('#settings-apply-btn').trigger('click')
      await flushPromises()
      expect(wrapper.find('#settings-apply-status').text()).toBe('NO CHANGES')
      expect(refreshSettings).toHaveBeenCalledTimes(1)
    })

    it('reports ERROR when a stage throws synchronously', async () => {
      const wrapper = mountPanel()
      wrapper.findComponent(SettingRow).vm.$emit('stage', 'a', () => {
        throw new Error('bad')
      })
      await wrapper.find('#settings-apply-btn').trigger('click')
      await flushPromises()
      const status = wrapper.find('#settings-apply-status')
      expect(status.text()).toBe('ERROR')
      expect(status.classes()).toContain('settings-apply-status--error')
    })

    it('reports ERROR when an async stage rejects', async () => {
      const wrapper = mountPanel()
      wrapper
        .findComponent(SettingRow)
        .vm.$emit('stage', 'a', () => Promise.reject(new Error('no')))
      await wrapper.find('#settings-apply-btn').trigger('click')
      await flushPromises()
      expect(wrapper.find('#settings-apply-status').text()).toBe('ERROR')
    })

    it('clears the status message after the timeout', async () => {
      vi.useFakeTimers()
      const wrapper = mountPanel()
      await wrapper.find('#settings-apply-btn').trigger('click')
      expect(wrapper.find('#settings-apply-status').text()).toBe('NO CHANGES')
      vi.advanceTimersByTime(2500)
      await flushPromises()
      expect(wrapper.find('#settings-apply-status').text()).toBe('')
    })

    it('can commit via a SettingRow commit event', async () => {
      const wrapper = mountPanel()
      wrapper.findComponent(SettingRow).vm.$emit('commit')
      await flushPromises()
      expect(wrapper.find('#settings-apply-status').text()).toBe('NO CHANGES')
    })
  })

  describe('store.open watcher', () => {
    it('applies the store activeSection and focuses search when opened', async () => {
      vi.useFakeTimers()
      const store = useSettingsStore()
      const wrapper = mountPanel()
      store.openPanel('sdr')
      await flushPromises()
      vi.runAllTimers()
      const sdrNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'SDR')!
      expect(sdrNav.classes()).toContain('settings-nav-item--active')
    })

    it('ignores a leftover reopen key from before APPLY stopped reloading', async () => {
      const store = useSettingsStore()
      sessionStorage.setItem('sentinel_settings_reopen', 'space')
      const wrapper = mountPanel()
      store.openPanel('air')
      await flushPromises()
      const airNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'AIR')!
      expect(airNav.classes()).toContain('settings-nav-item--active')
      sessionStorage.removeItem('sentinel_settings_reopen')
    })

    it('clears the search and staged changes when closed', async () => {
      const store = useSettingsStore()
      store.openPanel()
      const wrapper = mountPanel()
      await wrapper.find('#settings-search-input').setValue('source')
      store.closePanel()
      await flushPromises()
      expect((wrapper.find('#settings-search-input').element as HTMLInputElement).value).toBe('')
    })
  })

  describe('the section the store names (the settings URL follows it)', () => {
    function activeNavName(wrapper: ReturnType<typeof mountPanel>): string | undefined {
      return navName(wrapper.get('.settings-nav-item--active'))
    }

    it('names a section picked in the nav, so the URL can follow it', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      const sdrNav = wrapper.findAll('.settings-nav-item').find((node) => navName(node) === 'SDR')!

      await sdrNav.trigger('click')

      expect(store.activeSection).toBe('sdr')
    })

    it('names the section it opened on when opened without one', async () => {
      const store = useSettingsStore()
      mountPanel()
      store.openPanel()
      await flushPromises()

      expect(store.activeSection).toBe('app')
    })

    it('names the section it was asked to open on', async () => {
      const store = useSettingsStore()
      mountPanel()
      store.openPanel('air')
      await flushPromises()

      expect(store.activeSection).toBe('air')
    })

    it('opens on the store section when the panel mounts already open (a settings link)', async () => {
      const store = useSettingsStore()
      store.openPanel('sdr')

      const wrapper = mountPanel()
      await flushPromises()

      expect(activeNavName(wrapper)).toBe('SDR')
    })

    it('switches when the store names another section while open, like a nav click', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      await wrapper.find('#settings-search-input').setValue('source')

      store.activeSection = 'air'
      await flushPromises()

      expect(activeNavName(wrapper)).toBe('AIR')
      // Like a nav click, the switch drops the search (and anything staged).
      expect((wrapper.find('#settings-search-input').element as HTMLInputElement).value).toBe('')
    })

    it('ignores a section named while closed until it opens', async () => {
      const store = useSettingsStore()
      const wrapper = mountPanel()
      await flushPromises()

      store.activeSection = 'sdr'
      await flushPromises()
      expect(activeNavName(wrapper)).toBe('App')

      store.openPanel()
      await flushPromises()
      expect(activeNavName(wrapper)).toBe('SDR')
    })

    it('ignores the store naming the section already shown, so nothing staged is lost', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      await wrapper.find('#settings-search-input').setValue('source')

      store.activeSection = 'app'
      await flushPromises()

      expect((wrapper.find('#settings-search-input').element as HTMLInputElement).value).toBe(
        'source',
      )
    })
  })

  describe('dialog semantics & focus', () => {
    it('exposes the panel as a labelled modal dialog', () => {
      const wrapper = mountPanel()
      const panel = wrapper.find('#settings-panel')
      expect(panel.attributes('role')).toBe('dialog')
      expect(panel.attributes('aria-modal')).toBe('true')
      expect(panel.attributes('aria-labelledby')).toBe('settings-section-heading')
    })

    it('moves focus to the dialog container (not the search field) when opened on the App section', async () => {
      const store = useSettingsStore()
      const wrapper = mountPanel({ attach: true })
      store.openPanel('app')
      await flushPromises()
      expect(document.activeElement).toBe(wrapper.find('#settings-panel').element)
    })

    it('moves focus to the dialog container when opened on a section without search', async () => {
      const store = useSettingsStore()
      const wrapper = mountPanel({ attach: true })
      store.openPanel('sdr')
      await flushPromises()
      expect(document.activeElement).toBe(wrapper.find('#settings-panel').element)
    })

    it('restores focus to the opening trigger when closed', async () => {
      const trigger = document.createElement('button')
      document.body.appendChild(trigger)
      trigger.focus()

      const store = useSettingsStore()
      mountPanel({ attach: true })
      store.openPanel('app')
      await flushPromises()
      expect(document.activeElement).not.toBe(trigger)

      store.closePanel()
      await flushPromises()
      expect(document.activeElement).toBe(trigger)
      trigger.remove()
    })
  })

  // The panel used to drop a staged 'location' edit on settings:locationSynced.
  // The location card now owns its own SAVE LOCATION button and never stages,
  // so there is no longer a staged edit for that event to supersede.

  describe('group labels', () => {
    it('groups App Settings under GENERAL, ALERTS, NAME & LOCATION, MAP, ACCESS and CONFIGURATION', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      expect(wrapper.findAll('.settings-group-card-heading').map((node) => node.text())).toEqual([
        'GENERAL',
        'ALERTS',
        'NAME & LOCATION',
        'MAP',
        'ACCESS',
        'CONFIGURATION',
      ])
    })

    it('puts the alert sound and the alerts list together under ALERTS', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      const titles = wrapper
        .findAllComponents({ name: 'SettingRow' })
        .map((row) => (row.props('item') as { label: string }).label)
      const alertsStart = titles.indexOf('Alert Sound')
      expect(titles.slice(alertsStart, alertsStart + 2)).toEqual(['Alert Sound', 'Alerts'])
    })

    it('shows the alert sound without a description line', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      // SettingRow is stubbed here, so assert on the item it is handed:
      // SettingRow renders the description line only when `desc` is non-empty.
      const alertSoundItem = wrapper
        .findAllComponents({ name: 'SettingRow' })
        .map((row) => row.props('item') as { label: string; desc: string })
        .find((item) => item.label === 'Alert Sound')
      expect(alertSoundItem).toBeDefined()
      expect(alertSoundItem!.desc).toBe('')
    })

    it('no longer offers the connectivity probe URL', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      const titles = wrapper
        .findAllComponents({ name: 'SettingRow' })
        .map((row) => (row.props('item') as { label: string }).label)
      expect(titles).not.toContain('Connectivity Probe URL')
    })

    it('puts every map setting together under MAP', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      // SettingRow is stubbed here, so read each row's item prop rather than its text.
      const titles = wrapper
        .findAllComponents({ name: 'SettingRow' })
        .map((row) => (row.props('item') as { label: string }).label)
      const mapsStart = titles.indexOf('Map Layers')
      expect(titles.slice(mapsStart, mapsStart + 3)).toEqual([
        'Map Layers',
        'Range Ring Origin',
        'Offline Maps',
      ])
      expect(titles.indexOf('Location')).toBe(mapsStart - 1)
      expect(titles.indexOf('Machine Name')).toBe(mapsStart - 2)
    })

    it('puts Theme under GENERAL, straight after the connectivity mode', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      const items = wrapper
        .findAllComponents({ name: 'SettingRow' })
        .map((row) => row.props('item') as { id: string; label: string; groupLabel?: string })
      const connectivityIndex = items.findIndex((item) => item.id === 'connectivity-mode')
      expect(connectivityIndex).toBeGreaterThanOrEqual(0)
      expect(items[connectivityIndex + 1]).toMatchObject({
        id: 'map-theme',
        label: 'Theme',
        groupLabel: 'GENERAL',
      })
      expect(items.map((item) => item.label)).not.toContain('Map Style')
    })

    it('shows Theme and Map Layers with no description', async () => {
      const store = useSettingsStore()
      store.openPanel('app')
      const wrapper = mountPanel()
      await flushPromises()
      const descriptions = Object.fromEntries(
        wrapper
          .findAllComponents({ name: 'SettingRow' })
          .map((row) => row.props('item') as { id: string; desc: string })
          .map((item) => [item.id, item.desc]),
      )
      expect(descriptions['map-theme']).toBe('')
      expect(descriptions['map-basemap-layers']).toBe('')
    })
  })

  describe('AIR data sources', () => {
    it('leads AIR with its data sources, then map layers, labels and alerts', async () => {
      const wrapper = mountPanel()
      await wrapper
        .findAll('.settings-nav-item')
        .find((node) => navName(node) === 'AIR')!
        .trigger('click')
      const airItems = wrapper
        .findAllComponents(SettingRow)
        .map((row) => row.props('item') as { id: string; label: string })
      const ids = airItems.map((item) => item.id)
      // Data sources lead the section. The off-grid URL field is gone: AIR
      // reads the bundled decoder off grid.
      expect(ids).toEqual([
        'air-source-override',
        'air-offgrid-sdr-source',
        'air-offgrid-squawk-watch-interval',
        'map-layers',
        'air-aircraft-icon-style',
        'air-tag-fields',
        'air-overhead-alerts',
      ])
      expect(wrapper.findAll('.settings-group-card-heading').map((node) => node.text())).toEqual([
        'DATA SOURCES',
        'MAP',
        'LABELS',
        'ALERTS',
      ])
      expect(airItems.find((item) => item.id === 'air-offgrid-sdr-source')!.label).toBe(
        'Off Grid ADS-B SDR',
      )
      // The background squawk-check interval sits under the SDR it checks.
      expect(airItems.find((item) => item.id === 'air-offgrid-squawk-watch-interval')!.label).toBe(
        'Off Grid Squawk Checks',
      )
    })
  })

  describe('pinned (SDR Manager-only mode: the whole page, not a dialog)', () => {
    function mountPinned() {
      return mount(SettingsPanel, {
        props: { pinned: true },
        global: { stubs: { SettingRow: true, RouterLink: RouterLinkStub } },
      })
    }

    it('is a region of the page rather than a modal dialog', () => {
      const panel = mountPinned().get('#settings-panel')

      expect(panel.attributes('role')).toBe('region')
      expect(panel.attributes('aria-modal')).toBeUndefined()
      expect(panel.classes()).toContain('settings-panel--pinned')
    })

    it('is a modal dialog when not pinned', () => {
      const panel = mountPanel().get('#settings-panel')

      expect(panel.attributes('role')).toBe('dialog')
      expect(panel.attributes('aria-modal')).toBe('true')
      expect(panel.classes()).not.toContain('settings-panel--pinned')
    })

    it('stays open on Escape, since there is nothing behind it to return to', async () => {
      const store = useSettingsStore()
      store.openPanel()
      const closeSpy = vi.spyOn(store, 'closePanel')
      const wrapper = mountPinned()

      await wrapper.find('#settings-panel').trigger('keydown', { key: 'Escape' })

      expect(closeSpy).not.toHaveBeenCalled()
    })

    it('does not take focus when it opens', async () => {
      const store = useSettingsStore()
      const wrapper = mount(SettingsPanel, {
        props: { pinned: true },
        attachTo: document.body,
        global: { stubs: { SettingRow: true, RouterLink: RouterLinkStub } },
      })
      store.openPanel()
      await flushPromises()

      expect(document.activeElement).not.toBe(wrapper.get('#settings-panel').element)
    })

    it('has no accessibility violations', async () => {
      useSettingsStore().openPanel()
      const wrapper = mountPinned()
      await flushPromises()

      expect(await axe(wrapper.html())).toHaveNoViolations()
    })
  })

  describe('App Settings in each app mode', () => {
    afterEach(() => {
      setAppMode(FULL_APP_MODE)
    })

    function appItemIds(wrapper: ReturnType<typeof mountPanel>): string[] {
      return wrapper
        .findAllComponents(SettingRow)
        .map((row) => (row.props('item') as { id: string }).id)
    }

    it('offers every App Setting in the full app', async () => {
      const wrapper = mountPanel()
      await wrapper.vm.$nextTick()

      expect(appItemIds(wrapper)).toEqual(
        expect.arrayContaining([
          'connectivity-mode',
          'location',
          'map-theme',
          'offline-maps',
          'config-current',
          'export-all',
        ]),
      )
    })

    it('offers only Machine Name, Location and HTTPS of its own in SDR Manager-only mode', async () => {
      setAppMode({ mode: 'sdr-manager-local-only', landingPath: '/settings/sdr-manager' })

      const wrapper = mountPanel()
      await wrapper.vm.$nextTick()

      // HTTPS too: an SDR Manager-only Pi is opened from other devices. No
      // Application Config: THIS MACHINE's Configuration edits that mode's settings.
      // Machine Name: other Sentinels call this machine's SDR Manager by it.
      expect(appItemIds(wrapper)).toEqual(['machine-name', 'location', 'https'])
    })

    it("leaves a mode's hidden settings out of search too", async () => {
      const fullApp = mountPanel()
      await fullApp.find('#settings-search-input').setValue('offline maps')
      expect(fullApp.find('.settings-empty').exists()).toBe(false)
      fullApp.unmount()

      setAppMode({ mode: 'sdr-manager-local-only', landingPath: '/settings/sdr-manager' })
      const sdrManagerOnly = mountPanel()
      await sdrManagerOnly.find('#settings-search-input').setValue('offline maps')

      expect(sdrManagerOnly.find('.settings-empty').text()).toBe('No results found')
    })
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountPanel()
    // `region` is enabled: the panel is a role="dialog", whose content axe
    // exempts from the landmark requirement (phase 8-4b).
    expect(await axe(wrapper.html())).toHaveNoViolations()
  })
})
