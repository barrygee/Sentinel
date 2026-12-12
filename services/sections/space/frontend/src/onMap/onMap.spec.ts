// The FILTER pane's ON THE MAP section: its row, the section layout and the
// store wiring (the sky plot under the list has its own spec).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import { useSpaceStore } from '../stores/space'
import SpaceOnMapControl from './SpaceOnMapControl.vue'
import SpaceOnMapRow from './SpaceOnMapRow.vue'
import SpaceOnMapSection, { type OnMapSatellite } from './SpaceOnMapSection.vue'
import { MIN_RESULTS_ROOM_PX } from './useResultsRoom'

let wrapper: VueWrapper | null = null
let rowHost: VueWrapper | null = null

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

afterEach(() => {
  rowHost?.unmount()
  rowHost = null
  if (wrapper && !wrapper.vm.$.isUnmounted) wrapper.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

const ALTAIR: OnMapSatellite = {
  noradId: '61779',
  name: 'ALTAIR (RS65S)',
  secondary: 'AMATEUR · NORAD 61779',
}
const ASRTU: OnMapSatellite = {
  noradId: '61781',
  name: 'ASRTU-1 (AO-123)',
  secondary: 'AMATEUR · NORAD 61781',
}
const BEESAT: OnMapSatellite = { noradId: '35933', name: 'BEESAT-1', secondary: 'NORAD 35933' }

/**
 * Mounts a row inside a `<ul>`, as the section always renders it. Returns the
 * row's own wrapper, so emitted events and exposed methods are the row's.
 */
function mountRow(satellite: OnMapSatellite = ALTAIR, expanded = false): VueWrapper {
  const host = mount(
    defineComponent({
      render: () =>
        h('ul', [
          h(
            SpaceOnMapRow,
            { ...satellite, expanded },
            { accordion: () => h('p', { class: 'test-accordion' }, 'ACCORDION') },
          ),
        ]),
    }),
    { attachTo: document.body },
  )
  rowHost = host
  // The row tests only read emitted events and query the DOM, which the base
  // wrapper type covers.
  return host.getComponent(SpaceOnMapRow) as unknown as VueWrapper
}

/** Removes a row the way the operator does: ✕ to arm it, then ✓. */
async function removeVia(host: VueWrapper, subject: string): Promise<void> {
  await host.get(`button[aria-label="Remove ${subject}"]`).trigger('click')
  await host.get(`button[aria-label="Confirm remove ${subject}"]`).trigger('click')
}

describe('SpaceOnMapRow', () => {
  const selectButton = () => wrapper!.get('.space-on-map-row-info')
  const removeButton = () => wrapper!.get('.space-on-map-row-remove .ba-armed-remove-trigger')

  it('shows the name and the category line, like a FILTER result row', () => {
    wrapper = mountRow()
    expect(wrapper.get('.space-on-map-row-primary').text()).toBe('ALTAIR (RS65S)')
    expect(wrapper.get('.space-on-map-row-secondary').text()).toBe('AMATEUR · NORAD 61779')
  })

  it('is a disclosure button named by the satellite, shut by default, that asks to toggle', async () => {
    wrapper = mountRow()
    expect(selectButton().attributes('aria-label')).toBe('ALTAIR (RS65S), AMATEUR · NORAD 61779')
    expect(selectButton().attributes('aria-expanded')).toBe('false')
    expect(selectButton().attributes('aria-controls')).toBeUndefined()
    expect(wrapper.find('.space-on-map-row-body').exists()).toBe(false)
    expect(wrapper.find('.test-accordion').exists()).toBe(false)
    expect(wrapper.get('li').classes()).not.toContain('space-on-map-row--expanded')
    await selectButton().trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([['61779']])
  })

  it('shows a chevron, hidden from assistive tech', () => {
    wrapper = mountRow()
    const chevron = wrapper.get('.space-on-map-row-chevron')
    expect(chevron.attributes('aria-hidden')).toBe('true')
    expect(chevron.find('svg').exists()).toBe(true)
  })

  it('puts the chevron last, after the ✕', () => {
    wrapper = mountRow()
    const controls = [...wrapper.get('.space-on-map-row-header').element.children].map(
      (child) => child.className,
    )
    expect(controls.at(-2)).toContain('space-on-map-row-remove')
    expect(controls.at(-1)).toContain('space-on-map-row-chevron')
  })

  it('clicking the chevron asks to toggle the row, open or shut', async () => {
    wrapper = mountRow()
    await wrapper.get('.space-on-map-row-chevron').trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([['61779']])
    rowHost!.unmount()
    wrapper = mountRow(ALTAIR, true)
    await wrapper.get('.space-on-map-row-chevron').trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([['61779']])
  })

  it('keeps the chevron out of the tab order: the name button is the keyboard control', () => {
    wrapper = mountRow()
    const chevron = wrapper.get('.space-on-map-row-chevron')
    expect(chevron.element.tagName).toBe('SPAN')
    expect(chevron.attributes('tabindex')).toBeUndefined()
  })

  it('when open, shows the accordion under the row, controlled by its button', () => {
    wrapper = mountRow(ALTAIR, true)
    const body = wrapper.get('.space-on-map-row-body')
    expect(body.attributes('id')).toBe('space-on-map-row-body-61779')
    expect(selectButton().attributes('aria-expanded')).toBe('true')
    expect(selectButton().attributes('aria-controls')).toBe('space-on-map-row-body-61779')
    expect(body.get('.test-accordion').text()).toBe('ACCORDION')
    expect(wrapper.get('li').classes()).toContain('space-on-map-row--expanded')
  })

  it('has a ✕ named for the satellite, with a Remove tooltip, that asks to remove it once confirmed', async () => {
    wrapper = mountRow()
    expect(removeButton().attributes('aria-label')).toBe('Remove ALTAIR (RS65S) from map')
    expect(removeButton().attributes('data-tooltip')).toBe('Remove')
    expect(removeButton().text()).toBe('✕')
    await removeButton().trigger('click')
    expect(wrapper.emitted('remove')).toBeUndefined()
    await wrapper
      .get('button[aria-label="Confirm remove ALTAIR (RS65S) from map"]')
      .trigger('click')
    expect(wrapper.emitted('remove')).toEqual([['61779']])
    expect(wrapper.emitted('toggle')).toBeUndefined()
  })

  it('reports the pointer entering and leaving the row', async () => {
    wrapper = mountRow()
    await wrapper.get('li').trigger('mouseenter')
    await wrapper.get('li').trigger('mouseleave')
    expect(wrapper.emitted('hover')).toEqual([['61779'], [null]])
  })

  it('reports keyboard focus on its select button the same way', async () => {
    wrapper = mountRow()
    await selectButton().trigger('focus')
    await selectButton().trigger('blur')
    expect(wrapper.emitted('hover')).toEqual([['61779'], [null]])
  })

  it('has no axe violations, shut or open', async () => {
    wrapper = mountRow()
    expect(await axe(document.body)).toHaveNoViolations()
    rowHost!.unmount()
    wrapper = mountRow(ALTAIR, true)
    // The list itself: the bare test page has no landmarks for the open body to sit in.
    expect(await axe(rowHost!.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SpaceOnMapSection', () => {
  const header = () => wrapper!.get('.base-accordion-toggle')

  function mountSection(
    added: OnMapSatellite[],
    expanded = true,
    expandedNoradId = '',
  ): VueWrapper {
    return mount(SpaceOnMapSection, {
      props: {
        added,
        expanded,
        expandedNoradId,
        'onUpdate:expanded': (value: boolean) => wrapper?.setProps({ expanded: value }),
      },
      slots: {
        accordion: '<p class="test-accordion">ACCORDION</p>',
        skyPlot: '<p class="test-sky-plot">SKY PLOT</p>',
      },
      attachTo: document.body,
    })
  }

  /** Acts as the parent would: drops a removed satellite from the list. */
  function removeOnRequest(): void {
    wrapper!.vm.$.vnode.props!.onRemove = (noradId: string) =>
      wrapper!.setProps({
        added: (wrapper!.props() as { added: OnMapSatellite[] }).added.filter(
          (satellite) => satellite.noradId !== noradId,
        ),
      })
  }

  it('is an On the map disclosure whose header counts the added satellites', async () => {
    wrapper = mountSection([ALTAIR, ASRTU], false)
    expect(header().text()).toContain('On the map')
    expect(header().text()).toContain('2 added · max 12')
    expect(header().attributes('aria-expanded')).toBe('false')
    await header().trigger('click')
    expect(header().attributes('aria-expanded')).toBe('true')
  })

  it('lists each added satellite in a named list, with the sky plot under it', () => {
    wrapper = mountSection([ALTAIR, ASRTU])
    const list = wrapper.get('ul')
    expect(list.attributes('aria-label')).toBe('Added satellites')
    expect(list.findAll('li').map((row) => row.get('.space-on-map-row-primary').text())).toEqual([
      'ALTAIR (RS65S)',
      'ASRTU-1 (AO-123)',
    ])
    expect(wrapper.find('.space-on-map-clear-all').exists()).toBe(false)
    expect(wrapper.find('.space-on-map-empty').exists()).toBe(false)
    // The plot comes after the list, not inside it.
    const plot = wrapper.get('.test-sky-plot').element
    expect(
      list.element.compareDocumentPosition(plot) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(list.element.contains(plot)).toBe(false)
  })

  it('says how to add a satellite when none are added, with no list or sky plot', () => {
    wrapper = mountSection([])
    expect(wrapper.get('.space-on-map-empty').text()).toBe(
      'No satellites added. Open a satellite below and press “Add to map”.',
    )
    expect(wrapper.find('ul').exists()).toBe(false)
    expect(wrapper.find('.test-sky-plot').exists()).toBe(false)
  })

  it('passes a row’s toggle and hover up', async () => {
    wrapper = mountSection([ALTAIR])
    await wrapper.get('.space-on-map-row-info').trigger('click')
    await wrapper.get('li').trigger('mouseenter')
    await wrapper.get('li').trigger('mouseleave')
    expect(wrapper.emitted('toggle')).toEqual([[ALTAIR]])
    expect(wrapper.emitted('hover')).toEqual([['61779'], [null]])
  })

  it('opens only the row it is told to, with the accordion slot under it', () => {
    wrapper = mountSection([ALTAIR, ASRTU], true, '61781')
    const rows = wrapper.findAll('li')
    expect(rows.map((row) => row.find('.test-accordion').exists())).toEqual([false, true])
    expect(rows[1]!.get('.space-on-map-row-info').attributes('aria-expanded')).toBe('true')
  })

  it('scrolls the list, an open row and the sky plot as one box, the body', () => {
    wrapper = mountSection([ALTAIR, ASRTU], true, '61779')
    const body = document.getElementById('space-on-map-body')!
    expect(body.classList).toContain('space-on-map-body')
    expect(body.contains(wrapper.get('ul').element)).toBe(true)
    expect(body.contains(wrapper.get('.test-accordion').element)).toBe(true)
    expect(body.contains(wrapper.get('.test-sky-plot').element)).toBe(true)
    // The list no longer scrolls on its own inside the box.
    expect(wrapper.get('ul').classes()).toEqual(['space-on-map-list'])
  })

  it('after a ✕, focuses the ✕ of the row that took its place', async () => {
    wrapper = mountSection([ALTAIR, ASRTU, BEESAT])
    removeOnRequest()
    await removeVia(wrapper, 'ASRTU-1 (AO-123) from map')
    await flushPromises()
    expect(wrapper.emitted('remove')).toEqual([['61781']])
    expect(document.activeElement).toBe(
      wrapper.get('button[aria-label="Remove BEESAT-1 from map"]').element,
    )
  })

  it('after removing the last row, focuses the ✕ of the one above', async () => {
    wrapper = mountSection([ALTAIR, ASRTU, BEESAT])
    removeOnRequest()
    await removeVia(wrapper, 'BEESAT-1 from map')
    await flushPromises()
    expect(document.activeElement).toBe(
      wrapper.get('button[aria-label="Remove ASRTU-1 (AO-123) from map"]').element,
    )
  })

  it('after removing the only row, focuses the section header', async () => {
    wrapper = mountSection([ALTAIR])
    removeOnRequest()
    await removeVia(wrapper, 'ALTAIR (RS65S) from map')
    await flushPromises()
    expect(document.activeElement).toBe(header().element)
  })

  it('has no axe violations, with satellites and empty', async () => {
    wrapper = mountSection([ALTAIR, ASRTU], true, '61779')
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
    await wrapper.setProps({ added: [], expandedNoradId: '' })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SpaceOnMapSection — room for the results', () => {
  // jsdom has no ResizeObserver: stub one that records its callback, and give
  // the section's parent (standing for the FILTER pane) and the section fixed
  // bottom edges, so the measurement can be driven from the test.
  let resizeCallback: (() => void) | null = null
  class FakeResizeObserver {
    constructor(callback: () => void) {
      resizeCallback = callback
    }
    observe(): void {}
    disconnect(): void {}
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    resizeCallback = null
  })

  function mountMeasured(sectionBottom: number): VueWrapper {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    const mounted = mount(SpaceOnMapSection, {
      props: { added: [ALTAIR], expanded: true, expandedNoradId: '' },
      attachTo: document.body,
    })
    const section = mounted.element as HTMLElement
    section.parentElement!.getBoundingClientRect = () => ({ bottom: 1000 }) as DOMRect
    section.getBoundingClientRect = () => ({ bottom: sectionBottom }) as DOMRect
    return mounted
  }

  it('reports cramped once fewer than two result rows fit under it, and uncramped again', async () => {
    wrapper = mountMeasured(1000 - MIN_RESULTS_ROOM_PX + 1)
    resizeCallback!()
    await nextTick()
    expect(wrapper.emitted('cramped')).toEqual([[true]])
    const section = wrapper.element as HTMLElement
    section.getBoundingClientRect = () => ({ bottom: 500 }) as DOMRect
    resizeCallback!()
    await nextTick()
    expect(wrapper.emitted('cramped')).toEqual([[true], [false]])
  })

  it('says nothing while there is room', async () => {
    wrapper = mountMeasured(500)
    resizeCallback!()
    await nextTick()
    expect(wrapper.emitted('cramped')).toBeUndefined()
  })
})

describe('SpaceOnMapControl', () => {
  const describeSatellite = (noradId: string) => `AMATEUR · NORAD ${noradId}`

  function mountControl(expandedNoradId = ''): VueWrapper {
    return mount(SpaceOnMapControl, {
      // No observer location, so the sky plot fetches nothing (its own spec covers that).
      props: {
        describe: describeSatellite,
        expandedNoradId,
        satelliteControl: null,
        getUserLocation: () => null,
      },
      slots: { accordion: '<p class="test-accordion">ACCORDION</p>' },
      attachTo: document.body,
    })
  }

  function addSatellites(): ReturnType<typeof useSpaceStore> {
    const store = useSpaceStore()
    store.toggleMapSatellite('61779', 'ALTAIR (RS65S)')
    store.toggleMapSatellite('61781', 'ASRTU-1 (AO-123)')
    return store
  }

  it('lists the store’s added satellites, described by the caller', () => {
    addSatellites()
    wrapper = mountControl()
    expect(wrapper.findAll('.space-on-map-row-secondary').map((line) => line.text())).toEqual([
      'AMATEUR · NORAD 61779',
      'AMATEUR · NORAD 61781',
    ])
  })

  it('opens and closes with the store’s persisted flag, closed by default', async () => {
    const store = useSpaceStore()
    wrapper = mountControl()
    expect(store.onMapSectionExpanded).toBe(false)
    await wrapper.get('.base-accordion-toggle').trigger('click')
    expect(store.onMapSectionExpanded).toBe(true)
  })

  it('pressing a row asks to open or shut that satellite, by id and name', async () => {
    addSatellites()
    wrapper = mountControl()
    await wrapper.findAll('.space-on-map-row-info')[1]!.trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([['61781', 'ASRTU-1 (AO-123)']])
  })

  it('shows the caller’s accordion under the row it says is open', () => {
    addSatellites()
    useSpaceStore().onMapSectionExpanded = true
    wrapper = mountControl('61779')
    expect(wrapper.findAll('li').map((row) => row.find('.test-accordion').exists())).toEqual([
      true,
      false,
    ])
  })

  it('hovering a row hands it the ground track, and leaving gives it back', async () => {
    const store = addSatellites()
    wrapper = mountControl()
    await wrapper.findAll('li')[0]!.trigger('mouseenter')
    expect(store.hoveredNoradId).toBe('61779')
    await wrapper.findAll('li')[0]!.trigger('mouseleave')
    expect(store.hoveredNoradId).toBeNull()
  })

  it('✕ takes that satellite off the map', async () => {
    const store = addSatellites()
    wrapper = mountControl()
    await removeVia(wrapper, 'ALTAIR (RS65S) from map')
    expect(store.isOnMap('61779')).toBe(false)
    expect(store.isOnMap('61781')).toBe(true)
  })

  it('going away while a row is hovered clears that hover', async () => {
    const store = addSatellites()
    wrapper = mountControl()
    await wrapper.findAll('li')[0]!.trigger('mouseenter')
    wrapper.unmount()
    wrapper = null
    expect(store.hoveredNoradId).toBeNull()
  })

  it('going away leaves a hover the map set alone', () => {
    const store = addSatellites()
    wrapper = mountControl()
    store.setHoveredSatellite('61781')
    wrapper.unmount()
    wrapper = null
    expect(store.hoveredNoradId).toBe('61781')
  })

  it('has no Clear all: satellites come off one ✕ at a time', () => {
    addSatellites()
    useSpaceStore().onMapSectionExpanded = true
    wrapper = mountControl()
    expect(wrapper.find('.space-on-map-clear-all').exists()).toBe(false)
    expect(wrapper.find('button[aria-label^="Clear all"]').exists()).toBe(false)
  })

  it('a hover removed with ✕ is not cleared again on the way out', async () => {
    const store = addSatellites()
    wrapper = mountControl()
    await wrapper.findAll('li')[0]!.trigger('mouseenter')
    await removeVia(wrapper, 'ALTAIR (RS65S) from map')
    // The map points at another satellite after the row went away.
    store.setHoveredSatellite('99999')
    wrapper.unmount()
    wrapper = null
    expect(store.hoveredNoradId).toBe('99999')
  })

  it('has no axe violations', async () => {
    addSatellites()
    useSpaceStore().onMapSectionExpanded = true
    wrapper = mountControl()
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })

  it('passes the section’s cramped report up', () => {
    addSatellites()
    wrapper = mountControl()
    wrapper.findComponent(SpaceOnMapSection).vm.$emit('cramped', true)
    expect(wrapper.emitted('cramped')).toEqual([[true]])
  })
})
