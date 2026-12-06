import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import OfflineCoverageNote from './OfflineCoverageNote.vue'

describe('OfflineCoverageNote', () => {
  it('says downloads serve every theme and the Space globe needs no download', () => {
    const text = mount(OfflineCoverageNote).text()
    expect(text).toContain('Every download works in every theme.')
    expect(text).toContain('The Space globe is always available offline')
    expect(text).toContain('WHOLE WORLD')
  })

  it('does not promise a bundled whole-world map, which a fresh install may lack', () => {
    expect(mount(OfflineCoverageNote).text()).not.toMatch(/zoom 6/i)
  })

  it('renders as a hint paragraph', () => {
    const paragraph = mount(OfflineCoverageNote).find('p')
    expect(paragraph.classes()).toContain('settings-location-hint')
  })

  it('has no axe violations', async () => {
    const wrapper = mount(OfflineCoverageNote, { attachTo: document.body })
    expect(await axe(wrapper.element)).toHaveNoViolations()
    wrapper.unmount()
  })
})
