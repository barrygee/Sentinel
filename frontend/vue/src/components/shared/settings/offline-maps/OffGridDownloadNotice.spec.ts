import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import OffGridDownloadNotice from './OffGridDownloadNotice.vue'

describe('OffGridDownloadNotice', () => {
  it('says downloads need a connection and that Sentinel is off grid', () => {
    const text = mount(OffGridDownloadNotice).text()
    expect(text).toContain('Downloads need an internet connection')
    expect(text).toContain('Sentinel is off grid')
  })

  it('names the setting that fixes it, where it is, and the value to pick', () => {
    const wrapper = mount(OffGridDownloadNotice)
    expect(wrapper.find('strong').text()).toBe('App Wide Connectivity Mode')
    expect(wrapper.text()).toContain('App Settings › GENERAL')
    expect(wrapper.text()).toContain('to ONLINE and apply the change')
  })

  it('is a polite status, not an alert, since it is there as soon as the card opens', () => {
    const notice = mount(OffGridDownloadNotice).get('p')
    expect(notice.attributes('role')).toBe('status')
    expect(notice.classes()).toContain('oma-offgrid-notice')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(OffGridDownloadNotice)
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
