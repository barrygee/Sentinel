import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, reactive, ref, nextTick } from 'vue'
import { axe } from 'jest-axe'

// ---- Shared mock state ----------------------------------------------------
const shared = vi.hoisted(() => ({
  locationUnavailable: null as null | { value: boolean },
  startGps: null as null | ReturnType<typeof vi.fn>,
  hydrateFromConfig: null as null | ReturnType<typeof vi.fn>,
  airStart: null as null | ReturnType<typeof vi.fn>,
  spaceStart: null as null | ReturnType<typeof vi.fn>,
  route: null as null | { path: string; name?: string; meta: { domain?: string } },
}))

// Controllable route so isSdrRoute (and its watch) can be driven. A section
// route carries its id as `meta.domain` (from the section registry); setRoute
// keeps the two in step the way vue-router would.
function setRoute(path: string): void {
  const section = path.split('/').filter(Boolean)[0]
  const sectionIds = ['air', 'space', 'sea', 'comms', 'sdr']
  shared.route!.path = path
  shared.route!.meta = section && sectionIds.includes(section) ? { domain: section } : {}
  // The Settings page is the named `settings` route, as in router/index.ts.
  shared.route!.name =
    section === 'settings' ? 'settings' : section === 'getting-started' ? 'doc' : undefined
}

vi.mock('vue-router', () => ({
  useRoute: () => {
    if (!shared.route) shared.route = reactive({ path: '/air/', meta: { domain: 'air' } })
    return shared.route
  },
}))

// The Settings page ↔ panel sync is tested on its own (useSettingsRouteSync.spec).
const settingsRouteSync = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useSettingsRouteSync', () => ({ useSettingsRouteSync: settingsRouteSync }))

vi.mock('@sentinel/map-kit/composables/useUserLocation', async () => {
  const { ref: vueRef } = await import('vue')
  const locationUnavailable = vueRef(false)
  shared.locationUnavailable = locationUnavailable as unknown as { value: boolean }
  return {
    useUserLocation: () => {
      shared.startGps = vi.fn()
      shared.hydrateFromConfig = vi.fn().mockResolvedValue(undefined)
      return {
        locationUnavailable,
        start: shared.startGps,
        hydrateFromConfig: shared.hydrateFromConfig,
      }
    },
  }
})

const hydrateRingOrigin = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('@sentinel/map-kit/composables/useRangeRingOrigin', () => ({
  useRangeRingOrigin: () => ({ hydrateFromConfig: hydrateRingOrigin }),
}))

vi.mock('@sentinel/section-air/composables/useAirAlertsService', () => ({
  useAirAlertsService: () => {
    shared.airStart = vi.fn()
    return { start: shared.airStart }
  },
}))

vi.mock('@sentinel/section-space/composables/useSpaceAlertsService', () => ({
  useSpaceAlertsService: () => {
    shared.spaceStart = vi.fn()
    return { start: shared.spaceStart }
  },
}))

// ExportAllControl is imported by SettingRow → SettingsPanel → App. App stubs
// SettingsPanel at the component level, so ExportAllControl is never exercised
// here. Mocking it at module level prevents a v8 coverage merge artifact that
// makes ExportAllControl.vue appear partially uncovered in the global report.
vi.mock('@/components/shared/settings/ExportAllControl.vue', () => ({
  default: { name: 'ExportAllControl' },
}))

// ---- Child stubs ----------------------------------------------------------
let sidebarSpies: {
  toggle: ReturnType<typeof vi.fn>
  hide: ReturnType<typeof vi.fn>
  switchTab: ReturnType<typeof vi.fn>
  openRadioTab: ReturnType<typeof vi.fn>
  closeRadioTab: ReturnType<typeof vi.fn>
}
let sidebarOpenRef: ReturnType<typeof ref<boolean>>

const MapSidebarStub = defineComponent({
  name: 'MapSidebar',
  props: { hideTabs: { type: Boolean, default: false } },
  setup(props, { slots, expose }) {
    sidebarSpies = {
      toggle: vi.fn(),
      hide: vi.fn(),
      switchTab: vi.fn(),
      openRadioTab: vi.fn(),
      closeRadioTab: vi.fn(),
    }
    sidebarOpenRef = ref(false)
    expose({
      ...sidebarSpies,
      get open() {
        return sidebarOpenRef.value
      },
    })
    return () =>
      h('div', { class: 'map-sidebar-stub', 'data-hide-tabs': String(props.hideTabs) }, [
        slots.radio?.(),
      ])
  },
})

let footerProps: { sidebarOpen: boolean; hasRightMenu: boolean; activeSectionId?: string } | null =
  null
const AppFooterStub = defineComponent({
  name: 'AppFooter',
  props: {
    sidebarOpen: { type: Boolean, default: false },
    hasRightMenu: { type: Boolean, default: false },
    activeSectionId: { type: String, default: undefined },
  },
  emits: ['toggle-sidebar'],
  setup(props, { emit }) {
    footerProps = props
    // Render a <footer> (contentinfo landmark) wrapping the toggle button, so
    // the stub faithfully reflects the real AppFooter's landmark — the App
    // accessibility test enables the `region` rule (phase 8-3). The button
    // maps a click to the toggle-sidebar emit App listens for.
    return () =>
      h('footer', { class: 'footer-stub-region' }, [
        h('button', {
          class: 'footer-stub',
          'aria-label': 'Toggle sidebar',
          onClick: () => emit('toggle-sidebar'),
        }),
      ])
  },
})

const InertStub = defineComponent({ name: 'InertStub', setup: () => () => h('div') })

// RouterLink stub: renders an anchor carrying the resolved attrs App sets so the
// v-for over navDomains is assertable.
const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: { to: { type: String, default: '' }, dataDomain: { type: String, default: '' } },
  setup(props, { slots }) {
    // Vue normalises the `data-domain` attribute onto the camelCased prop.
    return () =>
      h(
        'a',
        { href: props.to, class: 'nav-link', 'data-domain': props.dataDomain },
        slots.default?.(),
      )
  },
})

// App.vue's onMounted fetches offline-map status/regions unconditionally (so a
// queued/running download resumes polling from app bootstrap) — stub the API
// module so that round trip is deterministic rather than an unmocked `fetch`.
const offlineMapsApiMock = vi.hoisted(() => ({
  getOfflineMapStatus: vi.fn(),
  listOfflineRegions: vi.fn(),
}))
vi.mock('@sentinel/shell-api/services/offlineMapsApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sentinel/shell-api/services/offlineMapsApi')>()),
  getOfflineMapStatus: offlineMapsApiMock.getOfflineMapStatus,
  listOfflineRegions: offlineMapsApiMock.listOfflineRegions,
}))

import App from './App.vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useNotificationsStore } from '@sentinel/shell-api/stores/notifications'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'
import { registerAllSections } from '@/test/registerSections'

// App reads the section registry (nav, routes, radio pane) as it sets up;
// main.ts fills it before mounting, so the spec does too.
await registerAllSections()

function mountApp(options: { attach?: boolean } = {}) {
  return mount(App, {
    // Attach to the document only when a test asserts real focus movement
    // (jsdom only tracks document.activeElement for connected elements).
    attachTo: options.attach ? document.body : undefined,
    global: {
      stubs: {
        MapSidebar: MapSidebarStub,
        AppFooter: AppFooterStub,
        SettingsPanel: InertStub,
        SdrTabPanel: InertStub,
        RouterLink: RouterLinkStub,
        RouterView: InertStub,
      },
    },
  })
}

enableAutoUnmount(afterEach)

describe('App', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    shared.route = reactive({ path: '/air/', meta: { domain: 'air' } })
    if (shared.locationUnavailable) shared.locationUnavailable.value = false
    footerProps = null
    localStorage.clear()
    document.body.innerHTML = ''
    offlineMapsApiMock.getOfflineMapStatus.mockResolvedValue({
      basemap_available: true,
      basemap_max_zoom: 14,
      free_bytes: 0,
      used_bytes: 0,
      sources_configured: true,
      pmtiles_available: true,
      tiers_version: 'v1',
      avg_tile_bytes: { basemap: {} },
    })
    offlineMapsApiMock.listOfflineRegions.mockResolvedValue([])
  })

  describe('mount lifecycle', () => {
    it('hydrates location from config, then starts GPS and the alert services', async () => {
      mountApp()
      await flushPromises()
      expect(shared.hydrateFromConfig).toHaveBeenCalled()
      // The ring origin follows the operator to another browser the same way
      // the location does.
      expect(hydrateRingOrigin).toHaveBeenCalled()
      expect(shared.startGps).toHaveBeenCalled()
      expect(shared.airStart).toHaveBeenCalled()
      expect(shared.spaceStart).toHaveBeenCalled()
    })

    it('fetches offline-map status and regions so a running download resumes polling from app bootstrap', async () => {
      mountApp()
      await flushPromises()
      expect(offlineMapsApiMock.getOfflineMapStatus).toHaveBeenCalled()
      expect(offlineMapsApiMock.listOfflineRegions).toHaveBeenCalled()
      expect(useOfflineMapsStore().status).toMatchObject({ tiers_version: 'v1' })
    })
  })

  describe('settings refreshed in place', () => {
    it('re-reads the location, then the ring origin, when the settings change under the app', async () => {
      mountApp()
      await flushPromises()
      shared.hydrateFromConfig!.mockClear()
      hydrateRingOrigin.mockClear()
      const order: string[] = []
      shared.hydrateFromConfig!.mockImplementation(async () => {
        order.push('location')
      })
      hydrateRingOrigin.mockImplementation(async () => {
        order.push('ring origin')
      })

      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()

      expect(order).toEqual(['location', 'ring origin'])
    })
  })

  describe('nav logo', () => {
    it('serves the white artwork — the chrome is dark, always', () => {
      expect(mountApp().get('#logo-img').attributes('src')).toBe('/assets/logo.svg')
    })
  })

  describe('navigation domains', () => {
    it('renders a nav link per enabled domain with its label and data-domain', () => {
      const app = useAppStore()
      app.enabledDomains = ['air', 'sdr']
      const wrapper = mountApp()
      // Scope to the desktop nav rail to avoid counting the mobile overlay links.
      const navRight = wrapper.find('#nav-right')
      const links = navRight.findAll('a')
      const domains = links.map((link) => link.attributes('data-domain'))
      expect(domains).toEqual(['air', 'sdr'])
      expect(links.map((link) => link.text())).toEqual(['AIR', 'SDR'])
      expect(links[0]!.attributes('href')).toBe('/air/')
    })

    it('omits domains that are not enabled', () => {
      const app = useAppStore()
      app.enabledDomains = ['space']
      const wrapper = mountApp()
      const navRight = wrapper.find('#nav-right')
      const links = navRight.findAll('a')
      expect(links).toHaveLength(1)
      expect(links[0]!.attributes('data-domain')).toBe('space')
    })

    it('mirrors enabled domains in the mobile overlay nav', () => {
      const app = useAppStore()
      app.enabledDomains = ['air', 'sdr']
      const wrapper = mountApp()
      const overlay = wrapper.find('#nav-overlay')
      const links = overlay.findAll('a')
      expect(links.map((link) => link.attributes('data-domain'))).toEqual(['air', 'sdr'])
    })
  })

  describe('mobile burger menu', () => {
    it('toggles the overlay open and closed when the burger button is clicked', async () => {
      const wrapper = mountApp()
      const btn = wrapper.find('#nav-burger-btn')
      expect(btn.attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('#nav-overlay').classes()).not.toContain('nav-overlay-open')

      await btn.trigger('click')
      expect(btn.attributes('aria-expanded')).toBe('true')
      expect(wrapper.find('#nav-overlay').classes()).toContain('nav-overlay-open')

      await btn.trigger('click')
      expect(btn.attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('#nav-overlay').classes()).not.toContain('nav-overlay-open')
    })

    it('closes the overlay when Escape is pressed inside it', async () => {
      const wrapper = mountApp()
      await wrapper.find('#nav-burger-btn').trigger('click')
      expect(wrapper.find('#nav-overlay').classes()).toContain('nav-overlay-open')

      await wrapper.find('#nav-overlay').trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('#nav-overlay').classes()).not.toContain('nav-overlay-open')
    })

    it('closes the overlay when a link inside it is clicked', async () => {
      const app = useAppStore()
      app.enabledDomains = ['air']
      const wrapper = mountApp()
      await wrapper.find('#nav-burger-btn').trigger('click')
      expect(wrapper.find('#nav-overlay').classes()).toContain('nav-overlay-open')

      await wrapper.find('#nav-overlay a').trigger('click')
      expect(wrapper.find('#nav-overlay').classes()).not.toContain('nav-overlay-open')
    })

    it('closes the overlay on route change', async () => {
      const wrapper = mountApp()
      await wrapper.find('#nav-burger-btn').trigger('click')
      expect(wrapper.find('#nav-overlay').classes()).toContain('nav-overlay-open')

      setRoute('/space/')
      await nextTick()
      expect(wrapper.find('#nav-overlay').classes()).not.toContain('nav-overlay-open')
    })

    it('sets data-nav-open on body when open and removes it when closed', async () => {
      const wrapper = mountApp()
      await wrapper.find('#nav-burger-btn').trigger('click')
      expect(document.body.hasAttribute('data-nav-open')).toBe(true)

      await wrapper.find('#nav-burger-btn').trigger('click')
      expect(document.body.hasAttribute('data-nav-open')).toBe(false)
    })

    it('opens the settings panel and closes the overlay when the settings button is clicked', async () => {
      const { useSettingsStore } = await import('@sentinel/shell-api/stores/settings')
      const settings = useSettingsStore()
      const openSpy = vi.spyOn(settings, 'openPanel')

      const wrapper = mountApp()
      await wrapper.find('#nav-burger-btn').trigger('click')
      expect(wrapper.find('#nav-overlay').classes()).toContain('nav-overlay-open')

      await wrapper.find('.nav-overlay-settings-btn').trigger('click')
      expect(wrapper.find('#nav-overlay').classes()).not.toContain('nav-overlay-open')
      expect(openSpy).toHaveBeenCalled()
    })
  })

  describe('SDR route reaction', () => {
    it('opens the radio tab when navigating to an SDR route and closes it when leaving', async () => {
      const wrapper = mountApp()
      await flushPromises()
      expect(wrapper.find('.map-sidebar-stub').attributes('data-hide-tabs')).toBe('false')

      setRoute('/sdr/')
      await nextTick()
      expect(sidebarSpies.openRadioTab).toHaveBeenCalled()
      expect(wrapper.find('.map-sidebar-stub').attributes('data-hide-tabs')).toBe('true')

      setRoute('/air/')
      await nextTick()
      expect(sidebarSpies.closeRadioTab).toHaveBeenCalled()
    })
  })

  describe('document-event tab switching', () => {
    it('switches to the search tab on air-open-search and open-space-search', async () => {
      mountApp()
      document.dispatchEvent(new CustomEvent('air-open-search'))
      document.dispatchEvent(new CustomEvent('open-space-search'))
      expect(sidebarSpies.switchTab).toHaveBeenCalledTimes(2)
      expect(sidebarSpies.switchTab).toHaveBeenCalledWith('search')
    })

    it('opens the search tab when a vessel or a port is clicked on the Sea map', async () => {
      mountApp()
      document.dispatchEvent(new CustomEvent('sea-open-vessel', { detail: { mmsi: '1' } }))
      expect(sidebarSpies.switchTab).toHaveBeenCalledWith('search')
      sidebarSpies.switchTab.mockClear()
      document.dispatchEvent(new CustomEvent('sea-open-port', { detail: { locode: 'GBSOU' } }))
      expect(sidebarSpies.switchTab).toHaveBeenCalledExactlyOnceWith('search')
    })

    it('opens the search tab when an APRS station is clicked on the Comms map', async () => {
      // The pane itself expands the matching row; App only owns the sidebar.
      mountApp()
      document.dispatchEvent(
        new CustomEvent('aprs-station-selected', { detail: { callsign: 'M0ABC-9' } }),
      )
      expect(sidebarSpies.switchTab).toHaveBeenCalledWith('search')
    })

    it('hides the sidebar when a section wants the map under it seen', () => {
      mountApp()
      document.dispatchEvent(new CustomEvent('sentinel:hide-sidebar'))
      expect(sidebarSpies.hide).toHaveBeenCalledOnce()
      expect(sidebarSpies.switchTab).not.toHaveBeenCalled()
    })

    it('opens the search tab on comms-open-repeater, so the clicked marker’s row is on screen', () => {
      mountApp()
      document.dispatchEvent(
        new CustomEvent('comms-open-repeater', { detail: { callsign: 'GB3NR' } }),
      )
      expect(sidebarSpies.switchTab).toHaveBeenCalledExactlyOnceWith('search')
    })
  })

  describe('footer ↔ sidebar wiring', () => {
    it('passes the sidebar open state down and toggles the sidebar on footer request', async () => {
      const wrapper = mountApp()
      expect(footerProps!.sidebarOpen).toBe(false)
      sidebarOpenRef.value = true
      await nextTick()
      expect(footerProps!.sidebarOpen).toBe(true)

      await wrapper.find('.footer-stub').trigger('click')
      expect(sidebarSpies.toggle).toHaveBeenCalled()
    })

    it('tells the footer a right menu exists on Air, Space and Sea, but not on other routes', async () => {
      mountApp() // starts on /air/
      expect(footerProps!.hasRightMenu).toBe(true)

      setRoute('/space/')
      await nextTick()
      expect(footerProps!.hasRightMenu).toBe(true)

      setRoute('/sea/')
      await nextTick()
      expect(footerProps!.hasRightMenu).toBe(true)

      setRoute('/sdr/')
      await nextTick()
      expect(footerProps!.hasRightMenu).toBe(false)

      setRoute('/unknown/')
      await nextTick()
      expect(footerProps!.hasRightMenu).toBe(false)
    })
  })

  describe('active section for the footer', () => {
    it("tells the footer which section is on screen, from the route's section id", async () => {
      mountApp() // starts on /air/
      expect(footerProps!.activeSectionId).toBe('air')

      setRoute('/sdr/')
      await nextTick()
      expect(footerProps!.activeSectionId).toBe('sdr')

      setRoute('/unknown/')
      await nextTick()
      expect(footerProps!.activeSectionId).toBe('')
    })
  })

  describe('server-pushed alerts', () => {
    it('opens the alerts stream once the app is mounted', async () => {
      const notifications = useNotificationsStore()
      const connectSpy = vi.spyOn(notifications, 'connectStream').mockImplementation(() => {})
      expect(connectSpy).not.toHaveBeenCalled()
      mountApp()
      await flushPromises()
      expect(connectSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('location-unavailable notification', () => {
    it('adds an alert when location becomes unavailable and dismisses it on recovery', async () => {
      const notifications = useNotificationsStore()
      const addSpy = vi.spyOn(notifications, 'add')
      const dismissSpy = vi.spyOn(notifications, 'dismiss')
      mountApp()
      // Immediate watch ran with `false` → no notification yet.
      expect(addSpy).not.toHaveBeenCalled()

      shared.locationUnavailable!.value = true
      await nextTick()
      expect(addSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'system', title: 'LOCATION UNAVAILABLE' }),
      )
      const notifId = addSpy.mock.results[0]!.value as string

      shared.locationUnavailable!.value = false
      await nextTick()
      expect(dismissSpy).toHaveBeenCalledWith(notifId)
    })

    it('shows the alert immediately when location is already unavailable at mount', async () => {
      shared.locationUnavailable!.value = true
      const notifications = useNotificationsStore()
      const addSpy = vi.spyOn(notifications, 'add')
      mountApp()
      await nextTick()
      expect(addSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('screen-reader announcer', () => {
    it('speaks a new notification through the polite live region', async () => {
      const notifications = useNotificationsStore()
      const wrapper = mountApp()
      notifications.add({ title: 'Pass', detail: 'ISS overhead' })
      await nextTick()
      expect(wrapper.find('[role="status"][aria-live="polite"]').text()).toBe('Pass. ISS overhead')
    })

    it('speaks an emergency notification through the assertive live region', async () => {
      const notifications = useNotificationsStore()
      const wrapper = mountApp()
      notifications.add({ type: 'emergency', title: 'Squawk 7700' })
      await nextTick()
      expect(wrapper.find('[role="alert"][aria-live="assertive"]').text()).toBe('Squawk 7700')
      // The polite region is left untouched for an assertive alert.
      expect(wrapper.find('[role="status"][aria-live="polite"]').text()).toBe('')
    })

    it('ignores a null announcement signal (no spurious update)', async () => {
      const notifications = useNotificationsStore()
      const wrapper = mountApp()
      notifications.add({ title: 'First' })
      await nextTick()
      notifications.liveAnnouncement = null
      await nextTick()
      // The polite region keeps the last real message; the null is a no-op.
      expect(wrapper.find('[role="status"][aria-live="polite"]').text()).toBe('First')
    })
  })

  describe('app shell accessibility', () => {
    it('renders a skip-to-content link as the first element targeting the main region', () => {
      const wrapper = mountApp()
      const skipLink = wrapper.find('a.skip-link')
      expect(skipLink.exists()).toBe(true)
      expect(skipLink.attributes('href')).toBe('#main')
      expect(skipLink.text()).toBe('Skip to main content')
      // It must be the very first node so it's the first stop in the tab order.
      expect(wrapper.element.firstElementChild).toBe(skipLink.element)
    })

    it('wraps the routed view in a focusable <main id="main"> landmark', () => {
      const wrapper = mountApp()
      const main = wrapper.find('main#main')
      expect(main.exists()).toBe(true)
      expect(main.attributes('tabindex')).toBe('-1')
    })

    it('names the desktop domain nav landmark', () => {
      const wrapper = mountApp()
      expect(wrapper.find('#nav-right').attributes('aria-label')).toBe('Domains')
    })

    it('gives the mobile overlay nav a distinct accessible name', () => {
      const wrapper = mountApp()
      expect(wrapper.find('#nav-overlay').attributes('aria-label')).toBe('Mobile domain navigation')
    })

    it('wraps the sidebar in a named complementary landmark', () => {
      const wrapper = mountApp()
      const sidebarRegion = wrapper.find('aside.app-sidebar-region')
      expect(sidebarRegion.exists()).toBe(true)
      expect(sidebarRegion.attributes('aria-label')).toBe('Map controls')
      // The sidebar itself renders inside the landmark.
      expect(sidebarRegion.find('.map-sidebar-stub').exists()).toBe(true)
    })

    it('sets a per-view document title on mount and updates it on navigation', async () => {
      mountApp()
      expect(document.title).toBe('SENTINEL — AIR')

      setRoute('/sdr/')
      await nextTick()
      expect(document.title).toBe('SENTINEL — SDR')
    })

    it('falls back to the bare app title for an unrecognised route', async () => {
      mountApp()
      setRoute('/unknown/')
      await nextTick()
      expect(document.title).toBe('SENTINEL')
    })

    it('falls back to the bare app title for the segment-less root path', async () => {
      mountApp()
      // '/'.split('/') has no truthy segment → titleForPath's `?? ''` fallback.
      setRoute('/')
      await nextTick()
      expect(document.title).toBe('SENTINEL')
    })

    it('keeps the Settings page and the settings panel in step from setup', () => {
      mountApp()
      expect(settingsRouteSync).toHaveBeenCalledTimes(1)
    })

    it('titles the Settings page', async () => {
      mountApp()
      setRoute('/settings/sdr')
      await nextTick()
      expect(document.title).toBe('SENTINEL — SETTINGS')
    })

    it('titles the guide page "GETTING STARTED" until the guide adds its tab', async () => {
      mountApp()
      setRoute('/getting-started/sdr-manager-only')
      await nextTick()
      expect(document.title).toBe('SENTINEL — GETTING STARTED')
    })

    it('leaves focus to the guide page when navigating to it', async () => {
      const wrapper = mountApp({ attach: true })
      const main = wrapper.get('#main').element
      setRoute('/getting-started/sdr-manager-only')
      await nextTick()
      await nextTick()
      expect(document.activeElement).not.toBe(main)
    })

    it('makes the map controls inert while the guide page covers the map, and only then', async () => {
      const wrapper = mountApp()
      const aside = () => wrapper.get('aside[aria-label="Map controls"]')
      expect(aside().attributes('inert')).toBeUndefined()

      setRoute('/getting-started/')
      await nextTick()
      expect(aside().attributes('inert')).toBeDefined()

      setRoute('/sdr/')
      await nextTick()
      expect(aside().attributes('inert')).toBeUndefined()
    })

    it('does not make the map controls inert on the Settings page', async () => {
      const wrapper = mountApp()
      setRoute('/settings/app')
      await nextTick()
      expect(wrapper.get('aside[aria-label="Map controls"]').attributes('inert')).toBeUndefined()
    })

    it('leaves focus to the settings panel when navigating to the Settings page', async () => {
      const wrapper = mountApp({ attach: true })
      const main = wrapper.get('#main').element

      setRoute('/settings/app')
      await nextTick()
      await nextTick()

      // The panel is a dialog that focuses itself; main must not pull focus away.
      expect(document.activeElement).not.toBe(main)
    })

    it('does not move focus on initial mount but moves it to main on navigation', async () => {
      const wrapper = mountApp({ attach: true })
      const main = wrapper.get('#main').element
      // Immediate watch ran (previousPath undefined) → focus must NOT have moved.
      expect(document.activeElement).not.toBe(main)

      setRoute('/space/')
      await nextTick() // route watcher runs, schedules the focus() on nextTick
      await nextTick() // inner nextTick callback runs
      expect(document.activeElement).toBe(main)
    })
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountApp()
    await flushPromises()
    // `region` is enabled here (phase 8-3): the shell wraps every top-level
    // area in a landmark (banner header, main, the complementary sidebar
    // <aside>, and the contentinfo footer), so no content sits outside one.
    expect(await axe(wrapper.html())).toHaveNoViolations()
  })
})
