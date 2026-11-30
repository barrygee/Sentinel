import { describe, it, expect } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useDocsDeploymentStore } from '@sentinel/shell-api/stores/docsDeployment'
import { axe } from 'jest-axe'
import SettingsNav, { type SettingsNavSection } from './SettingsNav.vue'
import SettingsNavGroupLinks, { type SettingsNavGroup } from './SettingsNavGroupLinks.vue'

const SECTIONS: SettingsNavSection[] = [
  { key: 'app', label: 'App', needsAttention: true },
  { key: 'air', label: 'AIR', needsAttention: false },
]
const GROUPS: SettingsNavGroup[] = [
  { key: 'air:MAP', label: 'MAP', cardId: 'settings-group-air-map', needsAttention: false },
]

function mountNav(props: Partial<{ activeSection: string; groups: SettingsNavGroup[] }> = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  // These cases are about the sections; leave out the GETTING STARTED link,
  // which shows only while the docs service is deployed.
  useDocsDeploymentStore().deployed = false
  return mount(SettingsNav, {
    global: { plugins: [pinia], stubs: { RouterLink: RouterLinkStub } },
    props: {
      sections: SECTIONS,
      activeSection: 'air',
      groups: GROUPS,
      currentGroupKey: null,
      ...props,
    },
  })
}

describe('SettingsNav', () => {
  it('is a navigation landmark listing every section by name', () => {
    const wrapper = mountNav()
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Settings sections')
    expect(wrapper.findAll('.settings-nav-item-label').map((label) => label.text())).toEqual([
      'App',
      'AIR',
    ])
  })

  it('marks the showing section and the ones needing attention', () => {
    const items = mountNav().findAll('.settings-nav-item')
    expect(items.map((item) => item.attributes('aria-pressed'))).toEqual(['false', 'true'])
    expect(items.map((item) => item.find('.settings-attention-dot').exists())).toEqual([
      true,
      false,
    ])
  })

  it('lists the groups under the showing section only', () => {
    const wrapper = mountNav()
    const links = wrapper.findAllComponents(SettingsNavGroupLinks)
    expect(links).toHaveLength(1)
    expect(links[0]!.props('sectionLabel')).toBe('AIR')
    // Right after the AIR button, not after App.
    expect(wrapper.get('nav').element.children[2]!.tagName).toBe('UL')
  })

  it('lists no groups when the section has none (or while searching)', () => {
    expect(mountNav({ groups: [] }).findComponent(SettingsNavGroupLinks).exists()).toBe(false)
  })

  it('passes on a picked section and a group jump', async () => {
    const wrapper = mountNav()
    await wrapper.findAll('.settings-nav-item')[0]!.trigger('click')
    await wrapper.get('.settings-nav-group-link').trigger('click')
    expect(wrapper.emitted('select')).toEqual([['app']])
    expect(wrapper.emitted('jump')).toEqual([['air:MAP']])
  })

  it('has no accessibility violations', async () => {
    expect(await axe(mountNav().html())).toHaveNoViolations()
  })
})
