import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import AllCategoriesGlyph from './AllCategoriesGlyph.vue'

describe('AllCategoriesGlyph', () => {
  it('renders one decorative 19px svg coloured by currentColor', () => {
    const wrapper = mount(AllCategoriesGlyph)
    const svgs = wrapper.findAll('svg')
    expect(svgs).toHaveLength(1)
    expect(svgs[0]!.attributes('aria-hidden')).toBe('true')
    expect(svgs[0]!.attributes('width')).toBe('19')
    expect(svgs[0]!.attributes('height')).toBe('19')
    expect(svgs[0]!.attributes('viewBox')).toBe('0 0 24 24')
  })

  it('draws a 2x2 grid of outlined squares, one in each quadrant', () => {
    const squares = mount(AllCategoriesGlyph).findAll('rect')
    const corners = squares.map((square) => `${square.attributes('x')},${square.attributes('y')}`)
    expect(corners.sort()).toEqual(['13,13', '13,3', '3,13', '3,3'])
    for (const square of squares) {
      expect(square.attributes('width')).toBe('8')
      expect(square.attributes('height')).toBe('8')
      expect(square.attributes('stroke')).toBe('currentColor')
    }
  })

  it('takes a size for rails that draw their glyphs smaller', () => {
    const svg = mount(AllCategoriesGlyph, { props: { size: 16 } }).find('svg')
    expect(svg.attributes('width')).toBe('16')
    expect(svg.attributes('height')).toBe('16')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(AllCategoriesGlyph)
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
