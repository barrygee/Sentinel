import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe, toHaveNoViolations } from 'jest-axe'
import AllCategoriesGlyph from '@sentinel/ui/icons/AllCategoriesGlyph.vue'
import SpaceFilterSubTabIcon from './SpaceFilterSubTabIcon.vue'

expect.extend(toHaveNoViolations)

// Every sub-tab this section registers — ALL SATELLITES and each category —
// plus an id it does not know, which must fall through to the shared fallback.
const CATEGORIES = [
  'all',
  'space_station',
  'active',
  'weather',
  'navigation',
  'military',
  'amateur',
  'science',
  'cubesat',
]

describe('SpaceFilterSubTabIcon', () => {
  it.each(CATEGORIES)('renders one decorative 19px glyph for "%s"', (category) => {
    const wrapper = mount(SpaceFilterSubTabIcon, { props: { category } })
    const svgs = wrapper.findAll('svg')
    expect(svgs).toHaveLength(1)
    expect(svgs[0]!.attributes('aria-hidden')).toBe('true')
    expect(svgs[0]!.attributes('width')).toBe('19')
    expect(wrapper.html()).toContain('currentColor')
  })

  it('draws its own glyph for every known category, and the fallback only for an unknown one', () => {
    const glyphFor = (category: string) =>
      mount(SpaceFilterSubTabIcon, { props: { category } }).find('svg').html()
    const fallback = glyphFor('not-a-category')
    expect(glyphFor('another-unknown')).toBe(fallback)
    for (const category of CATEGORIES) expect(glyphFor(category)).not.toBe(fallback)
  })

  it('gives ALL SATELLITES a glyph of its own, unlike any category’s', () => {
    const glyphFor = (category: string) =>
      mount(SpaceFilterSubTabIcon, { props: { category } }).find('svg').html()
    const allGlyph = glyphFor('all')
    for (const category of CATEGORIES.filter((id) => id !== 'all')) {
      expect(glyphFor(category)).not.toBe(allGlyph)
    }
  })

  it('draws the shared four-square ALL glyph for "all", so every rail’s ALL tab looks the same', () => {
    const glyph = mount(SpaceFilterSubTabIcon, { props: { category: 'all' } })
      .find('svg')
      .html()
    expect(glyph).toBe(mount(AllCategoriesGlyph).find('svg').html())
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(SpaceFilterSubTabIcon, { props: { category: 'space_station' } })
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
