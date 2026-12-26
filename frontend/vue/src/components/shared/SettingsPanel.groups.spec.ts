import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, ref } from 'vue'

vi.mock('./settings/ExportAllControl.vue', () => ({ default: { name: 'ExportAllControl' } }))
// The realRows tests mount App Settings' real controls first (the panel opens
// on App): stub the heavy map control so it is not loaded, unexercised, here
// as well as in its own spec (a v8 coverage-merge artifact otherwise).
vi.mock('./settings/offline-maps/OfflineMapsSettings.vue', () => ({
  // Loaded through defineAsyncComponent, which unwraps an ES module's default.
  __esModule: true,
  default: { name: 'OfflineMapsSettings', render: () => null },
}))
const refreshSettings = vi.hoisted(() => vi.fn(async () => true))
vi.mock('@/shell/applySettings', () => ({ refreshSettingsFromBackend: refreshSettings }))

import SettingsPanel from './SettingsPanel.vue'
import SettingRow from './settings/SettingRow.vue'
import SettingsNav from './settings/SettingsNav.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import SettingsAttentionNotices from './settings/SettingsAttentionNotices.vue'
import MapCreditsFootnote from './settings/map-credits/MapCreditsFootnote.vue'
import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import type { SettingItem } from '@sentinel/shell-api/types/settings'

// A section of its own, so every way settings fall into cards is pinned without
// depending on how the real sections happen to be laid out today: a setting
// before any heading, one with no label joining the group above, and two
// headed groups. One setting can be flagged for attention through a ref.
const StubControl = defineComponent({ name: 'StubControl', setup: () => () => h('div') })
const groupingAttention = ref<string | undefined>(undefined)

function setting(id: string, groupLabel?: string, extra: Partial<SettingItem> = {}): SettingItem {
  return {
    section: 'grouping',
    sectionLabel: 'Grouping',
    id,
    label: `Label ${id}`,
    desc: '',
    control: { component: StubControl, layout: 'half' },
    ...(groupLabel === undefined ? {} : { groupLabel }),
    ...extra,
  }
}

registerSettingsSection({ key: 'grouping', label: 'GROUPING', order: 900, domain: false })
registerSettingItems([
  setting('loose-first'),
  setting('alpha-one', 'ALPHA'),
  setting('alpha-unlabelled'),
  setting('beta-one', 'BETA', {
    attention: () => groupingAttention.value,
    control: { component: StubControl, collapsible: {} },
  }),
  setting('beta-two', 'BETA'),
])

// A section whose settings have no group heading at all: no group links.
registerSettingsSection({ key: 'ungrouped', label: 'UNGROUPED', order: 901, domain: false })
registerSettingItems([{ ...setting('lone'), section: 'ungrouped', sectionLabel: 'Ungrouped' }])

// A section split into pages: one with two boxes, one with a single box.
const pagedAttention = ref<string | undefined>(undefined)
registerSettingsSection({ key: 'paged', label: 'PAGED', order: 902, domain: false })
registerSettingItems(
  [
    setting('north-one', 'RADIO', { page: 'NORTH' }),
    setting('north-two', 'MAP', { page: 'NORTH' }),
    setting('south-one', 'ONLY', { page: 'SOUTH', attention: () => pagedAttention.value }),
  ].map((item) => ({ ...item, section: 'paged', sectionLabel: 'Paged' })),
)

function mountPanel({ realRows = false }: { realRows?: boolean } = {}) {
  return mount(SettingsPanel, {
    attachTo: document.body,
    global: {
      stubs: { ...(realRows ? {} : { SettingRow: true }), RouterLink: RouterLinkStub },
    },
  })
}

type PanelWrapper = ReturnType<typeof mountPanel>

function navButton(wrapper: PanelWrapper, name: string) {
  return wrapper
    .findAll('.settings-nav-item')
    .find((node) => node.find('.settings-nav-item-label').text() === name)!
}

async function openGrouping(options: { realRows?: boolean } = {}): Promise<PanelWrapper> {
  const wrapper = mountPanel(options)
  await navButton(wrapper, 'GROUPING').trigger('click')
  return wrapper
}

/** Each card's heading (or "(none)") and the ids of the settings in it. */
function cardLayout(wrapper: PanelWrapper): Array<[string, string[]]> {
  return wrapper.findAll('.settings-group-card').map((card) => [
    card.find('.settings-group-card-heading').exists()
      ? card.get('.settings-group-card-heading').text()
      : '(none)',
    wrapper
      .findAllComponents(SettingRow)
      .filter((row) => card.element.contains(row.element))
      .map((row) => (row.props('item') as SettingItem).id),
  ])
}

function groupLinks(wrapper: PanelWrapper) {
  return wrapper.findAll('.settings-nav-group-link')
}

/** Pins an element's top edge, as the browser would lay it out. */
function placeAt(element: Element, top: number): void {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ top, bottom: top + 100 } as DOMRect)
}

enableAutoUnmount(afterEach)

describe('SettingsPanel groups', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    groupingAttention.value = undefined
    pagedAttention.value = undefined
    refreshSettings.mockClear()
    localStorage.clear()
    Element.prototype.scrollIntoView = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('map credits footnote', () => {
    // The maps hide their own credit once moved, so App Settings' MAP card
    // carries the full credits (OpenStreetMap's guidelines need them findable).
    it('sits at the foot of App Settings’ MAP card, and nowhere else', async () => {
      const wrapper = mountPanel({ realRows: true })
      await flushPromises()

      const footnotes = wrapper.findAllComponents(MapCreditsFootnote)
      expect(footnotes).toHaveLength(1)
      const card = footnotes[0]!.element.closest('.settings-group-card')!
      expect(card.querySelector('.settings-group-card-heading')!.textContent!.trim()).toBe('MAP')
      // The last thing in the card's body, under Offline Maps.
      expect(card.querySelector('.settings-group-card-body')!.lastElementChild).toBe(
        footnotes[0]!.element,
      )
    })

    it('is not in another section', async () => {
      const wrapper = await openGrouping()
      expect(wrapper.findComponent(MapCreditsFootnote).exists()).toBe(false)
    })
  })

  describe('folding', () => {
    /** Each headed card's heading and whether it is open. */
    function foldState(wrapper: PanelWrapper): Array<[string, string | undefined]> {
      return wrapper
        .findAll('.settings-group-card-toggle')
        .map((toggle) => [toggle.text(), toggle.attributes('aria-expanded')])
    }

    it('starts every card with a heading folded; the card above the first heading never folds', async () => {
      const wrapper = await openGrouping()
      expect(foldState(wrapper)).toEqual([
        ['ALPHA', 'false'],
        ['BETA', 'false'],
      ])
      // The unheaded card (loose-first) has no toggle and keeps its rows showing.
      const unheaded = wrapper.findAll('.settings-group-card')[0]!
      expect(unheaded.find('.settings-group-card-toggle').exists()).toBe(false)
      expect(unheaded.get('.settings-group-card-body').isVisible()).toBe(true)
    })

    it('opens and folds a card from its heading, leaving the others as they are', async () => {
      const wrapper = await openGrouping()
      const alphaToggle = wrapper.get('#settings-group-grouping-alpha h3 button')

      await alphaToggle.trigger('click')
      expect(foldState(wrapper)).toEqual([
        ['ALPHA', 'true'],
        ['BETA', 'false'],
      ])
      expect(wrapper.get('#settings-group-grouping-alpha-body').isVisible()).toBe(true)

      await alphaToggle.trigger('click')
      expect(foldState(wrapper)[0]).toEqual(['ALPHA', 'false'])
      expect(wrapper.get('#settings-group-grouping-alpha-body').isVisible()).toBe(false)
    })

    it('folds every card again when the section changes', async () => {
      const wrapper = await openGrouping()
      await wrapper.get('#settings-group-grouping-alpha h3 button').trigger('click')

      await navButton(wrapper, 'UNGROUPED').trigger('click')
      await navButton(wrapper, 'GROUPING').trigger('click')

      expect(foldState(wrapper)).toEqual([
        ['ALPHA', 'false'],
        ['BETA', 'false'],
      ])
    })

    it('keeps an already open card open when the nav jumps to it', async () => {
      const wrapper = await openGrouping()
      await wrapper.get('#settings-group-grouping-beta h3 button').trigger('click')
      await groupLinks(wrapper)[1]!.trigger('click')
      await flushPromises()
      expect(foldState(wrapper)[1]).toEqual(['BETA', 'true'])
    })

    // Search shows matches across sections: a folded card would hide them.
    it('never folds search results', async () => {
      const wrapper = await openGrouping()
      await wrapper.get('#settings-search-input').setValue('Label beta')
      await flushPromises()
      expect(wrapper.find('.settings-group-card-toggle').exists()).toBe(false)
      expect(wrapper.findAll('.settings-group-card-body').every((body) => body.isVisible())).toBe(
        true,
      )
    })
  })

  describe('pages', () => {
    async function openPaged(options: { realRows?: boolean } = {}): Promise<PanelWrapper> {
      const wrapper = mountPanel(options)
      await navButton(wrapper, 'PAGED').trigger('click')
      return wrapper
    }

    /** A page's link in the nav, or in the row a phone shows instead. */
    const pageLink = (wrapper: PanelWrapper, page: string, list = '.settings-nav') =>
      wrapper
        .findAll(`${list} .settings-nav-group-link`)
        .find((link) => link.text().includes(page))!

    /** The settings whose cards are showing. */
    const shownSettings = (wrapper: PanelWrapper) =>
      wrapper
        .findAll('.settings-group-card')
        .filter((card) => card.isVisible())
        .flatMap((card) =>
          wrapper
            .findAllComponents(SettingRow)
            .filter((row) => card.element.contains(row.element))
            .map((row) => (row.props('item') as SettingItem).id),
        )

    const heading = (wrapper: PanelWrapper) => wrapper.get('#settings-section-heading').text()

    it('opens a section on its first page, and lists the pages in the nav', async () => {
      const wrapper = await openPaged()
      expect(
        wrapper.findAll('.settings-nav .settings-nav-group-link').map((link) => link.text()),
      ).toEqual(['NORTH', 'SOUTH'])
      expect(pageLink(wrapper, 'NORTH').attributes('aria-current')).toBe('location')
      expect(heading(wrapper)).toBe('PAGED › NORTH')
      expect(shownSettings(wrapper)).toEqual(['north-one', 'north-two'])
    })

    it.each([['.settings-nav'], ['.settings-nav-groups--row']])(
      'shows only the page chosen from %s',
      async (list) => {
        const wrapper = await openPaged()
        const body = wrapper.get('#settings-body').element
        body.scrollTop = 200
        await pageLink(wrapper, 'SOUTH', list).trigger('click')
        expect(shownSettings(wrapper)).toEqual(['south-one'])
        expect(heading(wrapper)).toBe('PAGED › SOUTH')
        expect(pageLink(wrapper, 'SOUTH', list).attributes('aria-current')).toBe('location')
        expect(pageLink(wrapper, 'NORTH', list).attributes('aria-current')).toBeUndefined()
        expect(body.scrollTop).toBe(0)
      },
    )

    it('has no row of links in a section without pages, nor while searching', async () => {
      const wrapper = await openGrouping()
      expect(wrapper.find('.settings-nav-groups--row').exists()).toBe(false)
      await navButton(wrapper, 'PAGED').trigger('click')
      expect(wrapper.find('.settings-nav-groups--row').exists()).toBe(true)
      await wrapper.get('#settings-search-input').setValue('Label')
      expect(wrapper.find('.settings-nav-groups--row').exists()).toBe(false)
    })

    it('folds a page’s boxes, but not a box that is its whole page', async () => {
      const wrapper = await openPaged()
      const toggle = wrapper.get('#settings-group-paged-radio .settings-group-card-toggle')
      expect(toggle.attributes('aria-expanded')).toBe('false')
      const only = wrapper.get('#settings-group-paged-only')
      expect(only.find('h3').exists()).toBe(false)
      await pageLink(wrapper, 'SOUTH').trigger('click')
      expect(only.get('.settings-group-card-body').isVisible()).toBe(true)
    })

    it('keeps a box open when its own page is chosen again, and folds it for another', async () => {
      const wrapper = await openPaged()
      const toggle = wrapper.get('#settings-group-paged-radio .settings-group-card-toggle')
      await toggle.trigger('click')
      await pageLink(wrapper, 'NORTH').trigger('click')
      expect(toggle.attributes('aria-expanded')).toBe('true')
      await pageLink(wrapper, 'SOUTH').trigger('click')
      await pageLink(wrapper, 'NORTH').trigger('click')
      expect(toggle.attributes('aria-expanded')).toBe('false')
    })

    it('keeps a change made on one page while another shows', async () => {
      const wrapper = await openPaged()
      const save = vi.fn()
      wrapper.findAllComponents(SettingRow)[0]!.vm.$emit('stage', 'north-one', save)
      await pageLink(wrapper, 'SOUTH').trigger('click')
      wrapper.findAllComponents(SettingRow)[0]!.vm.$emit('commit')
      await flushPromises()
      expect(save).toHaveBeenCalledOnce()
    })

    it('opens on the page asked for, on the first when it has no such page, and again from the nav', async () => {
      const wrapper = mountPanel()
      const store = useSettingsStore()
      store.openPanel('paged', 'SOUTH')
      await flushPromises()
      expect(heading(wrapper)).toBe('PAGED › SOUTH')
      store.openPanel('grouping')
      await flushPromises()
      store.openPanel('paged', 'SOUTH')
      await flushPromises()
      expect(heading(wrapper)).toBe('PAGED › SOUTH')
      await navButton(wrapper, 'PAGED').trigger('click')
      expect(heading(wrapper)).toBe('PAGED › NORTH')
      store.openPanel('paged', 'WEST')
      await flushPromises()
      expect(heading(wrapper)).toBe('PAGED › NORTH')
    })

    it('marks the page with a setting that needs attention, and goes to that page from its notice', async () => {
      pagedAttention.value = 'Fix this'
      const wrapper = await openPaged({ realRows: true })
      const hasDot = (page: string) =>
        pageLink(wrapper, page).find('.settings-attention-dot').exists()
      expect([hasDot('NORTH'), hasDot('SOUTH')]).toEqual([false, true])
      wrapper.findComponent(SettingsAttentionNotices).vm.$emit('go', 'south-one')
      await flushPromises()
      expect(heading(wrapper)).toBe('PAGED › SOUTH')
      expect(document.activeElement?.id).toBe('settings-item-south-one')
    })
  })

  describe('cards', () => {
    it('gives each group a card, settings before the first heading one with no heading', async () => {
      const wrapper = await openGrouping()
      expect(cardLayout(wrapper)).toEqual([
        ['(none)', ['loose-first']],
        // A setting with no label joins the group above it.
        ['ALPHA', ['alpha-one', 'alpha-unlabelled']],
        ['BETA', ['beta-one', 'beta-two']],
      ])
    })

    it('names a headed card by its heading, and leaves the unheaded one unnamed', async () => {
      const wrapper = await openGrouping()
      const [loose, alpha] = wrapper.findAll('.settings-group-card')
      expect(loose!.attributes('aria-labelledby')).toBeUndefined()
      const heading = alpha!.get('.settings-group-card-heading')
      expect(alpha!.attributes('aria-labelledby')).toBe(heading.attributes('id'))
      expect(alpha!.attributes('id')).toBe('settings-group-grouping-alpha')
    })
  })

  describe('nav group links', () => {
    it('lists the showing section’s headed groups, pointing at their cards', async () => {
      const wrapper = await openGrouping()
      expect(groupLinks(wrapper).map((link) => [link.text(), link.attributes('href')])).toEqual([
        ['ALPHA', '#settings-group-grouping-alpha'],
        ['BETA', '#settings-group-grouping-beta'],
      ])
    })

    it('marks the first group current when the section opens', async () => {
      const wrapper = await openGrouping()
      expect(groupLinks(wrapper).map((link) => link.attributes('aria-current'))).toEqual([
        'location',
        undefined,
      ])
    })

    it('hides the group links while searching', async () => {
      const wrapper = await openGrouping()
      await wrapper.get('#settings-search-input').setValue('Label')
      expect(groupLinks(wrapper)).toHaveLength(0)
    })

    it('opens a group’s card, scrolls it into view, focuses its heading and marks it current', async () => {
      const wrapper = await openGrouping()
      await groupLinks(wrapper)[1]!.trigger('click')
      await flushPromises()
      const beta = wrapper.get('#settings-group-grouping-beta')
      expect(beta.get('h3 button').attributes('aria-expanded')).toBe('true')
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'start',
      })
      // The folding heading's button, which Tab reaches too.
      expect(document.activeElement).toBe(beta.get('h3 button').element)
      expect(groupLinks(wrapper)[1]!.attributes('aria-current')).toBe('location')
    })

    it('jumps without animation when the operator prefers reduced motion', async () => {
      // jsdom has no matchMedia (the panel treats that as "no preference").
      window.matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList)
      try {
        const wrapper = await openGrouping()
        await groupLinks(wrapper)[1]!.trigger('click')
        await flushPromises()
        expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
          behavior: 'auto',
          block: 'start',
        })
      } finally {
        // @ts-expect-error -- restoring jsdom's absent matchMedia
        delete window.matchMedia
      }
    })

    it('ignores a jump to a group that is not on the page', async () => {
      const wrapper = await openGrouping()
      wrapper.findComponent(SettingsNav).vm.$emit('jump', 'grouping:NOPE')
      await flushPromises()
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
      expect(groupLinks(wrapper)[0]!.attributes('aria-current')).toBe('location')
    })
  })

  describe('following the scroll', () => {
    it('marks the group whose card has reached the top as current', async () => {
      const wrapper = await openGrouping()
      const body = wrapper.get('#settings-body')
      placeAt(body.element, 100)
      placeAt(wrapper.get('#settings-group-grouping-alpha').element, 20)
      placeAt(wrapper.get('#settings-group-grouping-beta').element, 140)
      await body.trigger('scroll')
      expect(groupLinks(wrapper)[1]!.attributes('aria-current')).toBe('location')
    })

    it('keeps the first group current until another card reaches the top', async () => {
      const wrapper = await openGrouping()
      const body = wrapper.get('#settings-body')
      placeAt(body.element, 100)
      placeAt(wrapper.get('#settings-group-grouping-alpha').element, 300)
      placeAt(wrapper.get('#settings-group-grouping-beta').element, 600)
      await body.trigger('scroll')
      expect(groupLinks(wrapper)[0]!.attributes('aria-current')).toBe('location')
    })

    it('marks the last group current once scrolled to the end, however short its card', async () => {
      const wrapper = await openGrouping()
      const body = wrapper.get('#settings-body')
      placeAt(body.element, 100)
      placeAt(wrapper.get('#settings-group-grouping-alpha').element, 300)
      placeAt(wrapper.get('#settings-group-grouping-beta').element, 600)
      Object.defineProperty(body.element, 'scrollHeight', { configurable: true, value: 1000 })
      Object.defineProperty(body.element, 'clientHeight', { configurable: true, value: 400 })
      body.element.scrollTop = 600
      await body.trigger('scroll')
      expect(groupLinks(wrapper)[1]!.attributes('aria-current')).toBe('location')
    })

    it('does not jump to the last group at the end of a page that never scrolled', async () => {
      const wrapper = await openGrouping()
      const body = wrapper.get('#settings-body')
      placeAt(body.element, 100)
      placeAt(wrapper.get('#settings-group-grouping-alpha').element, 300)
      placeAt(wrapper.get('#settings-group-grouping-beta').element, 600)
      // Everything fits: scrolled "to the end" at scrollTop 0.
      Object.defineProperty(body.element, 'scrollHeight', { configurable: true, value: 400 })
      Object.defineProperty(body.element, 'clientHeight', { configurable: true, value: 400 })
      await body.trigger('scroll')
      expect(groupLinks(wrapper)[0]!.attributes('aria-current')).toBe('location')
    })

    it('marks no group current in a section without group headings, however it scrolls', async () => {
      const wrapper = mountPanel()
      await navButton(wrapper, 'UNGROUPED').trigger('click')
      expect(groupLinks(wrapper)).toHaveLength(0)
      const body = wrapper.get('#settings-body')
      placeAt(body.element, 100)
      Object.defineProperty(body.element, 'scrollHeight', { configurable: true, value: 1000 })
      Object.defineProperty(body.element, 'clientHeight', { configurable: true, value: 400 })
      body.element.scrollTop = 600
      await body.trigger('scroll')
      // Back on a grouped section, its first group is current again.
      await navButton(wrapper, 'GROUPING').trigger('click')
      expect(groupLinks(wrapper)[0]!.attributes('aria-current')).toBe('location')
    })

    it('starts a newly opened section scrolled to the top on its first group', async () => {
      const wrapper = await openGrouping()
      await groupLinks(wrapper)[1]!.trigger('click')
      const body = wrapper.get('#settings-body').element
      body.scrollTop = 500
      await navButton(wrapper, 'App').trigger('click')
      await navButton(wrapper, 'GROUPING').trigger('click')
      expect(body.scrollTop).toBe(0)
      expect(groupLinks(wrapper)[0]!.attributes('aria-current')).toBe('location')
    })
  })

  describe('attention', () => {
    it('shows no notice, and marks nothing, while no setting needs attention', async () => {
      const wrapper = await openGrouping()
      expect(wrapper.find('.settings-attention-notice').exists()).toBe(false)
      expect(navButton(wrapper, 'GROUPING').find('.settings-attention-dot').exists()).toBe(false)
    })

    it('warns at the top of the section and marks its nav entry and group', async () => {
      groupingAttention.value = 'Beta is broken.'
      const wrapper = await openGrouping()
      const notice = wrapper.get('.settings-attention-notice')
      expect(notice.text()).toContain('Beta is broken.')
      expect(notice.get('button').text()).toBe('Go to Label beta-one →')
      expect(navButton(wrapper, 'GROUPING').find('.settings-attention-dot').exists()).toBe(true)
      const [alphaLink, betaLink] = groupLinks(wrapper)
      expect(alphaLink!.find('.settings-attention-dot').exists()).toBe(false)
      expect(betaLink!.find('.settings-attention-dot').exists()).toBe(true)
    })

    it('marks the section in the nav while another section is showing', async () => {
      groupingAttention.value = 'Beta is broken.'
      const wrapper = mountPanel()
      expect(navButton(wrapper, 'GROUPING').find('.settings-attention-dot').exists()).toBe(true)
      // App's own notice list does not carry another section's warning.
      expect(wrapper.text()).not.toContain('Beta is broken.')
    })

    it('opens the folded setting, scrolls to it and focuses its title from the notice', async () => {
      groupingAttention.value = 'Beta is broken.'
      const wrapper = await openGrouping({ realRows: true })
      const row = wrapper.get('#settings-item-beta-one')
      expect(row.get('.settings-item-toggle').attributes('aria-expanded')).toBe('false')
      await wrapper.get('.settings-attention-notice button').trigger('click')
      await flushPromises()
      // Its folded group card opens first, then the setting's own card.
      expect(
        wrapper.get('#settings-group-grouping-beta h3 button').attributes('aria-expanded'),
      ).toBe('true')
      expect(row.get('.settings-item-toggle').attributes('aria-expanded')).toBe('true')
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
      expect(document.activeElement).toBe(row.get('.settings-item-toggle').element)
    })

    it('goes to the setting without animation when the operator prefers reduced motion', async () => {
      groupingAttention.value = 'Beta is broken.'
      window.matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList)
      try {
        const wrapper = await openGrouping({ realRows: true })
        await wrapper.get('.settings-attention-notice button').trigger('click')
        await flushPromises()
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
          behavior: 'auto',
          block: 'start',
        })
      } finally {
        // @ts-expect-error -- restoring jsdom's absent matchMedia
        delete window.matchMedia
      }
    })

    it('focuses a setting that cannot fold by making its row focusable', async () => {
      const wrapper = await openGrouping({ realRows: true })
      wrapper.findComponent(SettingsAttentionNotices).vm.$emit('go', 'alpha-one')
      await flushPromises()
      const row = wrapper.get('#settings-item-alpha-one')
      expect(row.attributes('tabindex')).toBe('-1')
      expect(document.activeElement).toBe(row.element)
    })

    it('ignores a notice for a setting that is not on the page', async () => {
      const wrapper = await openGrouping({ realRows: true })
      wrapper.findComponent(SettingsAttentionNotices).vm.$emit('go', 'nowhere')
      await flushPromises()
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    })
  })

  describe('opening on one setting from elsewhere (openSetting)', () => {
    it('opens the setting’s group and card, scrolls to it and clears the request', async () => {
      const wrapper = mountPanel({ realRows: true })
      const store = useSettingsStore()
      store.openSetting('grouping', 'beta-one')
      await flushPromises()
      const row = wrapper.get('#settings-item-beta-one')
      expect(
        wrapper.get('#settings-group-grouping-beta h3 button').attributes('aria-expanded'),
      ).toBe('true')
      expect(row.get('.settings-item-toggle').attributes('aria-expanded')).toBe('true')
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
      expect(document.activeElement).toBe(row.get('.settings-item-toggle').element)
      expect(store.focusSetting).toBeNull()
    })

    it('waits while the panel is closed', async () => {
      mountPanel({ realRows: true })
      const store = useSettingsStore()
      store.focusSetting = { section: 'grouping', settingId: 'beta-one' }
      await flushPromises()
      expect(store.focusSetting).not.toBeNull()
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    })

    it('waits while another section is showing', async () => {
      const wrapper = await openGrouping({ realRows: true })
      const store = useSettingsStore()
      store.open = true
      store.focusSetting = { section: 'ungrouped', settingId: 'lone' }
      await flushPromises()
      expect(store.focusSetting).not.toBeNull()
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
      expect(wrapper.find('#settings-item-lone').exists()).toBe(false)
    })
  })

  describe('unsaved changes', () => {
    it('lists the settings with changes waiting, by title', async () => {
      const wrapper = await openGrouping()
      const rows = wrapper.findAllComponents(SettingRow)
      rows[1]!.vm.$emit('stage', 'alpha-one', () => undefined)
      rows[3]!.vm.$emit('stage', 'beta-one', () => undefined)
      await flushPromises()
      const bar = wrapper.get('#settings-footer')
      expect(bar.text()).toContain('2 unsaved changes')
      expect(bar.text()).toContain('Label alpha-one, Label beta-one')
    })

    it('names a staged change it has no setting for by its id', async () => {
      const wrapper = await openGrouping()
      wrapper.findAllComponents(SettingRow)[0]!.vm.$emit('stage', 'ghost-setting', () => undefined)
      await flushPromises()
      expect(wrapper.get('#settings-footer').text()).toContain('ghost-setting')
    })

    it('discards: forgets the changes, reloads what is saved and remounts every control', async () => {
      const wrapper = await openGrouping()
      const firstRow = wrapper.findAllComponents(SettingRow)[0]!
      firstRow.vm.$emit('stage', 'alpha-one', () => undefined)
      await flushPromises()
      await wrapper.get('#settings-discard-btn').trigger('click')
      await flushPromises()
      expect(refreshSettings).toHaveBeenCalledTimes(1)
      expect(wrapper.get('#settings-footer [role="status"]').text()).toBe('')
      expect(wrapper.find('#settings-discard-btn').exists()).toBe(false)
      // A remount: the rows are new component instances.
      expect(wrapper.findAllComponents(SettingRow)[0]!.vm).not.toBe(firstRow.vm)
    })
  })

  describe('theme', () => {
    it('has no palette of its own and no dark / light toggle', async () => {
      // Settings follows the app (and NIGHT's red) rather than pinning a
      // light island of its own, which broke when combined with NIGHT.
      const wrapper = await openGrouping()
      const panel = wrapper.get('#settings-panel')
      expect(panel.classes()).not.toContain('theme-light')
      expect(wrapper.find('.settings-theme-toggle').exists()).toBe(false)
    })
  })
})
