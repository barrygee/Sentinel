// The FILTER pane's ON THE MAP section: its row, its Clear all control, the
// section layout and the store wiring.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import { useSpaceStore } from '../stores/space'
import SpaceOnMapClearAll from './SpaceOnMapClearAll.vue'
import SpaceOnMapControl from './SpaceOnMapControl.vue'
import SpaceOnMapRow from './SpaceOnMapRow.vue'
import SpaceOnMapSection, { type OnMapSatellite } from './SpaceOnMapSection.vue'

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

describe('SpaceOnMapRow', () => {
  const selectButton = () => wrapper!.get('.space-on-map-row-info')
  const removeButton = () => wrapper!.get('.space-on-map-row-remove')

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

  it('when open, shows the accordion under the row, controlled by its button', () => {
    wrapper = mountRow(ALTAIR, true)
    const body = wrapper.get('.space-on-map-row-body')
    expect(body.attributes('id')).toBe('space-on-map-row-body-61779')
    expect(selectButton().attributes('aria-expanded')).toBe('true')
    expect(selectButton().attributes('aria-controls')).toBe('space-on-map-row-body-61779')
    expect(body.get('.test-accordion').text()).toBe('ACCORDION')
    expect(wrapper.get('li').classes()).toContain('space-on-map-row--expanded')
  })

  it('has a ✕ named for the satellite, with a Remove tooltip, that asks to remove it', async () => {
    wrapper = mountRow()
    expect(removeButton().attributes('aria-label')).toBe('Remove ALTAIR (RS65S) from map')
    expect(removeButton().attributes('data-tooltip')).toBe('Remove')
    expect(removeButton().text()).toBe('✕')
    await removeButton().trigger('click')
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

describe('SpaceOnMapClearAll', () => {
  const button = (name: string) => wrapper!.get(`button[aria-label="${name}"]`)

  function mountClearAll(count = 3): VueWrapper {
    return mount(SpaceOnMapClearAll, { props: { count }, attachTo: document.body })
  }

  it('starts as a bin button with a Clear all tooltip, named with the count', () => {
    wrapper = mountClearAll()
    const bin = button('Clear all 3 satellites from map')
    expect(bin.attributes('data-tooltip')).toBe('Clear all')
    // The tooltip opens to the bin's left, inside the pane.
    expect(bin.classes()).toContain('ba-icon-action--tip-left')
    expect(bin.find('svg').exists()).toBe(true)
    expect(wrapper.find('.space-on-map-clear-all-question').exists()).toBe(false)
  })

  it('says "satellite" for one', () => {
    wrapper = mountClearAll(1)
    expect(wrapper.find('button[aria-label="Clear all 1 satellite from map"]').exists()).toBe(true)
  })

  it('asks in place on the first press, with focus on Cancel, and clears nothing yet', async () => {
    wrapper = mountClearAll()
    await button('Clear all 3 satellites from map').trigger('click')
    await flushPromises()
    expect(wrapper.get('.space-on-map-clear-all-question').text()).toBe('Clear 3 satellites?')
    expect(button('Confirm clear all 3 satellites from map').attributes('data-tooltip')).toBe(
      'Confirm clear all',
    )
    expect(document.activeElement).toBe(button('Cancel clear all').element)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })

  it('cancelling puts the bin back and focuses it, without clearing', async () => {
    wrapper = mountClearAll()
    await button('Clear all 3 satellites from map').trigger('click')
    await flushPromises()
    await button('Cancel clear all').trigger('click')
    await flushPromises()
    expect(wrapper.find('.space-on-map-clear-all-question').exists()).toBe(false)
    expect(document.activeElement).toBe(button('Clear all 3 satellites from map').element)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })

  it('confirming asks to clear and drops the question', async () => {
    wrapper = mountClearAll()
    await button('Clear all 3 satellites from map').trigger('click')
    await flushPromises()
    await button('Confirm clear all 3 satellites from map').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.find('.space-on-map-clear-all-question').exists()).toBe(false)
  })

  it('has no axe violations, at rest or armed', async () => {
    wrapper = mountClearAll()
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
    await button('Clear all 3 satellites from map').trigger('click')
    await flushPromises()
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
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
      slots: { accordion: '<p class="test-accordion">ACCORDION</p>' },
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

  it('lists each added satellite in a named list, then Clear all', () => {
    wrapper = mountSection([ALTAIR, ASRTU])
    const list = wrapper.get('ul')
    expect(list.attributes('aria-label')).toBe('Added satellites')
    expect(list.findAll('li').map((row) => row.get('.space-on-map-row-primary').text())).toEqual([
      'ALTAIR (RS65S)',
      'ASRTU-1 (AO-123)',
    ])
    expect(wrapper.find('.space-on-map-clear-all').exists()).toBe(true)
    expect(wrapper.find('.space-on-map-empty').exists()).toBe(false)
  })

  it('says how to add a satellite when none are added, with no list or Clear all', () => {
    wrapper = mountSection([])
    expect(wrapper.get('.space-on-map-empty').text()).toBe(
      'No satellites added. Open a satellite below and press “Add to map”.',
    )
    expect(wrapper.find('ul').exists()).toBe(false)
    expect(wrapper.find('.space-on-map-clear-all').exists()).toBe(false)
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

  it('lets the list grow past its scroll cap while a row is open', async () => {
    wrapper = mountSection([ALTAIR, ASRTU])
    expect(wrapper.get('ul').classes()).not.toContain('space-on-map-list--expanded')
    await wrapper.setProps({ expandedNoradId: '61779' })
    expect(wrapper.get('ul').classes()).toContain('space-on-map-list--expanded')
  })

  it('after a ✕, focuses the ✕ of the row that took its place', async () => {
    wrapper = mountSection([ALTAIR, ASRTU, BEESAT])
    removeOnRequest()
    await wrapper.get('button[aria-label="Remove ASRTU-1 (AO-123) from map"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('remove')).toEqual([['61781']])
    expect(document.activeElement).toBe(
      wrapper.get('button[aria-label="Remove BEESAT-1 from map"]').element,
    )
  })

  it('after removing the last row, focuses the ✕ of the one above', async () => {
    wrapper = mountSection([ALTAIR, ASRTU, BEESAT])
    removeOnRequest()
    await wrapper.get('button[aria-label="Remove BEESAT-1 from map"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(
      wrapper.get('button[aria-label="Remove ASRTU-1 (AO-123) from map"]').element,
    )
  })

  it('after removing the only row, focuses the section header', async () => {
    wrapper = mountSection([ALTAIR])
    removeOnRequest()
    await wrapper.get('button[aria-label="Remove ALTAIR (RS65S) from map"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(header().element)
  })

  it('a confirmed Clear all asks to clear and focuses the section header', async () => {
    wrapper = mountSection([ALTAIR, ASRTU])
    await wrapper.get('button[aria-label="Clear all 2 satellites from map"]').trigger('click')
    await flushPromises()
    await wrapper
      .get('button[aria-label="Confirm clear all 2 satellites from map"]')
      .trigger('click')
    expect(wrapper.emitted('clearAll')).toHaveLength(1)
    expect(document.activeElement).toBe(header().element)
  })

  it('has no axe violations, with satellites and empty', async () => {
    wrapper = mountSection([ALTAIR, ASRTU], true, '61779')
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
    await wrapper.setProps({ added: [], expandedNoradId: '' })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SpaceOnMapControl', () => {
  const describeSatellite = (noradId: string) => `AMATEUR · NORAD ${noradId}`

  function mountControl(expandedNoradId = ''): VueWrapper {
    return mount(SpaceOnMapControl, {
      props: { describe: describeSatellite, expandedNoradId },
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
    await wrapper.get('button[aria-label="Remove ALTAIR (RS65S) from map"]').trigger('click')
    expect(store.isOnMap('61779')).toBe(false)
    expect(store.isOnMap('61781')).toBe(true)
  })

  it('a confirmed Clear all takes every added satellite off', async () => {
    const store = addSatellites()
    wrapper = mountControl()
    await wrapper.get('button[aria-label="Clear all 2 satellites from map"]').trigger('click')
    await flushPromises()
    await wrapper
      .get('button[aria-label="Confirm clear all 2 satellites from map"]')
      .trigger('click')
    expect(store.mapSatelliteCount).toBe(0)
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

  it('a hover removed with ✕ or Clear all is not cleared again on the way out', async () => {
    const store = addSatellites()
    wrapper = mountControl()
    await wrapper.findAll('li')[0]!.trigger('mouseenter')
    await wrapper.get('button[aria-label="Remove ALTAIR (RS65S) from map"]').trigger('click')
    // The map points at the other satellite after the row went away.
    store.setHoveredSatellite('61781')
    await wrapper.get('button[aria-label="Clear all 1 satellite from map"]').trigger('click')
    await flushPromises()
    await wrapper
      .get('button[aria-label="Confirm clear all 1 satellite from map"]')
      .trigger('click')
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
})
