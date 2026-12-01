import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { axe } from 'jest-axe'
import SettingItemToggle from './SettingItemToggle.vue'
import ChevronIcon from '@sentinel/ui/icons/ChevronIcon.vue'

function mountToggle(expanded: boolean) {
  return mount(SettingItemToggle, {
    props: { label: 'Hotspot', expanded, controlsId: 'settings-item-body-hotspot' },
  })
}

describe('SettingItemToggle', () => {
  it('is a button named by the card title, in the title style', () => {
    const button = mountToggle(false).get('button')

    expect(button.attributes('type')).toBe('button')
    expect(button.get('.settings-item-label').text()).toBe('Hotspot')
    expect(button.text()).toBe('Hotspot')
  })

  it('points at the control it shows and hides', () => {
    expect(mountToggle(false).get('button').attributes('aria-controls')).toBe(
      'settings-item-body-hotspot',
    )
  })

  it.each([
    [false, 'false'],
    [true, 'true'],
  ])('says whether the card is open (expanded=%s)', (expanded, ariaExpanded) => {
    const wrapper = mountToggle(expanded)

    expect(wrapper.get('button').attributes('aria-expanded')).toBe(ariaExpanded)
    expect(wrapper.findComponent(ChevronIcon).props('open')).toBe(expanded)
  })

  it.each([
    [false, 'chevron-icon--closed'],
    [true, 'chevron-icon--open'],
  ])('points its chevron right when folded, down when open (expanded=%s)', (expanded, turned) => {
    expect(mountToggle(expanded).get('.chevron-icon').classes()).toContain(turned)
  })

  it('asks the card to open or fold when clicked, leaving the state to the card', async () => {
    const wrapper = mountToggle(false)

    await wrapper.get('button').trigger('click')
    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('toggle')).toEqual([[], []])
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
  })

  it.each([false, true])('has no axe violations (expanded=%s)', async (expanded) => {
    // With the element it controls, so aria-controls points at something real.
    const CardTitle = defineComponent({
      setup: () => () =>
        h('div', [
          h(SettingItemToggle, { label: 'Hotspot', expanded, controlsId: 'body' }),
          h('div', { id: 'body' }, 'Control'),
        ]),
    })
    const wrapper = mount(CardTitle, { attachTo: document.body })

    expect(await axe(wrapper.element)).toHaveNoViolations()
    wrapper.unmount()
  })

  it('shows a folded card’s summary beside the chevron, as part of its name', () => {
    const wrapper = mount(SettingItemToggle, {
      props: {
        label: 'HTTPS',
        expanded: false,
        controlsId: 'body',
        summary: 'Currently using HTTP',
      },
    })
    const end = wrapper.get('.settings-item-toggle-end')
    expect(end.get('.settings-item-summary').text()).toBe('Currently using HTTP')
    // Summary, then the chevron, at the row's right edge.
    expect(end.element.lastElementChild!.classList).toContain('chevron-icon')
    // A hidden comma keeps the title and the summary apart when read out.
    expect(wrapper.get('button').text()).toBe('HTTPS, Currently using HTTP')
  })

  it('shows no summary when there is none', () => {
    expect(mountToggle(false).find('.settings-item-summary').exists()).toBe(false)
  })

  // Quiet: a footnote's small grey label (the map credits), not a card title.
  it('takes the quiet look only when asked', () => {
    expect(mountToggle(false).get('button').classes()).not.toContain('settings-item-toggle--quiet')
    const quiet = mount(SettingItemToggle, {
      props: { label: 'Map data credits', expanded: false, controlsId: 'credits', quiet: true },
    })
    expect(quiet.get('button').classes()).toContain('settings-item-toggle--quiet')
  })
})
