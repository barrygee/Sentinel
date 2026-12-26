import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingsNavGroupLinks, { type SettingsNavGroup } from './SettingsNavGroupLinks.vue'

const GROUPS: SettingsNavGroup[] = [
  {
    key: 'app:GENERAL',
    label: 'GENERAL',
    cardId: 'settings-group-app-general',
    needsAttention: false,
  },
  { key: 'app:ACCESS', label: 'ACCESS', cardId: 'settings-group-app-access', needsAttention: true },
]

function mountLinks(currentGroupKey: string | null = 'app:GENERAL') {
  return mount(SettingsNavGroupLinks, {
    props: { sectionLabel: 'App', groups: GROUPS, currentGroupKey },
  })
}

describe('SettingsNavGroupLinks', () => {
  it('lists each group as a link to its card, named for the section', () => {
    const wrapper = mountLinks()
    expect(wrapper.get('ul').attributes('aria-label')).toBe('App groups')
    expect(
      wrapper
        .findAll('a')
        .map((link) => [link.text().replace('(needs attention)', ''), link.attributes('href')]),
    ).toEqual([
      ['GENERAL', '#settings-group-app-general'],
      ['ACCESS', '#settings-group-app-access'],
    ])
  })

  it('marks the group in view as the current location', () => {
    const links = mountLinks('app:ACCESS').findAll('a')
    expect(links.map((link) => link.attributes('aria-current'))).toEqual([undefined, 'location'])
    expect(links[1]!.classes()).toContain('settings-nav-group-link--current')
    expect(links[0]!.classes()).not.toContain('settings-nav-group-link--current')
  })

  it('marks no group current when none is in view', () => {
    const links = mountLinks(null).findAll('a')
    expect(links.every((link) => link.attributes('aria-current') === undefined)).toBe(true)
  })

  it('puts the attention dot only on a group that needs attention', () => {
    const links = mountLinks().findAll('a')
    expect(links.map((link) => link.find('.settings-attention-dot').exists())).toEqual([
      false,
      true,
    ])
  })

  it('asks the page to jump to the group instead of following the href', async () => {
    const wrapper = mountLinks()
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    wrapper.findAll('a')[1]!.element.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(wrapper.emitted('jump')).toEqual([['app:ACCESS']])
  })

  it('is a row for phones only when asked to be', async () => {
    const wrapper = mountLinks()
    expect(wrapper.get('ul').classes()).not.toContain('settings-nav-groups--row')
    await wrapper.setProps({ asRow: true })
    expect(wrapper.get('ul').classes()).toContain('settings-nav-groups--row')
  })

  it('has no accessibility violations', async () => {
    // Mounted alone it sits outside any landmark; in the page it is inside
    // SettingsNav's <nav>, so the region rule does not apply here.
    expect(
      await axe(mountLinks().html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
