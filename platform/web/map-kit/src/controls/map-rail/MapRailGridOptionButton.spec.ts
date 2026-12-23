import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { bngGridSystem } from '@sentinel/map-kit/utils/grids/bngGridSystem'
import { maidenheadGridSystem } from '@sentinel/map-kit/utils/grids/maidenhead'
import MapRailGridOptionButton from './MapRailGridOptionButton.vue'

function mountOption(
  props: { active?: boolean; reference?: string | null } = {},
  attrs: Record<string, unknown> = {},
) {
  return mount(MapRailGridOptionButton, {
    props: { gridSystem: maidenheadGridSystem, active: false, reference: null, ...props },
    attrs,
  })
}

describe('MapRailGridOptionButton', () => {
  it('shows the short text and names the grid alone while the position is unknown', () => {
    const button = mountOption().get('button')
    expect(button.text()).toBe('MH')
    expect(button.attributes('aria-label')).toBe('Maidenhead Locator (MH)')
    expect(button.attributes('data-tooltip')).toBe('MAIDENHEAD LOCATOR')
  })

  it("carries the operator's reference in its name and tooltip", () => {
    const button = mountOption({ reference: 'IO91pm' }).get('button')
    expect(button.attributes('aria-label')).toBe('Maidenhead Locator (MH), your square IO91pm')
    expect(button.attributes('data-tooltip')).toBe('MAIDENHEAD LOCATOR — YOU: IO91pm')
  })

  it('says where a single country’s grid can be used while it has no reference', async () => {
    const wrapper = mount(MapRailGridOptionButton, {
      props: { gridSystem: bngGridSystem, active: false, reference: null },
    })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('British National Grid (BNG), GB only')
    expect(button.attributes('data-tooltip')).toBe('BNG — GB ONLY')
    await wrapper.setProps({ reference: 'TQ 3026 7964' })
    expect(button.attributes('data-tooltip')).toBe('BNG — YOU: TQ 3026 7964')
  })

  it.each([true, false])('says whether its grid is showing: %s', (active) => {
    const button = mountOption({ active }).get('button')
    expect(button.attributes('aria-pressed')).toBe(String(active))
    expect(button.classes('active')).toBe(active)
  })

  it('passes the click through to the menu', async () => {
    const onClick = vi.fn()
    await mountOption({}, { onClick }).get('button').trigger('click')
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountOption({ active: true, reference: 'IO91pm' })
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
