import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { axe } from 'jest-axe'
import {
  registerSettingsSection,
  resetSettingsRegistryForTests,
} from '@sentinel/shell-api/shell/settingsRegistry'
import { SDR_MANAGER_SETTINGS_SECTION } from '@sentinel/shell-api/shell/sdrManagerSettingsSection'

// The panel and the two sync composables have their own specs; here they only
// have to be used. The panel stand-in shows whether it was pinned.
vi.mock('@/components/shared/SettingsPanel.vue', () => ({
  default: defineComponent({
    name: 'SettingsPanel',
    props: { pinned: { type: Boolean, default: false } },
    setup: (props) => () =>
      h(
        'section',
        { class: 'settings-panel-stub', 'aria-label': 'Settings' },
        String(props.pinned),
      ),
  }),
}))
const routeSync = vi.hoisted(() => vi.fn())
const configFileSync = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useSettingsRouteSync', () => ({ useSettingsRouteSync: routeSync }))
vi.mock('@/composables/useConfigFileSync', () => ({ useConfigFileSync: configFileSync }))
// No router here: the shell reads the route only to know whether the guide is
// open. Cases are on the Settings page unless they set another route name.
const currentRoute = vi.hoisted(() => ({ name: 'settings' }))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => currentRoute,
}))
// The guide has its own markdown and network; here it only has to be shown.
// `__esModule` lets Vue's async loader take `default` without probing other
// exports, which a vitest mock refuses.
vi.mock('@/guide/GuideRouteView.vue', () => ({
  __esModule: true,
  default: defineComponent({
    name: 'GuideRouteView',
    props: { pinned: { type: Boolean, default: false } },
    setup: (props) => () => h('article', { class: 'guide-route-view-stub' }, String(props.pinned)),
  }),
}))

// The guide link reads the docs store and needs a router; it has its own spec.
vi.mock('@/components/shared/GuideLinkButton.vue', () => ({
  default: defineComponent({ name: 'GuideLinkButton', setup: () => () => null }),
}))

import SdrManagerOnlyShell from './SdrManagerOnlyShell.vue'

enableAutoUnmount(afterEach)

describe('SdrManagerOnlyShell', () => {
  beforeEach(() => {
    resetSettingsRegistryForTests()
    routeSync.mockClear()
    configFileSync.mockClear()
    currentRoute.name = 'settings'
    document.title = ''
  })
  afterEach(() => {
    resetSettingsRegistryForTests()
  })

  describe('with SDR Manager for this machine registered', () => {
    beforeEach(() => {
      registerSettingsSection(SDR_MANAGER_SETTINGS_SECTION)
    })

    it('shows the Settings page pinned in place of the map', () => {
      const wrapper = mount(SdrManagerOnlyShell)

      expect(wrapper.get('main#main .settings-panel-stub').text()).toBe('true')
      expect(wrapper.find('.guide-route-view-stub').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('SDR MANAGER IS NOT RUNNING')
    })

    it('shows the getting-started guide pinned in place of Settings while /getting-started/ is open', async () => {
      currentRoute.name = 'doc'

      const wrapper = mount(SdrManagerOnlyShell)
      // The guide is loaded on demand, so it appears once its chunk resolves.
      await flushPromises()

      expect(wrapper.get('main#main .guide-route-view-stub').text()).toBe('true')
      expect(wrapper.find('.settings-panel-stub').exists()).toBe(false)
    })

    it('has no axe violations', async () => {
      const wrapper = mount(SdrManagerOnlyShell, { attachTo: document.body })

      expect(await axe(document.body)).toHaveNoViolations()
      wrapper.unmount()
    })
  })

  describe('without it (its container is stopped or still starting)', () => {
    it('says SDR Manager is not running instead of opening on App Settings', () => {
      registerSettingsSection({ key: 'app', label: 'App Settings', order: 0, domain: false })

      const wrapper = mount(SdrManagerOnlyShell)

      expect(wrapper.find('.settings-panel-stub').exists()).toBe(false)
      expect(wrapper.get('main#main [role="alert"]').text()).toContain('SDR MANAGER IS NOT RUNNING')
    })

    it('still opens the guide, which needs no SDR Manager', async () => {
      currentRoute.name = 'doc'

      const wrapper = mount(SdrManagerOnlyShell)
      await flushPromises()

      expect(wrapper.find('.guide-route-view-stub').exists()).toBe(true)
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    })

    it('has no axe violations', async () => {
      const wrapper = mount(SdrManagerOnlyShell, { attachTo: document.body })

      expect(await axe(document.body)).toHaveNoViolations()
      wrapper.unmount()
    })
  })

  it('has a skip link to the main content and the SDR Manager-only nav bar', () => {
    const wrapper = mount(SdrManagerOnlyShell)

    expect(wrapper.get('a.skip-link').attributes('href')).toBe('#main')
    expect(wrapper.get('header#nav #logo-img').attributes('alt')).toBe('SENTINEL')
  })

  it('keeps the URL and the panel in step, and follows hand-edits of the config file', () => {
    mount(SdrManagerOnlyShell)

    expect(routeSync).toHaveBeenCalledOnce()
    expect(configFileSync).toHaveBeenCalledOnce()
  })

  it('titles the page after the mode', () => {
    mount(SdrManagerOnlyShell)

    expect(document.title).toBe('SENTINEL — SDR MANAGER')
  })
})
