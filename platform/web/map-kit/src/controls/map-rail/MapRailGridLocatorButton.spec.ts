import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import MapRailGridLocatorButton from './MapRailGridLocatorButton.vue'

describe('MapRailGridLocatorButton', () => {
  it('names the grid alone while the position is unknown', () => {
    const button = mount(MapRailGridLocatorButton, {
      props: { active: false, locator: null },
    }).get('button')

    expect(button.attributes('aria-label')).toBe('Maidenhead grid locator')
    expect(button.attributes('data-tooltip')).toBe('GRID LOCATOR')
  })

  it("carries the operator's locator in its name and tooltip", () => {
    const button = mount(MapRailGridLocatorButton, {
      props: { active: false, locator: 'IO91pm' },
    }).get('button')

    expect(button.attributes('aria-label')).toBe('Maidenhead grid locator, your square IO91pm')
    expect(button.attributes('data-tooltip')).toBe('GRID LOCATOR — YOU: IO91pm')
  })

  it('draws a grid with the middle square filled, hidden from assistive tech', () => {
    const icon = mount(MapRailGridLocatorButton, { props: { active: false, locator: null } }).get(
      'svg',
    )

    expect(icon.findAll('rect')).toHaveLength(2)
    expect(icon.attributes('aria-hidden')).toBe('true')
  })

  it('shows whether the grid is on', () => {
    const isActive = (active: boolean) =>
      mount(MapRailGridLocatorButton, { props: { active, locator: null } })
        .get('button')
        .classes()
        .includes('active')

    expect(isActive(true)).toBe(true)
    expect(isActive(false)).toBe(false)
  })

  it('passes the click through to the section', async () => {
    const onClick = vi.fn()
    const wrapper = mount(MapRailGridLocatorButton, {
      props: { active: false, locator: null },
      attrs: { onClick },
    })

    await wrapper.get('button').trigger('click')

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(MapRailGridLocatorButton, {
      props: { active: true, locator: 'IO91pm' },
    })
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
