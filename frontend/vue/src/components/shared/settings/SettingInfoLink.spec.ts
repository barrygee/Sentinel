import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingInfoLink from './SettingInfoLink.vue'

/**
 * The ⓘ beside a setting's title. It leaves Sentinel, so it must open in a
 * new tab without handing the page a window.opener, say so to screen readers
 * (the icon alone says nothing), and show its label in the app's tooltip.
 */

function mountLink() {
  return mount(SettingInfoLink, {
    props: { href: 'https://www.aprs-is.net/', label: 'APRS-IS · www.aprs-is.net' },
  })
}

describe('SettingInfoLink', () => {
  it('links to the documentation in a new tab, without an opener', () => {
    const link = mountLink().get('a')
    expect(link.attributes('href')).toBe('https://www.aprs-is.net/')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')
  })

  it('is named for screen readers, saying it opens a new tab, with the icon hidden', () => {
    const wrapper = mountLink()
    expect(wrapper.get('a').attributes('aria-label')).toBe(
      'APRS-IS · www.aprs-is.net (opens in a new tab)',
    )
    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
  })

  it('carries its label as the app tooltip', () => {
    expect(mountLink().get('a').attributes('data-tooltip')).toBe('APRS-IS · www.aprs-is.net')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountLink()
    // A lone fragment sits in no landmark; the page it joins has them.
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
