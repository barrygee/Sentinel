import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { GRID_SYSTEMS } from '@sentinel/map-kit/utils/grids/gridSystems'
import MapRailGridMenu from './MapRailGridMenu.vue'

type MenuProps = InstanceType<typeof MapRailGridMenu>['$props']

function mountMenu(props: Partial<MenuProps> = {}) {
  const wrapper = mount(MapRailGridMenu, {
    props: {
      buttonId: 'test-grid-btn',
      panelId: 'test-grid-panel',
      selectedGrid: null,
      position: null,
      ...props,
    },
  })
  const panel = wrapper.get('#test-grid-panel')
  return {
    wrapper,
    trigger: wrapper.get('#test-grid-btn'),
    panel,
    options: panel.findAll('button'),
    panelHidden: () => (panel.element as HTMLElement).style.display === 'none',
  }
}

describe('MapRailGridMenu', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'fonts')
  })

  it('loads the font of its hidden options at once, and copes when that fails', () => {
    const load = vi.fn().mockRejectedValue(new Error('offline'))
    Object.defineProperty(document, 'fonts', { configurable: true, value: { load } })
    const { panelHidden } = mountMenu()
    expect(panelHidden()).toBe(true)
    expect(load).toHaveBeenCalledExactlyOnceWith("500 12px 'Barlow Condensed'")
  })

  it('opens and closes the panel of grids it controls', async () => {
    const { trigger, panelHidden } = mountMenu()
    expect(trigger.attributes('aria-controls')).toBe('test-grid-panel')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(panelHidden()).toBe(true)

    await trigger.trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(panelHidden()).toBe(false)

    await trigger.trigger('click')
    expect(panelHidden()).toBe(true)
  })

  it('says which grid is on, and lights up only while one is', async () => {
    const { wrapper, trigger } = mountMenu()
    expect(trigger.attributes('aria-label')).toBe('Grid: off')
    expect(trigger.classes('active')).toBe(false)
    // Opening the panel turns nothing on.
    await trigger.trigger('click')
    expect(trigger.classes('active')).toBe(false)

    await wrapper.setProps({ selectedGrid: 'maidenhead' })
    expect(trigger.attributes('aria-label')).toBe('Grid: Maidenhead Locator (MH)')
    expect(trigger.classes('active')).toBe(true)
  })

  it('offers every grid in order, with the one showing pressed', () => {
    const { options } = mountMenu({ selectedGrid: 'maidenhead' })
    expect(options.map((option) => option.text())).toEqual(GRID_SYSTEMS.map(({ glyph }) => glyph))
    expect(options.map((option) => option.attributes('aria-pressed'))).toEqual(
      GRID_SYSTEMS.map(({ id }) => String(id === 'maidenhead')),
    )
  })

  it("gives each grid the operator's reference once their position is known", async () => {
    const { wrapper, options } = mountMenu()
    expect(options[0]!.attributes('data-tooltip')).toBe('MAIDENHEAD LOCATOR')
    await wrapper.setProps({ position: [-0.72, 51.52] })
    expect(options[0]!.attributes('data-tooltip')).toBe('MAIDENHEAD LOCATOR — YOU: IO91pm')
  })

  it('reports the grid pressed', async () => {
    const { wrapper, options } = mountMenu()
    await options[0]!.trigger('click')
    expect(wrapper.emitted('select')).toEqual([['maidenhead']])
  })

  it('has no accessibility violations while open', async () => {
    const { wrapper, trigger } = mountMenu({ selectedGrid: 'maidenhead', position: [-0.72, 51.52] })
    await trigger.trigger('click')
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
