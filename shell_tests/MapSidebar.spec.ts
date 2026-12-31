import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import MapSidebar from '@/components/shared/MapSidebar.vue'
import { useNotificationsStore } from '@sentinel/shell-api/stores/notifications'
import { useAirStore } from '@sentinel/section-air/stores/air'
import { useSpaceStore } from '@sentinel/section-space/stores/space'
import { useSeaStore } from '@sentinel/section-sea/stores/sea'
import { useCommsStore } from '@sentinel/section-comms/stores/comms'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useMeshMessagesStore } from '@sentinel/meshcore/stores/meshMessagesStore'
import { ALICE_KEY, meshMessage, meshSending } from '@sentinel/meshcore/testing/meshFixtures'
import { shownSidebarPane } from '@sentinel/shell-api/composables/shownSidebarPane'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import {
  registerSidebarFilterSubTabs,
  registerSidebarSectionTab,
} from '@sentinel/shell-api/shell/sidebarRegistry'
import { airSidebarFilter } from '@sentinel/section-air/airSidebarFilter'
import { seaSidebarFilter } from '@sentinel/section-sea/seaSidebarFilter'
import { commsSidebarFilter } from '@sentinel/section-comms/commsSidebarFilter'
import { spaceSidebarFilter } from '@sentinel/section-space/spaceSidebarFilter'
import SpacePassesTabIcon from '@sentinel/section-space/SpacePassesTabIcon.vue'

// MapSidebar shows whatever the sections registered. Register the real
// sections' sub-tabs and PASSES tab, as each section.ts does, so these specs
// exercise the wired-up rail. (SDR registers nothing, like the real app.)
registerSidebarFilterSubTabs('air', airSidebarFilter)
registerSidebarFilterSubTabs('space', spaceSidebarFilter)
registerSidebarFilterSubTabs('sea', seaSidebarFilter)
registerSidebarFilterSubTabs('comms', commsSidebarFilter)
registerSidebarSectionTab({
  id: 'passes',
  label: 'PASSES',
  sectionId: 'space',
  icon: SpacePassesTabIcon,
})

const TAB_MAP_KEY = 'sentinel_sidebar_tab_by_domain'
const OPEN_KEY = 'sentinel_sidebar_open'

function mountSidebar(props: Record<string, unknown> = {}) {
  return mount(MapSidebar, {
    props,
    global: { stubs: { NotificationsPanel: true, TrackingPanel: true } },
  })
}

function setPath(path: string): void {
  window.history.pushState({}, '', path)
}

// Exposed surface of the component (defineExpose).
interface SidebarVm {
  switchTab: (tab: string) => void
  openRadioTab: () => void
  closeRadioTab: () => void
  show: () => void
  hide: () => void
  toggle: () => void
  open: boolean
  activeTab: string
}

enableAutoUnmount(afterEach)

describe('MapSidebar', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setPath('/air/')
  })
  afterEach(() => {
    setPath('/')
  })

  describe('rail and panes', () => {
    it('renders the base tabs in the rail', () => {
      const wrapper = mountSidebar()
      const tabIds = wrapper.findAll('.msb-rail-btn').map((node) => node.attributes('data-tab'))
      expect(tabIds).toEqual(['search', 'alerts', 'tracking', 'passes'])
    })

    it('shows a section-only tab on its own section and hides it elsewhere', async () => {
      const wrapper = mountSidebar()
      const passes = () => wrapper.find('.msb-rail-btn[data-tab="passes"]').element as HTMLElement
      expect(passes().style.display).toBe('none')

      document.dispatchEvent(
        new CustomEvent('sentinel:domain-changed', { detail: { domain: 'space', prev: 'air' } }),
      )
      await flushPromises()
      expect(passes().style.display).toBe('')

      document.dispatchEvent(
        new CustomEvent('sentinel:domain-changed', { detail: { domain: 'sea', prev: 'space' } }),
      )
      await flushPromises()
      expect(passes().style.display).toBe('none')
    })

    it('hides the rail and shows only the radio pane when hideTabs is set', () => {
      const wrapper = mountSidebar({ hideTabs: true })
      expect(wrapper.find('#map-sidebar-rail').exists()).toBe(false)
      expect(wrapper.find('#msb-pane-radio').classes()).toContain('msb-pane-active')
      expect(wrapper.find('#msb-pane-search').exists()).toBe(false)
    })

    it('renders the mobile close button by default', () => {
      const wrapper = mountSidebar()
      expect(wrapper.find('.msb-mobile-close').exists()).toBe(true)
    })

    it('omits the mobile close button when hideTabs is set (SDR section)', () => {
      const wrapper = mountSidebar({ hideTabs: true })
      expect(wrapper.find('.msb-mobile-close').exists()).toBe(false)
    })

    it('renders rail tabs with the right rail’s plain button look (no bordered accent bar)', async () => {
      const wrapper = mountSidebar()
      const searchTab = wrapper.find('.msb-rail-btn[data-tab="search"]')
      expect(searchTab.classes()).not.toContain('ba-btn--bordered')
      // Colour-only state transition, matching the right rail's buttons.
      expect(
        (searchTab.element as HTMLElement).style.getPropertyValue('--ba-rail-transition'),
      ).toBe('color 0.15s ease')
      // Active means "accent icon only": the active class appears, the bordered
      // accent-bar treatment does not.
      await searchTab.trigger('click')
      expect(searchTab.classes()).toContain('ba-btn--active')
      expect(searchTab.classes()).not.toContain('ba-btn--bordered')
    })

    it('pulses the alerts tab when there are unread notifications', () => {
      useNotificationsStore().unreadCount = 3
      const wrapper = mountSidebar()
      const alertsBtn = wrapper.find('.msb-rail-btn[data-tab="alerts"]')
      expect(alertsBtn.classes()).toContain('msb-rail-btn-pulse')
    })
  })

  describe('tab switching', () => {
    it('opens the panel and activates the clicked tab', async () => {
      const wrapper = mountSidebar()
      const vm = wrapper.vm as unknown as SidebarVm
      const events: string[] = []
      document.addEventListener('msb-tab-switch', (event) =>
        events.push((event as CustomEvent<string>).detail),
      )

      await wrapper.find('.msb-rail-btn[data-tab="tracking"]').trigger('click')
      expect(vm.open).toBe(true)
      expect(vm.activeTab).toBe('tracking')
      expect(events).toContain('tracking')
      expect(sessionStorage.getItem(OPEN_KEY)).toBe('1')
    })

    it('exposes the disclosure state of each rail tab via aria-expanded/aria-controls', async () => {
      const wrapper = mountSidebar()
      const trackingBtn = wrapper.find('.msb-rail-btn[data-tab="tracking"]')
      // Collapsed: the panel is closed, so the tab is not expanded.
      expect(trackingBtn.attributes('aria-expanded')).toBe('false')
      expect(trackingBtn.attributes('aria-controls')).toBe('msb-pane-tracking')

      await trackingBtn.trigger('click')
      expect(trackingBtn.attributes('aria-expanded')).toBe('true')
      // Sibling tabs stay collapsed.
      expect(wrapper.find('.msb-rail-btn[data-tab="search"]').attributes('aria-expanded')).toBe(
        'false',
      )
    })

    it('opens the notifications panel only for the alerts tab', async () => {
      const wrapper = mountSidebar()
      const notifStore = useNotificationsStore()
      const openSpy = vi.spyOn(notifStore, 'openPanel')
      const closeSpy = vi.spyOn(notifStore, 'closePanel')

      await wrapper.find('.msb-rail-btn[data-tab="alerts"]').trigger('click')
      expect(openSpy).toHaveBeenCalledOnce()

      await wrapper.find('.msb-rail-btn[data-tab="search"]').trigger('click')
      expect(closeSpy).toHaveBeenCalled()
    })

    it('persists a non-default tab and removes the entry for the default search tab', async () => {
      const wrapper = mountSidebar()
      await wrapper.find('.msb-rail-btn[data-tab="tracking"]').trigger('click')
      expect(JSON.parse(localStorage.getItem(TAB_MAP_KEY)!)).toEqual({ air: 'tracking' })

      await wrapper.find('.msb-rail-btn[data-tab="search"]').trigger('click')
      expect(JSON.parse(localStorage.getItem(TAB_MAP_KEY)!)).toEqual({})
    })
  })

  describe('exposed open/close API', () => {
    it('toggle flips the open state and persists it', () => {
      const wrapper = mountSidebar()
      const vm = wrapper.vm as unknown as SidebarVm
      expect(vm.open).toBe(false)
      vm.toggle()
      expect(vm.open).toBe(true)
      expect(sessionStorage.getItem(OPEN_KEY)).toBe('1')
      vm.toggle()
      expect(vm.open).toBe(false)
      expect(sessionStorage.getItem(OPEN_KEY)).toBeNull()
    })

    it('show dispatches the sidebar-state event', () => {
      const wrapper = mountSidebar()
      const states: boolean[] = []
      document.addEventListener('sentinel:sidebar-state', (event) =>
        states.push((event as CustomEvent<{ open: boolean }>).detail.open),
      )
      ;(wrapper.vm as unknown as SidebarVm).show()
      expect(states).toContain(true)
    })

    it('does not persist the transient radio tab', () => {
      const wrapper = mountSidebar()
      ;(wrapper.vm as unknown as SidebarVm).openRadioTab()
      expect(wrapper.vm.activeTab).toBe('radio')
      // 'radio' must never be written to the per-domain tab memory.
      expect(localStorage.getItem(TAB_MAP_KEY)).toBeNull()
    })

    it('closeRadioTab restores the panel open when it was open before radio', () => {
      const wrapper = mountSidebar()
      const vm = wrapper.vm as unknown as SidebarVm
      vm.show() // panel open before entering radio
      vm.openRadioTab()
      vm.closeRadioTab()
      expect(vm.open).toBe(true)
    })

    it('closeRadioTab hides the panel when it was closed before radio', () => {
      const wrapper = mountSidebar()
      const vm = wrapper.vm as unknown as SidebarVm
      // panel starts closed
      vm.openRadioTab()
      vm.closeRadioTab()
      expect(vm.open).toBe(false)
    })
  })

  describe('tab restoration on mount', () => {
    it('restores a domain-specific tab from localStorage', () => {
      localStorage.setItem(TAB_MAP_KEY, JSON.stringify({ space: 'passes' }))
      setPath('/space/')
      const wrapper = mountSidebar()
      expect(wrapper.vm.activeTab).toBe('passes')
    })

    it('falls back to search for an unknown saved tab', () => {
      localStorage.setItem(TAB_MAP_KEY, JSON.stringify({ air: 'bogus' }))
      const wrapper = mountSidebar()
      expect(wrapper.vm.activeTab).toBe('search')
    })

    it('falls back to search when a domain-specific tab is restored under the wrong domain', () => {
      // 'passes' belongs to space; restoring it under air is rejected.
      localStorage.setItem(TAB_MAP_KEY, JSON.stringify({ air: 'passes' }))
      const wrapper = mountSidebar()
      expect(wrapper.vm.activeTab).toBe('search')
    })

    it('falls back to search for the removed REPLAY tab id an older build stored', () => {
      localStorage.setItem(TAB_MAP_KEY, JSON.stringify({ air: 'playback' }))
      const wrapper = mountSidebar()
      expect(wrapper.vm.activeTab).toBe('search')
    })

    it('treats the root path as having no active domain', () => {
      setPath('/')
      localStorage.setItem(TAB_MAP_KEY, JSON.stringify({ '': 'tracking' }))
      const wrapper = mountSidebar()
      // Domain '' has no real section; a stored tab under it is still honoured.
      expect(wrapper.vm.activeTab).toBe('tracking')
    })

    it('restores the open state from sessionStorage', () => {
      sessionStorage.setItem(OPEN_KEY, '1')
      const wrapper = mountSidebar()
      expect(wrapper.vm.open).toBe(true)
    })

    it('ignores a malformed tab map', () => {
      localStorage.setItem(TAB_MAP_KEY, '[1,2,3]') // not an object
      const wrapper = mountSidebar()
      expect(wrapper.vm.activeTab).toBe('search')
    })
  })

  describe('reactivity and events', () => {
    it('responds to the SDR open and toggle panel events', async () => {
      const wrapper = mountSidebar()
      document.dispatchEvent(new CustomEvent('sentinel:sdr-open-panel'))
      await flushPromises()
      expect(wrapper.vm.open).toBe(true)

      document.dispatchEvent(new CustomEvent('sentinel:sdr-toggle-panel'))
      await flushPromises()
      expect(wrapper.vm.open).toBe(false)
    })

    it('opens the search tab on an airport-open event', async () => {
      const wrapper = mountSidebar()
      document.dispatchEvent(new CustomEvent('air-open-airport'))
      await flushPromises()
      expect(wrapper.vm.open).toBe(true)
      expect(wrapper.vm.activeTab).toBe('search')
    })

    it('opens the search tab on a military-base-open event', async () => {
      const wrapper = mountSidebar()
      expect(wrapper.vm.open).toBe(false)
      document.dispatchEvent(new CustomEvent('air-open-military-base'))
      await flushPromises()
      expect(wrapper.vm.open).toBe(true)
      expect(wrapper.vm.activeTab).toBe('search')
    })

    it('opens the search tab on an aircraft-open event', async () => {
      const wrapper = mountSidebar()
      document.dispatchEvent(new CustomEvent('air-open-aircraft'))
      await flushPromises()
      expect(wrapper.vm.open).toBe(true)
      expect(wrapper.vm.activeTab).toBe('search')
    })

    it('restores the entering domain tab on a domain-changed event', async () => {
      localStorage.setItem(TAB_MAP_KEY, JSON.stringify({ space: 'passes' }))
      const wrapper = mountSidebar()
      document.dispatchEvent(
        new CustomEvent('sentinel:domain-changed', { detail: { domain: 'space', prev: 'air' } }),
      )
      await flushPromises()
      expect(wrapper.vm.activeTab).toBe('passes')
    })

    it('leaves the active tab untouched when switching into the SDR domain', async () => {
      const wrapper = mountSidebar()
      ;(wrapper.vm as unknown as SidebarVm).switchTab('tracking')
      document.dispatchEvent(
        new CustomEvent('sentinel:domain-changed', { detail: { domain: 'sdr', prev: 'air' } }),
      )
      await flushPromises()
      expect(wrapper.vm.activeTab).toBe('tracking')
    })
  })

  it('tolerates storage failures on read and write', () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    const wrapper = mountSidebar()
    const vm = wrapper.vm as unknown as SidebarVm
    expect(vm.activeTab).toBe('search')
    expect(vm.open).toBe(false)
    expect(() => vm.switchTab('tracking')).not.toThrow()
  })

  describe('FILTER category sub-tabs', () => {
    async function openFilter(wrapper: ReturnType<typeof mountSidebar>) {
      await wrapper.find('.msb-rail-btn[data-tab="search"]').trigger('click')
    }

    it('renders the FILTER tab (funnel) label', () => {
      const wrapper = mountSidebar()
      const btn = wrapper.find('.msb-rail-btn[data-tab="search"]')
      expect(btn.attributes('data-tooltip')).toBe('FILTER')
      expect(btn.attributes('aria-label')).toBe('FILTER')
    })

    it('shows the air category sub-tabs only while the FILTER tab is open', async () => {
      const wrapper = mountSidebar()
      // Hidden until FILTER is the active/open tab.
      expect(wrapper.findAll('.msb-rail-subbtn')).toHaveLength(0)
      await openFilter(wrapper)
      const categories = wrapper
        .findAll('.msb-rail-subbtn')
        .map((subTab) => subTab.attributes('data-filter-cat'))
      // The ALL / CIVIL / MILITARY aircraft filter moved off the right rail and
      // onto these tabs, so it now leads the list.
      expect(categories).toEqual(['aircraft', 'civil', 'milAircraft', 'airports', 'mil'])
      expect(
        wrapper.find('.msb-rail-subbtn[data-filter-cat="aircraft"]').attributes('data-tooltip'),
      ).toBe('ALL AIRCRAFT')
      expect(
        wrapper.find('.msb-rail-subbtn[data-filter-cat="milAircraft"]').attributes('data-tooltip'),
      ).toBe('MILITARY AIRCRAFT')
    })

    it('selecting a sub-tab re-announces the FILTER tab, so the section list refreshes', async () => {
      const wrapper = mountSidebar()
      await openFilter(wrapper)
      const announced: string[] = []
      const record = (event: Event) => announced.push((event as CustomEvent<string>).detail)
      document.addEventListener('msb-tab-switch', record)
      try {
        await wrapper.find('.msb-rail-subbtn[data-filter-cat="airports"]').trigger('click')
      } finally {
        document.removeEventListener('msb-tab-switch', record)
      }
      expect(announced).toEqual(['search'])
    })

    it('selecting a sub-tab sets the air category, highlights it, and keeps the panel open', async () => {
      const wrapper = mountSidebar()
      await openFilter(wrapper)
      await wrapper.find('.msb-rail-subbtn[data-filter-cat="mil"]').trigger('click')
      expect(useAirStore().airFilterCategory).toBe('mil')
      expect((wrapper.vm as unknown as SidebarVm).open).toBe(true)
      const active = wrapper.find('.msb-rail-subbtn[data-filter-cat="mil"]')
      expect(active.classes()).toContain('msb-rail-btn-active')
      expect(active.attributes('aria-pressed')).toBe('true')
    })

    describe('the three aircraft sub-tabs', () => {
      it.each([
        ['aircraft', 'all'],
        ['civil', 'civil'],
        ['milAircraft', 'mil'],
      ] as const)(
        'the %s tab shows the aircraft list under the %s ADS-B filter',
        async (subTabId, expectedFilter) => {
          const wrapper = mountSidebar()
          await openFilter(wrapper)
          await wrapper.find(`.msb-rail-subbtn[data-filter-cat="${subTabId}"]`).trigger('click')
          const airStore = useAirStore()
          expect(airStore.airFilterCategory).toBe('aircraft')
          expect(airStore.adsbTypeFilter).toBe(expectedFilter)
          const active = wrapper.find(`.msb-rail-subbtn[data-filter-cat="${subTabId}"]`)
          expect(active.classes()).toContain('msb-rail-btn-active')
          expect(active.attributes('aria-pressed')).toBe('true')
        },
      )

      it('lights exactly one aircraft tab at a time', async () => {
        const wrapper = mountSidebar()
        await openFilter(wrapper)
        await wrapper.find('.msb-rail-subbtn[data-filter-cat="civil"]').trigger('click')
        expect(
          wrapper.find('.msb-rail-subbtn[data-filter-cat="aircraft"]').classes(),
        ).not.toContain('msb-rail-btn-active')
        expect(
          wrapper.find('.msb-rail-subbtn[data-filter-cat="milAircraft"]').classes(),
        ).not.toContain('msb-rail-btn-active')
      })

      it('lights no aircraft tab while a non-aircraft category is chosen', async () => {
        const wrapper = mountSidebar()
        await openFilter(wrapper)
        await wrapper.find('.msb-rail-subbtn[data-filter-cat="airports"]').trigger('click')
        for (const subTabId of ['aircraft', 'civil', 'milAircraft']) {
          expect(
            wrapper.find(`.msb-rail-subbtn[data-filter-cat="${subTabId}"]`).classes(),
          ).not.toContain('msb-rail-btn-active')
        }
      })
    })

    it('styles the sub-tabs like the right rail’s accordion sub-buttons', async () => {
      const wrapper = mountSidebar()
      await openFilter(wrapper)
      const subTab = wrapper.find('.msb-rail-subbtn[data-filter-cat="aircraft"]')
      expect(subTab.classes()).not.toContain('ba-btn--bordered')
      const subTabStyle = (subTab.element as HTMLElement).style
      // The rail's own ground, until selected (.msb-rail-btn-active sets --msb-btn-bg)…
      expect(subTabStyle.getPropertyValue('--ba-rail-bg')).toBe('var(--msb-btn-bg, none)')
      expect(subTab.classes()).not.toContain('msb-rail-subbtn-nested')
      expect(subTabStyle.getPropertyValue('--ba-rail-hover-bg')).toBe('')
      expect(subTabStyle.getPropertyValue('--ba-rail-transition')).toBe('color 0.15s ease')
      // …at the rail's default 40px button height (no per-site height override).
      expect(subTabStyle.getPropertyValue('--ba-rail-height')).toBe('')
    })

    it('clicking the open FILTER tab again closes the drawer and hides the sub-tabs', async () => {
      const wrapper = mountSidebar()
      await openFilter(wrapper)
      expect(wrapper.findAll('.msb-rail-subbtn').length).toBeGreaterThan(0)
      await wrapper.find('.msb-rail-btn[data-tab="search"]').trigger('click') // toggle closed
      expect((wrapper.vm as unknown as SidebarVm).open).toBe(false)
      expect(wrapper.findAll('.msb-rail-subbtn')).toHaveLength(0)
    })

    it('drives the space sub-tabs from the store’s available categories, after ALL SATELLITES', async () => {
      setPath('/space/')
      const wrapper = mountSidebar()
      // The domain-changed handler tracks the active domain reactively.
      document.dispatchEvent(
        new CustomEvent('sentinel:domain-changed', { detail: { domain: 'space', prev: 'air' } }),
      )
      // 'exotic' has no entry in SATELLITE_CATEGORY_SECTION_LABELS, so its sub-tab
      // must fall back to a titlecased version of the raw category key.
      useSpaceStore().setSpaceAvailableCategories(['weather', 'navigation', 'exotic'])
      await openFilter(wrapper)
      const cats = wrapper
        .findAll('.msb-rail-subbtn')
        .map((subTab) => subTab.attributes('data-filter-cat'))
      // ALL SATELLITES leads, as ALL AIRCRAFT does in Air.
      expect(cats).toEqual(['all', 'weather', 'navigation', 'exotic'])
      expect(
        wrapper.find('.msb-rail-subbtn[data-filter-cat="all"]').attributes('data-tooltip'),
      ).toBe('ALL SATELLITES')
      const exoticTab = wrapper.find('.msb-rail-subbtn[data-filter-cat="exotic"]')
      expect(exoticTab.attributes('data-tooltip')).toBe('EXOTIC')
      await wrapper.find('.msb-rail-subbtn[data-filter-cat="navigation"]').trigger('click')
      expect(useSpaceStore().spaceFilterCategory).toBe('navigation')
    })

    it('offers the vessel families as sea sub-tabs and sets the sea category', async () => {
      setPath('/sea/')
      const wrapper = mountSidebar()
      document.dispatchEvent(
        new CustomEvent('sentinel:domain-changed', { detail: { domain: 'sea', prev: 'air' } }),
      )
      await openFilter(wrapper)
      const cats = wrapper
        .findAll('.msb-rail-subbtn')
        .map((subTab) => subTab.attributes('data-filter-cat'))
      // Ports are an overlay (Settings > SEA > Map Layers), never a category.
      expect(cats).toEqual(['all', 'cargo', 'tanker', 'passenger', 'fishing', 'other'])
      expect(
        wrapper.find('.msb-rail-subbtn[data-filter-cat="all"]').attributes('data-tooltip'),
      ).toBe('ALL VESSELS')
      expect(wrapper.find('.msb-rail-subbtn[data-filter-cat="all"]').classes()).toContain(
        'msb-rail-btn-active',
      )
      await wrapper.find('.msb-rail-subbtn[data-filter-cat="tanker"]').trigger('click')
      expect(useSeaStore().seaFilterCategory).toBe('tanker')
      expect(wrapper.find('.msb-rail-subbtn[data-filter-cat="tanker"]').classes()).toContain(
        'msb-rail-btn-active',
      )
    })

    describe('Comms layer sub-tabs', () => {
      async function openCommsFilter() {
        setPath('/comms/')
        const wrapper = mountSidebar()
        document.dispatchEvent(
          new CustomEvent('sentinel:domain-changed', { detail: { domain: 'comms', prev: 'air' } }),
        )
        await openFilter(wrapper)
        return wrapper
      }

      it('offers MESHCORE, APRS then REPEATERS, with every APRS type nested under APRS while APRS is shown', async () => {
        const wrapper = await openCommsFilter()
        const shownCategories = () =>
          wrapper.findAll('.msb-rail-subbtn').map((subTab) => subTab.attributes('data-filter-cat'))
        expect(shownCategories()).toEqual(['mesh', 'aprs', 'repeaters'])

        vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
        await wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs"]').trigger('click')
        expect(shownCategories()).toEqual([
          'mesh',
          'aprs',
          'aprs:all',
          'aprs:station',
          'aprs:weather',
          'aprs:object',
          'aprs:telemetry',
          'repeaters',
        ])
        const nestedCategories = wrapper
          .findAll('.msb-rail-subbtn.msb-rail-subbtn-nested')
          .map((subTab) => subTab.attributes('data-filter-cat'))
        expect(nestedCategories).toEqual([
          'aprs:all',
          'aprs:station',
          'aprs:weather',
          'aprs:object',
          'aprs:telemetry',
        ])
        // Arriving at APRS lights the parent and ALL APRS beneath it.
        const litCategories = wrapper
          .findAll('.msb-rail-subbtn.msb-rail-btn-active')
          .map((subTab) => subTab.attributes('data-filter-cat'))
        expect(litCategories).toEqual(['aprs', 'aprs:all'])
      })

      it('shows no count of unread messages, on MESHCORE’s sub-buttons or on FILTER', async () => {
        vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
        const wrapper = await openCommsFilter()
        await wrapper.get('[data-filter-cat="mesh"]').trigger('click')
        const messages = useMeshMessagesStore()
        messages.receive([meshMessage(1)], meshSending())
        messages.messages = [
          meshMessage(3, { channelName: null, peerPublicKey: ALICE_KEY }),
          meshMessage(2),
        ]
        await flushPromises()
        expect(messages.conversations.map(messages.unreadIn)).toContain(1)
        /** A button's accessible name, and any text drawn on it. */
        const shownOn = (selector: string) => {
          const button = wrapper.get(selector)
          return [button.attributes('aria-label'), button.text()]
        }
        for (const [kind, label] of [
          ['channels', 'CHANNELS'],
          ['direct', 'DIRECT MESSAGES'],
        ]) {
          const selector = `[data-filter-cat="mesh:${kind}"]`
          expect(shownOn(selector)).toEqual([label, ''])
          expect(wrapper.get(selector).classes()).toContain('msb-rail-subbtn-nested')
        }
        expect(await axe(wrapper.element)).toHaveNoViolations()
        await wrapper.get('[data-tab="alerts"]').trigger('click')
        expect(shownOn('[data-tab="search"]')).toEqual(['FILTER', ''])
      })

      it('tells the sections which pane is on screen', async () => {
        vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
        const wrapper = await openCommsFilter()
        const choose = (selector: string) => wrapper.get(selector).trigger('click')
        expect(shownSidebarPane.value).toBe('search')
        await choose('[data-filter-cat="mesh"]')
        expect(shownSidebarPane.value).toBe('search')
        // Choosing it again shuts its list, which leaves the whole map.
        await choose('[data-filter-cat="mesh"]')
        expect(shownSidebarPane.value).toBeNull()
        await choose('[data-filter-cat="mesh:channels"]')
        expect(shownSidebarPane.value).toBe('search')
        await choose('[data-tab="alerts"]')
        expect(shownSidebarPane.value).toBe('alerts')
        await choose('[data-tab="alerts"]')
        expect(shownSidebarPane.value).toBeNull()
      })

      it('shows no panel beside the rail for MESHCORE with its list shut, until another is chosen', async () => {
        vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
        const wrapper = await openCommsFilter()
        const state = () => ({
          panel: !wrapper.get('#map-sidebar').classes().includes('msb-hidden'),
          body: document.body.hasAttribute('data-sidebar-open'),
          rail: document.body.hasAttribute('data-sidebar-rail-open'),
          subTabs: wrapper.findAll('.msb-rail-subbtn').length > 0,
        })
        const closed = { panel: false, body: false, rail: false, subTabs: false }
        const choose = (selector: string) => wrapper.get(selector).trigger('click')
        await choose('[data-filter-cat="mesh"]')
        expect(state()).toEqual({ panel: true, body: true, rail: true, subTabs: true })
        await choose('[data-filter-cat="mesh"]')
        expect(state()).toEqual({ ...closed, rail: true, subTabs: true })
        // The other tabs still have theirs.
        await choose('[data-tab="alerts"]')
        expect(state()).toEqual({ panel: true, body: true, rail: true, subTabs: false })
        await choose('[data-tab="search"]')
        await choose('[data-filter-cat="repeaters"]')
        expect(state()).toEqual({ panel: true, body: true, rail: true, subTabs: true })
        await choose('[data-tab="search"]')
        expect(state()).toEqual(closed)
      })

      it('keeps APRS usable while no receiver is designated, as AIR does', async () => {
        // The map's notice explains the missing SDR; the rail neither disables
        // the button nor relabels it.
        const wrapper = await openCommsFilter()
        const aprsTab = wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs"]')
        expect(aprsTab.attributes('disabled')).toBeUndefined()
        expect(aprsTab.attributes('data-tooltip')).toBe('APRS')
      })

      it('folds the APRS types when APRS is clicked a second time', async () => {
        vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
        const wrapper = await openCommsFilter()
        const aprs = () => wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs"]')
        const weather = () => wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs:weather"]')

        await aprs().trigger('click')
        expect(weather().exists()).toBe(true)
        await aprs().trigger('click')
        expect(weather().exists()).toBe(false)
        expect(aprs().classes()).toContain('msb-rail-btn-active')
      })

      it('keeps APRS enabled once a radio is designated as the APRS receiver', async () => {
        useSettingsStore().setSetting('comms', 'aprsSdrRadioId', 4)
        const wrapper = await openCommsFilter()
        const aprsTab = wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs"]')
        expect(aprsTab.attributes('disabled')).toBeUndefined()
        expect(aprsTab.attributes('data-tooltip')).toBe('APRS')
      })

      it('makes the clicked tab the one layer the map draws, and saves it at once', async () => {
        const putSpy = vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
        const wrapper = await openCommsFilter()
        const commsStore = useCommsStore()

        // The types open once APRS is picked.
        await wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs"]').trigger('click')
        await wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs:weather"]').trigger('click')
        expect(commsStore.activeLayer).toBe('aprs')
        expect(commsStore.aprsCategory).toBe('weather')
        expect(putSpy).toHaveBeenLastCalledWith('comms', 'defaultLayers', ['aprs'])
        expect(
          wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs:weather"]').classes(),
        ).toContain('msb-rail-btn-active')

        await wrapper.find('.msb-rail-subbtn[data-filter-cat="repeaters"]').trigger('click')
        expect(commsStore.activeLayer).toBe('repeaters')
        expect(putSpy).toHaveBeenLastCalledWith('comms', 'defaultLayers', ['repeaters'])
        // Single-select: APRS goes dark and its types fold away.
        expect(wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs"]').classes()).not.toContain(
          'msb-rail-btn-active',
        )
        expect(wrapper.find('.msb-rail-subbtn[data-filter-cat="aprs:weather"]').exists()).toBe(
          false,
        )
      })

      it('lights no tab while every layer is off', async () => {
        const wrapper = await openCommsFilter()
        expect(useCommsStore().activeLayer).toBe(null)
        expect(wrapper.findAll('.msb-rail-subbtn.msb-rail-btn-active')).toHaveLength(0)
      })
    })

    it('shows no sub-tabs on a domain that has none', async () => {
      setPath('/sdr/')
      const wrapper = mountSidebar()
      document.dispatchEvent(
        new CustomEvent('sentinel:domain-changed', { detail: { domain: 'sdr', prev: 'air' } }),
      )
      await openFilter(wrapper)
      expect(wrapper.findAll('.msb-rail-subbtn')).toHaveLength(0)
    })
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountSidebar()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
