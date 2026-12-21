import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SdrKnownFrequencyDotGlyph from './SdrKnownFrequencyDotGlyph.vue'

enableAutoUnmount(afterEach)

describe('SdrKnownFrequencyDotGlyph', () => {
  it('draws the green dot inside its line-masking wrapper', () => {
    const wrapper = mount(SdrKnownFrequencyDotGlyph)
    expect(wrapper.classes()).toContain('sdr-wf-known-dot')
    const circle = wrapper.find('svg.sdr-wf-known-dot-glyph circle')
    expect(circle.attributes('style')).toBe('fill: var(--accent);')
    expect(circle.attributes('r')).toBe('2.8')
  })

  it('is hidden from assistive tech, leaving the name to its button', async () => {
    const wrapper = mount(SdrKnownFrequencyDotGlyph, { attachTo: document.body })
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})
