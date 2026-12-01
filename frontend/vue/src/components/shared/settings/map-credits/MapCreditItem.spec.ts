import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import MapCreditItem from './MapCreditItem.vue'

const CREDIT = {
  name: '© OpenStreetMap contributors',
  href: 'https://www.openstreetmap.org/copyright',
  covers: 'All basemap data.',
}

function mountItem() {
  // A list item needs a list around it to be valid markup (and for axe).
  return mount(
    {
      components: { MapCreditItem },
      template: '<ul><MapCreditItem :credit="credit" /></ul>',
      data: () => ({ credit: CREDIT }),
    },
    // Attached, as on the page, so axe sees it inside the document's landmarks.
    { attachTo: document.body },
  )
}

enableAutoUnmount(afterEach)

describe('MapCreditItem', () => {
  it('links the credited name to its licence details', () => {
    const link = mountItem().get('a')
    expect(link.text()).toBe('© OpenStreetMap contributors')
    expect(link.attributes('href')).toBe('https://www.openstreetmap.org/copyright')
  })

  it('opens the link in a new tab without giving that page a handle on Sentinel', () => {
    const link = mountItem().get('a')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener')
  })

  it('says what Sentinel uses from them', () => {
    expect(mountItem().get('li').text()).toContain('All basemap data.')
  })

  it('has no accessibility violations', async () => {
    expect(await axe(mountItem().element)).toHaveNoViolations()
  })
})
