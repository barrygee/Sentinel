import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingsAttentionNotices from './SettingsAttentionNotices.vue'

const NOTICE = { id: 'https', label: 'Secure Connection (HTTPS)', message: 'Not encrypted.' }

describe('SettingsAttentionNotices', () => {
  it('renders nothing while no setting needs attention', () => {
    expect(mount(SettingsAttentionNotices, { props: { notices: [] } }).html()).toBe('<!--v-if-->')
  })

  it('announces each warning, worded as one, with a button to its setting', () => {
    const wrapper = mount(SettingsAttentionNotices, { props: { notices: [NOTICE] } })
    const notice = wrapper.get('[role="status"]')
    expect(notice.get('p').text()).toBe('Warning: Not encrypted.')
    expect(notice.get('button').text()).toBe('Go to Secure Connection (HTTPS) →')
  })

  it('lists one notice per setting', () => {
    const wrapper = mount(SettingsAttentionNotices, {
      props: { notices: [NOTICE, { id: 'other', label: 'Other', message: 'Also wrong.' }] },
    })
    expect(wrapper.findAll('.settings-attention-notice')).toHaveLength(2)
  })

  it('asks to go to the setting the clicked notice is about', async () => {
    const wrapper = mount(SettingsAttentionNotices, { props: { notices: [NOTICE] } })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('go')).toEqual([['https']])
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(SettingsAttentionNotices, { props: { notices: [NOTICE] } })
    expect(await axe(wrapper.html())).toHaveNoViolations()
  })
})
