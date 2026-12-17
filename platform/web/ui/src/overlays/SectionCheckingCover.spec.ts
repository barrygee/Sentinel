import { describe, it, expect, afterEach } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SectionCheckingCover from './SectionCheckingCover.vue'
import NoDataOverlay from './NoDataOverlay.vue'

/**
 * Tests for the plain cover a section shows while it finds out whether it can
 * draw anything. What matters: it hides the map chrome (so no rails flash
 * before the card or the map), and it shares the body flag's count with the
 * cards, so swapping one for the other never drops the flag early.
 */

enableAutoUnmount(afterEach)

describe('SectionCheckingCover', () => {
  afterEach(() => {
    delete document.body.dataset.noData
  })

  it('hides the map chrome while mounted and lets it back when it goes', () => {
    const wrapper = mount(SectionCheckingCover)
    expect(document.body.dataset.noData).toBe('true')
    wrapper.unmount()
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('keeps the chrome hidden while a card it hands over to is still up', () => {
    const cover = mount(SectionCheckingCover)
    const card = mount(NoDataOverlay, { props: { domain: 'air', title: 'T', message: 'M' } })
    cover.unmount()
    expect(document.body.dataset.noData).toBe('true')
    card.unmount()
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('tells assistive technology it is busy loading', () => {
    const wrapper = mount(SectionCheckingCover)
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).toBe('Loading')
  })

  it('has no axe violations', async () => {
    // Mounted alone it sits outside any landmark; in the app it is inside <main>.
    expect(
      await axe(mount(SectionCheckingCover).element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
