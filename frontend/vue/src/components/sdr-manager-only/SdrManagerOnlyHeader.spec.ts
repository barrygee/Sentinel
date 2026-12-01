import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'

// The guide link reads the docs store and needs a router; it has its own spec.
vi.mock('@/components/shared/GuideLinkButton.vue', () => ({
  default: defineComponent({
    name: 'GuideLinkButton',
    setup: () => () => h('span', { class: 'guide-link-stub' }),
  }),
}))
import { axe } from 'jest-axe'
import SdrManagerOnlyHeader from './SdrManagerOnlyHeader.vue'

describe('SdrManagerOnlyHeader', () => {
  it("is the app's nav bar, so it takes the full app's #nav styles", () => {
    const wrapper = mount(SdrManagerOnlyHeader)

    expect(wrapper.get('header').attributes('id')).toBe('nav')
  })

  it('names the app by its logo', () => {
    const wrapper = mount(SdrManagerOnlyHeader)

    expect(wrapper.get('img').attributes('alt')).toBe('SENTINEL')
  })

  it('is the logo and the guide link: no section list and no mode badge', () => {
    const wrapper = mount(SdrManagerOnlyHeader)

    expect(wrapper.find('nav').exists()).toBe(false)
    expect(wrapper.get('header#nav').element.children).toHaveLength(2)
    expect(wrapper.find('.guide-link-stub').exists()).toBe(true)
  })

  it('has no axe violations', async () => {
    const wrapper = mount(SdrManagerOnlyHeader, { attachTo: document.body })

    expect(await axe(wrapper.element)).toHaveNoViolations()
    wrapper.unmount()
  })
})
